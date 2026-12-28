; =====================================================================
; sound.s : サウンドドライバ 第2版 (2026-12-27)
;   音楽 8 ストリーム : パルス x4 (2A03 x2 + MMC5 x2), 三角波, ノイズ, DPCM, 三角波に割り込む打楽器
;   効果音 2 系統     : 2A03 パルス 2 ($4004) とノイズを一時的に横取りする
;
;   本体と音色表は PRG バンク BANK_SND を $8000 に，曲データは曲ごとのバンクを $A000 に，
;   snd_frame の間だけ出す (常駐バンクには入口だけを置く)．
;
;   音色の鳴らし方は 参照ドライバ (tools/fcm/driver.py の PulseVoice.tick / TriVoice.tick /
;   NoiseVoice.tick) と同じ計算．test/verify_driver.py が実 ROM のレジスタ値と全フレーム照合する．
;   6502 の実装は 作曲用の道具の 6502 版を ca65 へ移し，
;   ゲートをストリーム側のキーオフへ，音量にチャンネル音量 (v_scale) とデチューンを足したもの．
;
; 曲データ (1 ストリーム)．tools/songc.py が出す:
;   $00-$5F gg [rr] : 発音 (パルス=MIDI-33, 三角波=MIDI-21, ノイズ・DPCM・割り込み打楽器=番号)
;                     gg = 次の命令までのフレーム数 (1-127)．bit7 が立っていれば，そのあとキーオフして rr フレーム待つ
;   $80 dd : キーオフして dd フレーム待つ      $87 dd : そのまま dd フレーム待つ (タイ)
;   $81 ii : 音色        $84 vv : チャンネル音量 (0-15)      $89 dd : デチューン (周期に足す符号つき値)
;   $82 ll hh : ジャンプ (ループ)     $85 ll hh : フレーズ呼び出し (1 段だけ)     $86 : 復帰     $83 : 終わり
;
; 音色表 (tools/fcm/export.py の形):
;   inst_env   1 フレーム 1 バイト aaddvvvv (a=アルペジオ番号 d=デューティ v=音量)．$FF=最後の値を保持 / $FE n=n 番目へ戻る
;   inst_arp (音色ごとに 4), inst_rel, inst_vdel/vrate/vdep, inst_pit (1/4 半音 x16), tinst_*, tdrum_*, nzx_*, per_lo/hi
; =====================================================================
NMS = 8                     ; 音楽のストリーム数
S_TRI = 4
S_NOI = 5
S_DMC = 6
S_TK  = 7

.segment "ZEROPAGE"
snd_ptr:    .res 2
snd_hw:     .res 2
snd_ip:     .res 2
snd_env:    .res 2
snd_p:      .res 2
snd_v:      .res 1
snd_o:      .res 1
snd_x:      .res 1
snd_req:    .res 1      ; 曲の予約 (番号+1, $FF=停止)
sfx_req:    .res 1      ; 効果音の予約 (番号+1)
snd_bank:   .res 1
snd_paused: .res 1
m_i0:       .res 1
m_i1:       .res 1
m_i2:       .res 1
m_i4:       .res 1
m_i5:       .res 1
m_sx0:      .res 1
m_sx1:      .res 1
m_trp:      .res 2

