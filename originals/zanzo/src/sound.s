; ============================================================
; サウンドドライバ (2A03 + MMC5 拡張音源)
;   (曲は music.s が鳴らす．このファイルは効果音だけを担当する)
;   ch5: 本体 矩形波2 (効果音専用)  ch6: ノイズ (効果音．鳴っている間は ch4 を止める)
; 効果音は本体矩形波2 とノイズだけを使うので，曲の主旋律は途切れない．
; 曲データは tools/mml.py が songs/*.mml から生成する (build/songs.inc)．
; 命令: $00-$5F 音程+長さ / $60 休符+長さ / $61 タイ+長さ / $62 音色 / $63 音量 / $64 ジャンプ
;       $65 終了 / $66 呼び出し / $67 復帰 / $68 移調 / $69 デチューン / $6A スライド / $6B ゲート
; ============================================================
.segment "SOUND"
snd_init:
        lda #$0F
        sta $4015
        lda #$03
        sta $5015
        lda #$08
        sta $4001
        sta $4005
        lda #$30
        sta $4000
        sta $4004
        sta $400C
        sta $5000
        sta $5004
        lda #$80
        sta $4008
        lda #$FF
        sta snd_req_song
        lda #0
        sta snd_req_sfx
        sta snd_req_pri
        sta sfx_prio
        ldx #NCH-1
@l:     sta s_on,x
        dex
        bpl @l
        rts

; メイン側から呼ぶ: 要求を置くだけ (実際の切り替えは NMI 内の snd_update)
snd_song:
        sta sb_song
        sta mus_req
        rts
snd_sfx:
        sty snd_my
        tay
        lda sfx_pri-1,y
        cmp sfx_prio
        bcc @r                  ; 鳴っている音より優先度が低い
        cmp snd_req_pri
        bcc @r
        sta snd_req_pri
        sty snd_req_sfx
@r:     ldy snd_my
        rts

snd_update:
        jsr mus_update          ; 曲 (music.s)．声ごとに自分のバンクを $8000 へ出す
        lda snd_req_sfx
        beq @nf
        jsr sfx_start
        lda #0
        sta snd_req_sfx
        sta snd_req_pri
@nf:    ldx #6                  ; 効果音は ch5 (本体矩形波2) と ch6 (ノイズ) だけ
@ch:    lda s_on,x
        beq @nx
        jsr ch_tick
        lda s_on,x
        beq @nx
        jsr ch_out
@nx:    dex
        cpx #5
        bcs @ch
        lda cur_bank
        sta $5114
        rts

; A = 効果音番号 (1..)
sfx_start:
        tay
        lda sfx_pri-1,y
        sta sfx_prio
        dey
        tya
        asl a
        asl a
        tay
        ldx #5
@l:     lda sfx_tbl,y
        sta s_ptrl,x
        lda sfx_tbl+1,y
        sta s_ptrh,x
        ora s_ptrl,x
        beq @n
        jsr ch_reset
@n:     iny
        iny
        inx
        cpx #7
        bne @l
        rts

ch_reset:
        lda #1
        sta s_on,x
        sta s_wait,x
        lda #0
        sta s_key,x
        sta s_trans,x
        sta s_detune,x
        sta s_slide,x
        sta s_rel,x
        sta s_arpid,x
        sta s_vib,x
        sta s_dseq,x
        sta s_pseq,x
        sta s_fc,x
        lda #8
        sta s_gate,x
        lda #15
        sta s_vol,x
        lda #$FF
        sta s_lasthi,x
        lda #<env_default
        sta s_envl,x
        lda #>env_default
        sta s_envh,x
        lda #$80
        sta s_duty,x
        rts

; 1 フレーム進める (X = ch)
ch_tick:
        dec s_wait,x
        beq @read
        rts
@read:  lda s_ptrl,x
        sta snd_p
        lda s_ptrh,x
        sta snd_p+1
        ldy #0
@cmd:   lda (snd_p),y
        iny
        cmp #$60
        bcs @op
        ; 音符
        sta s_note,x
        lda (snd_p),y
        iny
        sta s_wait,x
        lda #1
        sta s_key,x
        lda #0
        sta s_fc,x
        sta s_envp,x
        sta s_arpp,x
        sta s_vibt,x
        sta s_sll,x
        sta s_slh,x
        sta s_rel,x
        ; ゲート: 長さ*(8-q)/8 フレーム手前で切る
        lda s_gate,x
        cmp #8
        bcs @fin
        eor #7
        clc
        adc #1                  ; 8-q
        sta snd_t0
        lda #0
        sta snd_t1
        lda s_wait,x
        lsr a
        lsr a
        lsr a
        sta snd_t2
@g:     lda snd_t1
        clc
        adc snd_t2
        sta snd_t1
        dec snd_t0
        bne @g
        lda snd_t1
        sta s_rel,x
@fin:   tya
        clc
        adc snd_p
        sta s_ptrl,x
        lda snd_p+1
        adc #0
        sta s_ptrh,x
        rts
@op:    sbc #$60
        beq @rest
        cmp #1
        beq @tie
        cmp #2
        bne :+
        jmp @inst
:
        cmp #3
        beq @vol
        cmp #4
        beq @jump
        cmp #5
        beq @end
        cmp #6
        beq @call
        cmp #7
        beq @ret
        cmp #8
        beq @trans
        cmp #9
        beq @det
        cmp #10
        beq @slide
        ; $6B ゲート
        lda (snd_p),y
        iny
        sta s_gate,x
        jmp @cmd
@rest:  lda #0
        sta s_key,x
@tie:   lda (snd_p),y
        iny
        sta s_wait,x
        jmp @fin
@vol:   lda (snd_p),y
        iny
        sta s_vol,x
        jmp @cmd
@trans: lda (snd_p),y
        iny
        sta s_trans,x
        jmp @cmd
@det:   lda (snd_p),y
        iny
        sta s_detune,x
        jmp @cmd
@slide: lda (snd_p),y
        iny
        sta s_slide,x
        jmp @cmd
@call:  tya
        clc
        adc #2
        adc snd_p
        sta s_retl,x
        lda snd_p+1
        adc #0
        sta s_reth,x
@jump:  lda (snd_p),y
        pha
        iny
        lda (snd_p),y
        sta snd_p+1
        pla
        sta snd_p
        ldy #0
        jmp @cmd
@ret:   lda s_retl,x
        sta snd_p
        lda s_reth,x
        sta snd_p+1
        ldy #0
        jmp @cmd
@end:   lda #0
        sta s_on,x
        cpx #5
        bcc @sil
        lda s_on+5              ; 効果音の 2 ch が両方終わったら優先度を解く
        ora s_on+6
        bne @sil
        sta sfx_prio
@sil:   jmp ch_silence
@inst:  lda (snd_p),y
        iny
        sty snd_y
        asl a
        sta snd_t0
        asl a
        clc
        adc snd_t0              ; x6
        tay
        lda inst_tbl+4,y
        sta s_dseq,x
        lda inst_tbl+5,y
        sta s_pseq,x
        lda inst_tbl,y
        sta s_envl,x
        lda inst_tbl+1,y
        sta s_envh,x
        lda inst_tbl+2,y
        sta s_duty,x
        lda inst_tbl+3,y
        pha
        and #$0F
        sta s_arpid,x
        pla
        lsr a
        lsr a
        lsr a
        lsr a
        sta s_vib,x
        ldy snd_y
        jmp @cmd

ch_silence:
        cpx #3
        beq @tri
        cpx #4
        bne @n4
        lda s_on+6              ; 効果音がノイズを使っている間は触らない
        beq @noi
        rts
@n4:
        cpx #6
        beq @noi
        jsr ch_regs
        lda #$30
        ldy #0
        sta (snd_r),y
        rts
@tri:   lda #$80
        sta $4008
        rts
@noi:   lda #$30
        sta $400C
        rts

; 矩形波 ch のレジスタ先頭 -> snd_r
ch_regs:
        lda regs_lo,x
        sta snd_r
        lda regs_hi,x
        sta snd_r+1
        rts
regs_lo: .byte $00, $04, $00, $08, $0C, $04, $0C
regs_hi: .byte $50, $50, $40, $40, $40, $40, $40

; 発音 (X = ch)
ch_out:
        ; ---- 音量
        lda s_key,x
        beq @mute
        lda s_rel,x
        beq @env
        cmp s_wait,x
        bcc @env
@mute:  lda #0
        beq @gotv
@env:   lda s_envl,x
        sta snd_p
        lda s_envh,x
        sta snd_p+1
        ldy s_envp,x
        lda (snd_p),y
        cmp #$FF
        bne @adv
        dey
        lda (snd_p),y
        jmp @ev
@adv:   inc s_envp,x
@ev:    asl a
        asl a
        asl a
        asl a
        ora s_vol,x
        tay
        lda voltab,y
@gotv:  sta snd_t0
        cpx #4
        bne :+
        jmp @noise
:       cpx #6
        bne :+
        jmp @noise6
:       ; ---- 音程
        lda s_note,x
        clc
        adc s_trans,x
        sta snd_t1
        ldy s_arpid,x
        beq @noarp
        lda arp_lo-1,y
        sta snd_p
        lda arp_hi-1,y
        sta snd_p+1
        ldy s_arpp,x
        lda (snd_p),y
        cmp #$80
        bne @a1
        ldy #0                  ; 先頭へ
        lda (snd_p),y
        jmp @a2
@a1:    cmp #$81
        bne @a2
        dey                     ; 最後の値を保持
        lda (snd_p),y
@a2:    sta snd_t2
        iny
        tya
        sta s_arpp,x
        lda snd_t2
        clc
        adc snd_t1
        sta snd_t1
@noarp: ldy snd_t1
        cpy #72
        bcc @okn
        ldy #71
@okn:   lda per_lo,y
        clc
        adc s_detune,x
        sta snd_t2
        lda per_hi,y
        adc #0
        sta snd_t3
        ; スライド (周期を毎フレーム加算)
        lda s_slide,x
        beq @nosl
        clc
        adc s_sll,x
        sta s_sll,x
        lda s_slide,x
        bmi @sln
        lda s_slh,x
        adc #0
        jmp @sls
@sln:   lda s_slh,x
        adc #$FF
@sls:   sta s_slh,x
@nosl:  lda snd_t2
        clc
        adc s_sll,x
        sta snd_t2
        lda snd_t3
        adc s_slh,x
        and #7
        sta snd_t3
        ; ビブラート
        lda s_vib,x
        beq @novib
        inc s_vibt,x
        lda s_vibt,x
        cmp #14
        bcc @novib
        lsr a
        and #7
        tay
        lda vib_lfo,y
        ldy s_vib,x
        cpy #2
        bcc @v1
        asl a
@v1:    cmp #$80
        bcs @vn
        clc
        adc snd_t2
        sta snd_t2
        bcc @novib
        inc snd_t3
        jmp @novib
@vn:    clc
        adc snd_t2
        sta snd_t2
        bcs @novib
        dec snd_t3
@novib: ; ---- 音色の時間変化 (発音からのフレーム数で表を引く)
        lda s_fc,x
        cmp #255
        beq @fcm
        inc s_fc,x
@fcm:   lda s_pseq,x
        beq @nops
        jsr seq_index
        lda pseq_tbl,y
        bmi @psn
        clc
        adc snd_t2
        sta snd_t2
        bcc @nops
        inc snd_t3
        bne @nops
@psn:   clc
        adc snd_t2
        sta snd_t2
        bcs @nops
        dec snd_t3
@nops:  lda s_duty,x
        sta snd_d
        lda s_dseq,x
        beq @nods
        jsr seq_index
        lda dseq_tbl,y
        sta snd_d
@nods:  lda s_vibt,x
        cmp #200
        bcc @nv2
        lda #16
        sta s_vibt,x
@nv2:   cpx #3
        beq @tri
        ; ---- 矩形波
        jsr ch_regs
        ldy #0
        lda snd_t0
        ora snd_d
        ora #$30
        sta (snd_r),y
        ldy #2
        lda snd_t2
        sta (snd_r),y
        lda snd_t3
        cmp s_lasthi,x
        beq @r
        sta s_lasthi,x
        iny
        ora #$08
        sta (snd_r),y
@r:     rts
@tri:   lda snd_t0
        beq @toff
        lda #$FF
        sta $4008
        lda snd_t2
        sta $400A
        lda snd_t3
        cmp s_lasthi,x
        beq @r
        sta s_lasthi,x
        ora #$08
        sta $400B
        rts
@toff:  lda #$80
        sta $4008
        lda #$FF
        sta s_lasthi,x
        rts
@noise: lda s_on+6
        bne @r                  ; 効果音がノイズを使用中
@noise6:
        lda snd_t0
        ora #$30
        sta $400C
        lda s_note,x
        and #$0F
        sta snd_t1
        lda s_note,x
        and #$10                ; +16 = 短周期 (金属的) ノイズ
        beq @nm
        lda #$80
@nm:    ora snd_t1
        sta $400E
        lda s_envp,x
        cmp #1
        bne @r2
        lda #$08
        sta $400F
@r2:    rts

; A = 列の番号 (bit7 = 繰り返し) -> Y = 表の位置．発音からのフレーム数 s_fc-1 を使う
seq_index:
        sta snd_t1
        and #$7F
        sec
        sbc #1
        asl a
        asl a
        asl a
        asl a
        sta snd_y
        ldy s_fc,x
        dey
        tya
        bit snd_t1
        bmi @loop
        cmp #16
        bcc @ok
        lda #15
        bne @ok
@loop:  and #15
@ok:    ora snd_y
        tay
        rts
vib_lfo: .byte 0, 1, 2, 1, 0, $FF, $FE, $FF
env_default: .byte 12, 11, 10, 9, 8, $FF

.include "../build/songs_fixed.inc"
