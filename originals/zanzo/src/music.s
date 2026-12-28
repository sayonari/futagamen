; ============================================================
; 曲のドライバ: tools/ の参照ドライバ fcm/driver.py と同じ計算をする．
;   声: パルス 4 (p1, p2, m1, m2) + 三角波 + ノイズ + DPCM (+ 三角波の打楽器)
;   割り当て: p1 = MMC5 矩形波1 ($5000) … 主旋律．効果音に触られない
;             p2 = 本体 矩形波1 ($4000) … 歌2・ハモリ
;             m1 = MMC5 矩形波2 ($5004) … 内声の上
;             m2 = 本体 矩形波2 ($4004) … 内声の下．効果音と共有 (効果音が鳴っている間は黙る)
;   ノイズは効果音と共有 (効果音が優先)．DPCM は曲のキック・スネア・タム専用
; 曲データ: 声ごとの列．[待ちフレーム][発音] の並び (tools/songexp.py が fcm.compiler の出力から作る)
;   待ち $00-$FC = そのフレーム数のあと発音 / $FD nn = nn フレーム待つだけ / $FE = 終わり / $FF bank lo hi = 飛ぶ
;   発音 (旋律): 音程(bit7 = 追加あり), ゲート, [フラグ: bit0 音色 bit1 音量 bit2 デチューン bit3 スラー, 各値]
;   発音 (打楽器): 番号
; ============================================================
.segment "CODE3"
mus_init:
        lda #$FF
        sta mus_req
        lda #0
        ldx #7
@l:     sta mst_on,x
        dex
        bpl @l
        ldx #4
@v:     sta v_state,x
        dex
        bpl @v
        sta n_on
        sta tk_on
        sta t_snd
        rts

; A = 曲番号 (0 = 止める)
mus_start:
        pha
        ; まず全部止める
        lda #0
        ldx #7
@s:     sta mst_on,x
        dex
        bpl @s
        ldx #4
@v:     sta v_state,x
        lda #$FF
        sta v_last0,x
        sta v_lasthi,x
        lda #0
        dex
        bpl @v
        sta n_on
        sta tk_on
        lda s_on+6
        bne @nn
        lda #$30
        sta $400C
@nn:    lda #$0F
        sta $4015               ; DPCM を止める
        pla
        bne @go
        rts
@go:    tax
        lda mus_ptr_lo-1,x
        sta mup
        lda mus_ptr_hi-1,x
        sta mup+1
        ldy #0
        ldx #0
@st:    lda (mup),y
        sta mst_bank,x
        sta mst_on,x
        iny
        lda (mup),y
        sta mst_lo,x
        iny
        lda (mup),y
        sta mst_hi,x
        iny
        lda #0
        sta mst_wait,x
        sta mst_pend,x
        cpx #5
        bcs @nm
        sta mr_inst,x
        sta mr_det,x
        lda #15
        sta mr_vol,x
@nm:    inx
        cpx #8
        bne @st
        rts

mus_update:
        lda mus_req
        bmi @run
        jsr mus_start
        lda #$FF
        sta mus_req
@run:   ldx #7
@s:     lda mst_on,x
        beq @ns
        jsr stream_tick
@ns:    dex
        bpl @s
        ldx #3
@v:     jsr pulse_tick
        dex
        bpl @v
        jsr tri_tick
        jmp noise_tick

; ------------------------------------------------------------ 列を 1 フレーム進める (X = 列)
stream_tick:
@loop:  lda mst_wait,x
        beq @zero
        dec mst_wait,x
        rts
@zero:  lda mst_bank,x
        sta $5114
        lda mst_lo,x
        sta mup
        lda mst_hi,x
        sta mup+1
        ldy #0
        lda mst_pend,x
        beq @item
        jsr fire
@item:  lda (mup),y
        iny
        cmp #$FD
        bcc @delta
        beq @wait
        cmp #$FF
        beq @jump
        lda #0                  ; $FE: 終わり
        sta mst_on,x
        rts
@delta: sta mst_wait,x
        lda #1
        sta mst_pend,x
        bne @save
@wait:  lda (mup),y
        iny
        sta mst_wait,x
        lda #0
        sta mst_pend,x
        beq @save