.segment "BSS"
ms_ptrl:    .res NMS
ms_ptrh:    .res NMS    ; 0 = 止まっている
ms_wait:    .res NMS
ms_rest:    .res NMS    ; 0 でなければ，待ちが尽きたときキーオフしてこのフレーム数だけ待つ
ms_retl:    .res NMS
ms_reth:    .res NMS
v_inst:     .res NMS    ; 0-3 = パルス, 4 = 三角波
v_scale:    .res NMS
v_det:      .res NMS
v_state:    .res 4      ; 0=無音 1=発音中 2=リリース
v_note:     .res 4
v_step:     .res 4
v_time:     .res 4
v_vol:      .res 4
v_env:      .res 4
v_relc:     .res 4
v_vph:      .res 4
v_lasthi:   .res 4
tri_on:     .res 1
tri_note:   .res 1
tri_time:   .res 1
tri_vph:    .res 1
tri_snd:    .res 1
tri_dlo:    .res 1
tri_dhi:    .res 1
tri_dpos:   .res 1
nz_lo:      .res 1
nz_hi:      .res 1
nz_pos:     .res 1
nz_mode:    .res 1
nz_first:   .res 1
; ---- 効果音 (0 = パルス, 1 = ノイズ)
sx_ptrl:    .res 2
sx_ptrh:    .res 2
sx_wait:    .res 2
sx_note:    .res 2
sx_inst:    .res 2
sx_vol:     .res 2
sx_envp:    .res 2
sx_arpp:    .res 2
sx_det:     .res 2
sx_tick:    .res 2
sx_bendl:   .res 2
sx_bendh:   .res 2
sx_trig:    .res 2
sx_dutp:    .res 2
sx_lasthi:  .res 1

; ---------------------------------------------------------------------
; 常駐バンク: 入口
.segment "FIXC"
snd_init:
    lda #$0F
    sta APUSTATUS
    lda #$08
    sta $4001
    sta $4005
    lda #$03
    sta $5015
    lda #$30
    sta $4000
    sta $4004
    sta $400C
    sta $5000
    sta $5004
    lda #$80
    sta $4008
    lda #64
    sta $4011
    lda #0
    ldx #NMS-1
:   sta ms_ptrh,x
    dex
    bpl :-
    sta sx_ptrh
    sta sx_ptrh+1
    sta snd_req
    sta sfx_req
    sta snd_paused
    lda #6
    sta snd_bank
    rts

; メイン側から呼ぶ入口 (実際の処理は次の snd_frame で行う)
snd_play_song:
    clc
    adc #1
    sta snd_req
    rts
snd_stop:
    lda #$FF
    sta snd_req
    rts
snd_sfx:
    clc
    adc #1
    sta sfx_req
    rts
snd_pause_on:
    lda #1
    sta snd_paused
    rts
snd_pause_off:
    lda #0
    sta snd_paused
    rts

; 毎フレーム (NMI から)．$8000 と $A000 を一時的に差し替える
snd_frame:
    lda #$80 | BANK_SND
    sta M5_PRG8
    lda snd_bank
    ora #$80
    sta M5_PRGA
    jsr snd_main
    lda bankA
    ora #$80
    sta M5_PRGA
    lda bank8
    ora #$80
    sta M5_PRG8
snd_frame_end:              ; test/snd_cost.py がここまでの CPU サイクル数を測る
    rts

; ---------------------------------------------------------------------
; 本体 (BANK_SND, $8000-)
.segment "B02"
v_hwlo:     .byte $00, $04, $00, $04
v_hwhi:     .byte $40, $40, $50, $50

snd_silence_music:
    lda #$30
    sta $4000
    sta $5000
    sta $5004
    ldx sx_ptrh
    bne @s1
    sta $4004
@s1:
    ldx sx_ptrh+1
    bne @s2
    sta $400C
@s2:
    lda #$80
    sta $4008
    lda #0
    sta tri_snd
    rts

snd_main:
    lda snd_req
    bne @req
    jmp @noreq
@req:
    cmp #$FF
    bne @start
    ; ---- 停止
    lda #0
    ldx #NMS-1
@st1:
    sta ms_ptrh,x
    dex
    bpl @st1
    jmp @reset
@start:
    sec
    sbc #1
    tax
    lda song_bank,x
    sta snd_bank
    ora #$80
    sta M5_PRGA
    lda song_lo,x
    sta snd_ptr
    lda song_hi,x
    sta snd_ptr+1
    ldy #0
    ldx #0
@sl:
    lda (snd_ptr),y
    sta ms_ptrl,x
    iny
    lda (snd_ptr),y
    sta ms_ptrh,x
    iny
    lda #1
    sta ms_wait,x
    lda #0
    sta ms_rest,x
    sta v_inst,x
    sta v_det,x
    lda #15
    sta v_scale,x
    inx
    cpx #NMS
    bne @sl
    lda #0
    sta snd_paused
@reset:
    lda #0
    sta snd_req
    sta tri_on
    sta tri_dhi
    sta nz_hi
    ldx #3
@rs:
    lda #0
    sta v_state,x
    lda #$FF
    sta v_lasthi,x
    dex
    bpl @rs
    jsr snd_silence_music
@noreq:
    ; ---- 効果音の予約
    lda sfx_req
    beq @nosfx
    sec
    sbc #1
    asl a
    asl a
    tax
    lda #0
    sta sfx_req
    ldy #0
@sx:
    lda sfx_tab+1,x
    beq @sxn
    sta sx_ptrh,y
    lda sfx_tab,x
    sta sx_ptrl,y
    lda #1
    sta sx_wait,y
    lda #$FF
    sta sx_note,y
    lda #15
    sta sx_vol,y
    lda #0
    sta sx_inst,y
    sta sx_det,y
    sta sx_trig,y
    cpy #0
    bne @sxn
    lda #$FF
    sta sx_lasthi
@sxn:
    inx
    inx
    iny
    cpy #2
    bne @sx
@nosfx:
    ; ---- 音楽
    lda snd_paused
    beq @run
    cmp #2
    beq @sfx
    lda #2
    sta snd_paused
    jsr snd_silence_music
    jmp @sfx
@run:
    ldx #NMS-1
@tk:
    lda ms_ptrh,x
    beq @tkn
    dec ms_wait,x
    bne @tkn
    stx snd_x
    jsr ms_fetch
    ldx snd_x
@tkn:
    dex
    bpl @tk
    ldx #3
@vu:
    jsr voice_upd
    dex
    bpl @vu
    jsr tri_upd
    jsr nz_upd
@sfx:
    ldx #1
@sf:
    stx snd_x
    jsr sfx_stream
    ldx snd_x
    dex
    bpl @sf
    rts

; ---------------------------------------------------------------------
; ストリーム X の次の命令を読む (待ちが尽きたとき)
ms_fetch:
    lda ms_rest,x
    beq @fetch
    sta ms_wait,x           ; 発音のあとのキーオフ + 休み
    lda #0
    sta ms_rest,x
    jmp ms_keyoff
@fetch:
    lda ms_ptrl,x
    sta snd_ptr
    lda ms_ptrh,x
    sta snd_ptr+1
    ldy #0
@next:
    lda (snd_ptr),y
    iny
    cmp #$60
    bcs @cmd
    ; ---- 発音
    sta m_i0
    lda (snd_ptr),y
    iny
    cmp #$80
    bcc @nr
    and #$7F
    sta ms_wait,x
    lda (snd_ptr),y
    iny
    sta ms_rest,x
    bne @sv
@nr:
    sta ms_wait,x
@sv:
    jsr @save
    jmp ms_noteon
@cmd:
    cmp #$87
    beq @wait
    cmp #$80
    bne @c81
    sty m_i1
    jsr ms_keyoff
    ldy m_i1
@wait:
    lda (snd_ptr),y
    iny
    sta ms_wait,x
@save:
    tya
    clc
    adc snd_ptr
    sta ms_ptrl,x
    lda snd_ptr+1
    adc #0
    sta ms_ptrh,x
    rts
@c81:
    cmp #$81
    bne @c84
    lda (snd_ptr),y
    iny
    sta v_inst,x
    jmp @next
@c84:
    cmp #$84
    bne @c89
    lda (snd_ptr),y
    iny
    sta v_scale,x
    jmp @next
@c89:
    cmp #$89
    bne @c82
    lda (snd_ptr),y
    iny
    sta v_det,x
    jmp @next
@c82:
    cmp #$82
    bne @c85
@jump:
    lda (snd_ptr),y
    pha
    iny
    lda (snd_ptr),y
    sta snd_ptr+1
    pla
    sta snd_ptr
    ldy #0
    jmp @next