@jump:  lda (mup),y
        sta mst_bank,x
        iny
        lda (mup),y
        sta mst_lo,x
        iny
        lda (mup),y
        sta mst_hi,x
        lda #0
        sta mst_pend,x
        beq @zero
@save:  tya
        clc
        adc mup
        sta mst_lo,x
        lda mup+1
        adc #0
        sta mst_hi,x
        jmp @loop

; 発音を 1 つ読む (X = 列, Y = 読み位置．Y は進める)
fire:
        cpx #5
        bcc @mel
        lda (mup),y
        iny
        sty mt7
        tay
        cpx #5
        beq @noise
        cpx #6
        beq @dmc
        lda tk_lo,y             ; 三角波の打楽器
        sta tk_p
        lda tk_hi,y
        sta tk_p+1
        lda #0
        sta tk_pos
        lda #1
        sta tk_on
        ldy mt7
        rts
@noise: lda nz_lo,y
        sta n_p
        lda nz_hi,y
        sta n_p+1
        lda #0
        sta n_pos
        lda #1
        sta n_on
        sta n_first
        ldy mt7
        rts
@dmc:   lda #$0F
        sta $4015
        sta $4010
        lda dm_addr,y
        sta $4012
        lda dm_len,y
        sta $4013
        lda #$1F
        sta $4015
        ldy mt7
        rts
@mel:   lda (mup),y
        iny
        sta mt0
        lda (mup),y
        iny
        sta mt1
        lda #0
        sta mt2
        lda mt0
        bpl @np
        lda (mup),y
        iny
        sta mt3
        lsr mt3
        bcc @f1
        lda (mup),y
        iny
        sta mr_inst,x
@f1:    lsr mt3
        bcc @f2
        lda (mup),y
        iny
        sta mr_vol,x
@f2:    lsr mt3
        bcc @f3
        lda (mup),y
        iny
        sta mr_det,x
@f3:    lsr mt3
        bcc @np
        inc mt2
@np:    lda mt0
        and #$7F
        sta mt0
        lda mt2
        beq @new
        lda v_state,x
        cmp #1
        bne @new
        lda mt0                 ; スラー: 音程とゲートだけ替える
        sta v_note,x
        lda mt1
        sta v_gate,x
        rts
@new:   lda mr_inst,x
        sta v_inst,x
        lda mt0
        sta v_note,x
        lda mt1
        sta v_gate,x
        lda #0
        sta v_time,x
        sta v_vph,x
        lda #1
        sta v_state,x
        cpx #4
        beq @tri
        lda mr_vol,x
        sta v_scale,x
        lda mr_det,x
        sta v_det,x
        lda #0
        sta v_step,x
        rts
@tri:   sty mt7
        ldy v_inst+4
        lda tin_maxlen,y
        beq @tr
        cmp v_gate+4
        bcs @tr
        sta v_gate+4
@tr:    ldy mt7
        rts

; ------------------------------------------------------------ パルスの声 (X = 0..3)
pulse_tick:
        lda v_state,x
        bne @on
        lda v_last0,x
        cmp #$30
        beq @r0
        cpx #3
        bne @sil
        lda s_on+5
        bne @r0
@sil:   jsr vreg
        lda #$30
        ldy #0
        sta (mr),y
        sta v_last0,x
@r0:    rts
@on:    ldy v_inst,x
        sty mt5
        lda ins_env_lo,y
        sta me
        lda ins_env_hi,y
        sta me+1
        ldy v_step,x
        lda (me),y
        sta mt0                 ; aaddvvvv
        inc v_step,x
        ldy mt5
        lda v_step,x
        cmp ins_len,y
        bne @st
        lda ins_loop,y
        cmp #$FF
        bne @lp
        lda ins_len,y
        sec
        sbc #1
@lp:    sta v_step,x
@st:    lda v_time,x
        cmp #255
        beq @tm
        inc v_time,x
@tm:    lda mt0
        and #15
        sta mt1
        lda v_state,x
        cmp #1
        bne @rel
        lda mt1
        sta v_vol,x
        lda v_gate,x
        beq @vd
        dec v_gate,x
        bne @vd
        lda #2
        sta v_state,x
        lda ins_rel,y
        sta v_relc,x
        bne @vd
        lda #0
        sta v_vol,x
        sta v_state,x
        beq @vd