@c85:
    cmp #$85
    bne @c86
    tya                     ; 戻り先 = いまの位置 + 2
    clc
    adc #2
    adc snd_ptr
    sta ms_retl,x
    lda snd_ptr+1
    adc #0
    sta ms_reth,x
    jmp @jump
@c86:
    cmp #$86
    bne @end
    lda ms_retl,x
    sta snd_ptr
    lda ms_reth,x
    sta snd_ptr+1
    ldy #0
    jmp @next
@end:                       ; $83
    lda #0
    sta ms_ptrh,x
    ; fallthrough

; キーオフ．X = ストリーム (保存)．Y を壊す
ms_keyoff:
    cpx #S_TRI
    bcs @np
    lda v_state,x
    cmp #1
    bne @r
    lda #2
    sta v_state,x
    ldy v_inst,x
    lda inst_rel,y
    sta v_relc,x
@r: rts
@np:
    bne @r
    lda #0
    sta tri_on
    rts

; 発音．X = ストリーム, m_i0 = 値
ms_noteon:
    cpx #S_TRI
    bcs @np
    lda m_i0
    sta v_note,x
    lda #0
    sta v_step,x
    sta v_time,x
    sta v_vph,x
    lda #1
    sta v_state,x
    rts
@np:
    beq @tri
    cpx #S_DMC
    bcc @noise
    beq @dmc
    ; ---- 三角波に割り込む打楽器
    ldy m_i0
    lda tdrum_lo,y
    sta tri_dlo
    lda tdrum_hi,y
    sta tri_dhi
    lda #0
    sta tri_dpos
    rts
@tri:
    lda m_i0
    sta tri_note
    lda #0
    sta tri_time
    sta tri_vph
    lda #1
    sta tri_on
    rts
@noise:
    ldy m_i0
    lda nzx_lo,y
    sta nz_lo
    lda nzx_hi,y
    sta nz_hi
    lda nzx_mode,y
    sta nz_mode
    lda #0
    sta nz_pos
    lda #1
    sta nz_first
    rts
@dmc:
    ldy m_i0
    lda #$0F
    sta APUSTATUS
    sta $4010
    lda dmc_addr,y
    sta $4012
    lda dmc_len,y
    sta $4013
    lda #$1F
    sta APUSTATUS
    rts

; ---------------------------------------------------------------------
; パルスの声 X (0-3) を 1 フレーム進めてレジスタへ．X は保存
voice_upd:
    lda v_state,x
    bne @act
    lda #$30
    sta m_i4
    jmp @wr0
@act:
    ldy v_inst,x
    lda inst_env_lo,y
    sta snd_ip
    lda inst_env_hi,y
    sta snd_ip+1
    ldy v_step,x
    lda (snd_ip),y
    cmp #$FE
    bcc @adv
    beq @loop
    dey                     ; $FF: 最後の値を保持
    lda (snd_ip),y
    jmp @have
@loop:
    iny                     ; $FE n: n 番目へ戻る
    lda (snd_ip),y
    tay
    sta v_step,x
    lda (snd_ip),y
@adv:
    inc v_step,x
@have:
    sta v_env,x
    ; --- 音量
    and #$0F
    sta m_i4
    lda v_state,x
    cmp #2
    beq @rel
    lda m_i4
    sta v_vol,x
    jmp @pit
@rel:
    lda m_i4
    cmp v_vol,x
    bcs @r1
    sta v_vol,x             ; リリース中も元のエンベロープより大きくはしない
@r1:
    dec v_relc,x
    bne @pit
    ldy v_inst,x
    lda inst_rel,y
    sta v_relc,x
    lda v_vol,x
    cmp #2
    bcc @off
    dec v_vol,x
    bne @pit
@off:
    lda #0
    sta v_state,x
    sta v_vol,x
    ; --- 音程: 音 + アルペジオ (音色ごとの 4 要素表) + ピッチ列 (1/4 半音)
@pit:
    lda v_env,x
    asl a
    rol a
    rol a
    and #3
    sta m_i1
    lda v_inst,x
    asl a
    asl a
    ora m_i1
    tay
    lda inst_arp,y
    clc
    adc v_note,x
    sta m_i1
    ldy v_inst,x
    lda inst_pit_lo,y
    sta m_trp
    lda inst_pit_hi,y
    sta m_trp+1
    ldy v_time,x
    jsr pitch_calc
    ; --- 遅れビブラート
    ldy v_inst,x
    lda inst_vdep,y
    beq @nov
    sta m_i0
    lda v_time,x
    cmp inst_vdel,y
    bcc @nov
    lda v_vph,x
    clc
    adc inst_vrate,y
    sta v_vph,x
    jsr vib_apply
@nov:
    inc v_time,x
    bne @t1
    dec v_time,x
@t1:
    ; --- デチューン (符号つき)
    lda v_det,x
    beq @nod
    bmi @dneg
    clc
    adc m_i5
    sta m_i5
    bcc @nod
    inc m_i2
    bne @nod
@dneg:
    clc
    adc m_i5
    sta m_i5
    bcs @nod
    dec m_i2
@nod:
    ; --- レジスタ 0: デューティ + 音量 x チャンネル音量
    lda v_scale,x
    asl a
    asl a
    asl a
    asl a
    ora v_vol,x
    tay
    lda v_env,x
    and #$30
    asl a
    asl a
    ora #$30
    ora voltab,y
    sta m_i4
    cpx #1
    bne @w
    lda sx_ptrh             ; 効果音がパルス 2 を使っている間は書かない (状態だけ進める)
    bne @ret
@w:
    lda v_hwlo,x
    sta snd_hw
    lda v_hwhi,x
    sta snd_hw+1
    ldy #0
    lda m_i4
    sta (snd_hw),y
    ldy #2
    lda m_i5
    sta (snd_hw),y
    lda m_i2
    cmp v_lasthi,x
    beq @ret
    sta v_lasthi,x          ; 周期の上位は変わったときだけ書く (書くと位相が戻ってプチッと鳴る)
    ora #$F8
    iny
    sta (snd_hw),y
@ret:
    rts
@wr0:
    cpx #1
    bne @w0
    lda sx_ptrh
    bne @ret
@w0:
    lda v_hwlo,x
    sta snd_hw
    lda v_hwhi,x
    sta snd_hw+1
    ldy #0
    lda #$30
    sta (snd_hw),y
    rts

; 音程の計算．m_i1 = 周期表の番号, m_trp = ピッチ列 (上位 0 = なし．16 個), Y = 発音からのフレーム数
; 出力 m_i5 = 周期下位, m_i2 = 周期上位．m_i0, m_i4 を壊す．X は保存 (tools/fcm/driver.py の period_of と同じ計算)
pitch_calc:
    lda #0
    sta m_i0                ; 端数 (1/4 半音 0-3)
    lda m_trp+1
    beq @np
    cpy #16
    bcc @p1
    ldy #15
@p1:
    lda (m_trp),y           ; 符号つき 1/4 半音
    pha
    and #3
    sta m_i0
    pla
    cmp #$80
    ror a
    cmp #$80
    ror a                   ; 算術右シフト 2 回 = 半音の整数部
    clc
    adc m_i1
    sta m_i1
@np:
    ldy m_i1
    lda per_hi,y
    sta m_i2
    lda per_lo,y
    sta m_i5
    lda m_i0
    beq @ret
    lda m_i5                ; 隣 (半音上) との差の 1/4, 1/2, 3/4 を引く
    sec
    sbc per_lo+1,y
    lsr a
    sta m_i4                ; 差/2
    lsr a                   ; 差/4
    ldy m_i0
    cpy #2
    bcc @sub
    beq @half
    clc
    adc m_i4
    jmp @sub
@half:
    lda m_i4