@rel:   lda mt1
        cmp v_vol,x
        bcs @r1
        sta v_vol,x
@r1:    dec v_relc,x
        beq @rz
        bpl @vd
@rz:    lda ins_rel,y
        sta v_relc,x
        lda v_vol,x
        cmp #2
        bcs @dv
        lda #0
        sta v_vol,x
        sta v_state,x
        beq @vd
@dv:    dec v_vol,x
@vd:    ; ---- 音程
        lda mt0
        lsr a
        lsr a
        lsr a
        lsr a
        lsr a
        lsr a
        sta mt2
        tya
        asl a
        asl a
        ora mt2
        tay
        lda ins_arp,y
        clc
        adc v_note,x
        sec
        sbc #33
        sta mt2
        ldy mt5
        lda ins_vdelay,y
        sta vb_delay
        lda ins_vrate,y
        sta vb_rate
        lda ins_vdepth,y
        sta vb_depth
        lda ins_pitlen,y
        beq @q0
        sta mt3
        lda ins_pit_lo,y
        sta me
        lda ins_pit_hi,y
        sta me+1
        ldy v_time,x
        dey
        cpy mt3
        bcc @qi
        ldy mt3
        dey
@qi:    lda (me),y
@q0:    jsr period_of
        jsr vib
        lda v_det,x
        bmi @dn
        clc
        adc mt3
        sta mt3
        bcc @cl
        inc mt4
        bne @cl
@dn:    clc
        adc mt3
        sta mt3
        bcs @cl
        dec mt4
@cl:    lda mt4
        bne @c2
        lda mt3
        cmp #8
        bcs @c3
        lda #8
        sta mt3
        bne @c3
@c2:    cmp #8
        bcc @c3
        lda #7
        sta mt4
        lda #$FF
        sta mt3
@c3:    ; ---- 音量とデューティ
        lda mt0
        and #$30
        asl a
        asl a
        ora #$30
        sta mt1
        lda v_vol,x
        asl a
        asl a
        asl a
        asl a
        ora v_scale,x
        tay
        lda voltab2,y
        ora mt1
        sta mt1
        cpx #3
        bne @w
        lda s_on+5
        beq @w
        lda #$FF                ; 効果音が鳴っている間は書かない (終わったら書き直す)
        sta v_last0,x
        sta v_lasthi,x
        rts
@w:     jsr vreg
        lda mt1
        cmp v_last0,x
        beq @w2
        sta v_last0,x
        ldy #0
        sta (mr),y
@w2:    ldy #2
        lda mt3
        sta (mr),y
        lda mt4
        cmp v_lasthi,x
        beq @r
        sta v_lasthi,x
        ora #$F8
        iny
        sta (mr),y
@r:     rts

vreg:   lda vreg_lo,x
        sta mr
        lda vreg_hi,x
        sta mr+1
        rts
vreg_lo: .byte $00, $00, $04, $04
vreg_hi: .byte $50, $40, $50, $40

; 周期: mt2 = 周期表の番号 (符号つき), A = 1/4 半音のずれ -> mt3/mt4
period_of:
        sta mt6
        cmp #$80
        ror a
        cmp #$80
        ror a
        clc
        adc mt2
        bpl @p
        lda #0
@p:     cmp #99
        bcc @k
        lda #98
@k:     tay
        lda per2_lo,y
        sta mt3
        lda per2_hi,y
        sta mt4
        lda mt6
        and #3
        beq @r
        sta mt6
        lda mt3
        sec
        sbc per2_lo+1,y
        sta mt7                 ; 隣との差 (下位 8 ビット)
        lsr a
        sta mt2                 ; d/2
        lsr a                   ; d/4
        ldy mt6
        cpy #1
        beq @sub
        cpy #2
        bne @three
        lda mt2
        bne @sub
        beq @sub
@three: clc
        adc mt2
@sub:   sta mt7
        lda mt3
        sec
        sbc mt7
        sta mt3
        bcs @r
        dec mt4
@r:     rts