@sub:
    sta m_i4
    lda m_i5
    sec
    sbc m_i4
    sta m_i5
    bcs @ret
    dec m_i2
@ret:
    rts

; ビブラート．m_i0 = 深さ 1-4, A = 位相 (進めた後), m_i5/m_i2 = 周期 (書き換える)．m_i4, m_sx0 を壊す
vib_apply:
    lsr a
    lsr a
    lsr a
    lsr a
    lsr a
    tay
    lda vib_kind,y
    beq @ret
    sta m_sx0
    lda m_i5                ; d = 周期 >> (9 - 深さ)
    sta m_i4
    lda m_i2
    ldy m_i0
@sh:
    dey
    beq @sd
    asl m_i4
    rol a
    jmp @sh
@sd:
    sta m_i4
    lda m_sx0
    and #3
    cmp #2
    beq @full
    lda m_i4                ; 3/4
    asl a
    adc m_i4
    lsr a
    lsr a
    sta m_i4
@full:
    lda m_sx0
    bmi @neg
    lda m_i5
    clc
    adc m_i4
    sta m_i5
    bcc @ret
    inc m_i2
@ret:
    rts
@neg:
    lda m_i5
    sec
    sbc m_i4
    sta m_i5
    bcs @ret
    dec m_i2
    rts
vib_kind:   .byte 0, 1, 2, 1, 0, $81, $82, $81     ; 0=なし 1=+3/4 2=+1 $81=-3/4 $82=-1

; 三角波 (毎フレーム)．音色 (頭のオクターブ上げ・ピッチ列・ビブラート) と，割り込む打楽器
tri_upd:
    lda #0
    sta m_sx1               ; このフレームに鳴らすか
    lda tri_on
    beq @drum
    ldx v_inst+S_TRI
    lda tri_note
    ldy tri_time
    bne @n1
    clc
    adc tinst_arp0,x
@n1:
    sta m_i1
    lda tinst_pit_lo,x
    sta m_trp
    lda tinst_pit_hi,x
    sta m_trp+1
    jsr pitch_calc
    ldx v_inst+S_TRI
    lda tinst_vdep,x
    beq @nv
    sta m_i0
    lda tri_time
    cmp tinst_vdel,x
    bcc @nv
    lda tri_vph
    clc
    adc tinst_vrate,x
    sta tri_vph
    jsr vib_apply
@nv:
    inc tri_time
    bne @g
    dec tri_time
@g: inc m_sx1
@drum:
    lda tri_dhi
    beq @out
    sta m_trp+1
    lda tri_dlo
    sta m_trp
    ldy tri_dpos
    lda (m_trp),y
    sta m_i5
    iny
    lda (m_trp),y
    sta m_i2
    iny
    sty tri_dpos
    iny
    lda (m_trp),y           ; 次が終わりの印か
    cmp #$FF
    bne @d1
    lda #0
    sta tri_dhi
@d1:
    inc m_sx1
@out:
    lda m_sx1
    bne @play
    lda tri_snd
    beq @ret
    lda #$80                ; リニアカウンタを 0 にして止める (周期 0 で止めるとプチ音が出る)
    sta $4008
    lda #0
    sta tri_snd
@ret:
    rts
@play:
    lda tri_snd
    bne @w
    lda #$FF
    sta $4008
    sta tri_snd
@w: lda m_i5
    sta $400A
    lda m_i2
    ora #$F8
    sta $400B               ; 三角波は書いても位相が戻らない
    rts

; ノイズの打楽器 (毎フレーム)．1 バイト = 音量<<4 | 周期，$FF で終わり
nz_upd:
    lda nz_hi
    beq @ret
    sta m_trp+1
    lda nz_lo
    sta m_trp
    ldy nz_pos
    lda (m_trp),y
    cmp #$FF
    bne @play
    lda #0
    sta nz_hi
    lda sx_ptrh+1
    bne @ret
    lda #$30
    sta $400C
@ret:
    rts
@play:
    inc nz_pos
    ldx sx_ptrh+1           ; 効果音がノイズを使っている間は書かない (列だけ進める)
    bne @ret
    sta m_i0
    lsr a
    lsr a
    lsr a
    lsr a
    ora #$30
    sta $400C
    lda m_i0
    and #$0F
    ora nz_mode
    sta $400E
    lda nz_first
    beq @ret
    lda #0
    sta nz_first
    lda #$F8
    sta $400F
    rts

; ---------------------------------------------------------------------
; 効果音．X = 0: パルス ($4004), 1: ノイズ
;   $00-$5F dd : 音符 + 長さ   $80 dd : 休符   $81 ii : 音色   $83 : 終わり   $84 vv : 音量   $87 dd : タイ   $89 dd : デチューン
;   音色 (sfx_inst, 8 バイト): デューティ, 音量エンベロープ(2), アルペジオ番号, ビブラート深さ, ビブラート開始, スライド, デューティ列の番号
sfx_stream:
    lda sx_ptrh,x
    bne @go
    rts
@go:
    dec sx_wait,x
    beq @fetch
    jmp sfx_out
@fetch:
    lda sx_ptrl,x
    sta snd_ptr
    lda sx_ptrh,x
    sta snd_ptr+1
    ldy #0
@next:
    lda (snd_ptr),y
    iny
    cmp #$60
    bcs @cmd
    sta sx_note,x
    lda (snd_ptr),y
    iny
    sta sx_wait,x
    lda #0
    sta sx_envp,x
    sta sx_arpp,x
    sta sx_dutp,x
    sta sx_tick,x
    sta sx_bendl,x
    sta sx_bendh,x
    lda #1
    sta sx_trig,x
    jmp @save
@cmd:
    cmp #$80
    bne @c87
    lda #$FF
    sta sx_note,x
@dur:
    lda (snd_ptr),y
    iny
    sta sx_wait,x
    jmp @save
@c87:
    cmp #$87
    beq @dur
    cmp #$81
    bne @c84
    lda (snd_ptr),y
    iny
    sta sx_inst,x
    jmp @next
@c84:
    cmp #$84
    bne @c89
    lda (snd_ptr),y
    iny
    sta sx_vol,x
    jmp @next
@c89:
    cmp #$89
    bne @end
    lda (snd_ptr),y
    iny
    sta sx_det,x
    jmp @next
@end:                       ; $83 終わり: チャンネルを音楽へ返す
    lda #0
    sta sx_ptrh,x
    cpx #0
    bne @en
    lda #$FF
    sta v_lasthi+1          ; 音楽側のパルス 2 に周期の上位を書き直させる
    lda #$30
    sta $4004
    rts
@en:
    lda #$30
    sta $400C
    rts
@save:
    tya
    clc
    adc snd_ptr
    sta sx_ptrl,x
    lda snd_ptr+1
    adc #0
    sta sx_ptrh,x
    ; fallthrough
sfx_out:
    lda sx_note,x
    cmp #$FF
    bne @on
    lda #$30                ; 休符
    cpx #0
    bne @rn
    sta $4004
    rts
@rn:
    sta $400C
    rts
@on:
    lda #0
    sta snd_ip+1
    lda sx_inst,x
    asl a
    asl a
    asl a
    rol snd_ip+1
    clc
    adc #<sfx_inst
    sta snd_ip
    lda snd_ip+1
    adc #>sfx_inst
    sta snd_ip+1
    ; ---- 音量エンベロープ
    ldy #1
    lda (snd_ip),y
    sta snd_env
    iny
    lda (snd_ip),y
    sta snd_env+1
    ldy sx_envp,x
    lda (snd_env),y
    cmp #$FE
    bcc @envok
    bne @envhold
    ldy #0
    tya
    sta sx_envp,x
    lda (snd_env),y
    jmp @envok
@envhold:
    dey
    lda (snd_env),y
    jmp @envset
@envok:
    inc sx_envp,x