; ビブラート: mt3/mt4 へ足す．vb_delay / vb_rate / vb_depth, 経過 v_time,x, 位相 v_vph,x
vib:
        lda vb_depth
        beq @r
        lda v_time,x
        cmp vb_delay
        beq @r
        bcc @r
        lda v_vph,x
        clc
        adc vb_rate
        sta v_vph,x
        ; d = 周期 >> (9 - 深さ)
        lda mt3
        sta mt6
        lda mt4
        sta mt7
        ldy vb_depth
@sh:    dey
        beq @sd
        asl mt6
        rol mt7
        jmp @sh
@sd:    lda v_vph,x
        lsr a
        lsr a
        lsr a
        lsr a
        lsr a
        tay
        lda vibtab,y
        beq @r
        and #$7F
        cmp #4
        beq @full
        lda mt7                 ; 3/4
        asl a
        clc
        adc mt7
        lsr a
        lsr a
        jmp @ap
@full:  lda mt7
@ap:    sta mt6
        lda vibtab,y
        bmi @neg
        lda mt3
        clc
        adc mt6
        sta mt3
        bcc @r
        inc mt4
        rts
@neg:   lda mt3
        sec
        sbc mt6
        sta mt3
        bcs @r
        dec mt4
@r:     rts
vibtab: .byte 0, 3, 4, 3, 0, $83, $84, $83

; ------------------------------------------------------------ 三角波
tri_tick:
        lda #0
        sta mt5                 ; 1 = 鳴らす
        ldx #4
        lda v_state+4
        beq @drum
        ldy v_inst+4
        lda tin_a1,y
        ldx v_time+4
        bne @a
        lda tin_a0,y
@a:     ldx #4
        clc
        adc v_note+4
        sec
        sbc #21
        sta mt2
        lda tin_vdelay,y
        sta vb_delay
        lda tin_vrate,y
        sta vb_rate
        lda tin_vdepth,y
        sta vb_depth
        lda tin_pitlen,y
        beq @q0
        sta mt3
        lda tin_pit_lo,y
        sta me
        lda tin_pit_hi,y
        sta me+1
        ldy v_time+4
        cpy mt3
        bcc @qi
        ldy mt3
        dey
@qi:    lda (me),y
@q0:    pha
        lda v_time+4
        cmp #255
        beq @tm
        inc v_time+4
@tm:    pla
        jsr period_of
        jsr vib
        inc mt5
        dec v_gate+4
        bne @drum
        lda #0
        sta v_state+4
@drum:  lda tk_on
        beq @out
        ldy tk_pos
        lda (tk_p),y
        sec
        sbc #21
        sta mt2
        iny
        sty tk_pos
        lda (tk_p),y
        cmp #$FF
        bne @dk
        lda #0
        sta tk_on
@dk:    lda #0
        jsr period_of
        lda #1
        sta mt5
@out:   lda mt5
        bne @play
        lda t_snd
        beq @r
        lda #$80
        sta $4008
        lda #0
        sta t_snd
        lda #$FF
        sta t_hi
        sta t_lo
@r:     rts
@play:  lda mt4
        bne @c1
        lda mt3
        cmp #2
        bcs @c1
        lda #2
        sta mt3
@c1:    lda mt4
        cmp #8
        bcc @c2
        lda #7
        sta mt4
        lda #$FF
        sta mt3
@c2:    lda t_snd
        bne @s
        lda #$FF
        sta $4008
        lda #1
        sta t_snd
@s:     lda mt3
        cmp t_lo
        bne @wr
        lda mt4
        cmp t_hi
        beq @r
@wr:    lda mt3
        sta t_lo
        sta $400A
        lda mt4
        sta t_hi
        ora #$F8
        sta $400B
        rts

; ------------------------------------------------------------ ノイズ
noise_tick:
        lda n_on
        beq @r
        ldy n_pos
        lda (n_p),y
        cmp #$FF
        bne @go
        lda #0
        sta n_on
        lda s_on+6
        bne @r
        lda #$30
        sta $400C
@r:     rts
@go:    sta mt0
        iny
        lda (n_p),y
        sta mt1
        iny
        sty n_pos
        lda s_on+6
        bne @r                  ; 効果音がノイズを使っている
        lda mt0
        ora #$30
        sta $400C
        lda mt1
        sta $400E
        lda n_first
        beq @r
        lda #$F8
        sta $400F
        lda #0
        sta n_first
        rts

.include "../build/music.inc"