@envset:
    sta snd_v
    lda sx_vol,x
    asl a
    asl a
    asl a
    asl a
    ora snd_v
    tay
    lda voltab,y
    sta snd_v
    cpx #0
    beq @tone
    ; ---- ノイズ
    lda snd_v
    ora #$30
    sta $400C
    lda sx_note,x
    and #$0F
    clc
    adc sx_bendh,x
    bpl @n1
    lda #0
@n1:
    cmp #16
    bcc @n2
    lda #15
@n2:
    sta snd_o
    lda sx_note,x
    and #$10
    beq @n3
    lda #$80
@n3:
    ora snd_o
    sta $400E
    lda sx_trig,x
    beq @n4
    lda #0
    sta sx_trig,x
    lda #$08
    sta $400F
@n4:
    ldy #6
    lda (snd_ip),y
    clc
    adc sx_bendh,x
    sta sx_bendh,x
    rts
@tone:
    ; ---- 音程 = 音符 + アルペジオ
    ldy #3
    lda (snd_ip),y
    beq @noarp
    tay
    lda sfx_arp_lo-1,y
    sta snd_env
    lda sfx_arp_hi-1,y
    sta snd_env+1
    ldy sx_arpp,x
    lda (snd_env),y
    cmp #$80
    bne @arp1
    ldy #0
    lda (snd_env),y
    jmp @arpadv
@arp1:
    cmp #$81
    bne @arpadv
    dey
    lda (snd_env),y
    jmp @noarp
@arpadv:
    iny
    pha
    tya
    sta sx_arpp,x
    pla
@noarp:
    clc
    adc sx_note,x
    tay
    lda sfx_ptab_lo,y
    sta snd_p
    lda sfx_ptab_hi,y
    sta snd_p+1
    ; ---- デチューン + ビブラート
    lda sx_det,x
    sta snd_o
    ldy #4
    lda (snd_ip),y
    beq @novib
    sta snd_env
    iny
    lda sx_tick,x
    cmp (snd_ip),y
    bcc @novib
    and #7
    ldy snd_env
@vb1:
    dey
    beq @vb2
    clc
    adc #8
    bne @vb1
@vb2:
    tay
    lda sfx_vibtab,y
    clc
    adc snd_o
    sta snd_o
@novib:
    inc sx_tick,x
    bne @tk1
    dec sx_tick,x
@tk1:
    ldy #0
    lda snd_o
    bpl @sg
    dey
@sg:
    clc
    adc snd_p
    sta snd_p
    tya
    adc snd_p+1
    sta snd_p+1
    clc
    lda snd_p
    adc sx_bendl,x
    sta snd_p
    lda snd_p+1
    adc sx_bendh,x
    sta snd_p+1
    ; ベンドを進める (音色のスライド量)
    ldy #6
    lda (snd_ip),y
    beq @nosl
    ldy #0
    cmp #$80
    bcc @sl1
    dey
@sl1:
    clc
    adc sx_bendl,x
    sta sx_bendl,x
    tya
    adc sx_bendh,x
    sta sx_bendh,x
@nosl:
    ; ---- デューティ
    ldy #7
    lda (snd_ip),y
    beq @dutyfix
    tay
    lda sfx_duty_lo-1,y
    sta snd_env
    lda sfx_duty_hi-1,y
    sta snd_env+1
    ldy sx_dutp,x
    lda (snd_env),y
    cmp #$FE
    bcc @dutyok
    bne @dutyhold
    ldy #0
    tya
    sta sx_dutp,x
    lda (snd_env),y
    jmp @dutyok
@dutyhold:
    dey
    lda (snd_env),y
    jmp @dutyset
@dutyok:
    inc sx_dutp,x
    jmp @dutyset
@dutyfix:
    ldy #0
    lda (snd_ip),y
@dutyset:
    ora #$30
    ora snd_v
    sta $4004
    lda snd_p
    sta $4006
    lda snd_p+1
    and #7
    cmp sx_lasthi
    beq @ret
    sta sx_lasthi
    ora #$F8
    sta $4007
@ret:
    rts
