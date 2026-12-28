; ---------------------------------------------------------------- 音
; 曲：4 本の列．0-95 音の高さ，$60 休み，$80-$BF 長さ(1-64)，$C0-$CF 音色，$F0 くり返し先(2)，$FF おわり
.segment "BSS"
s_on: .res 1
s_song: .res 1
s_bank: .res 1
s_tmp: .res 1
s_acc: .res 1
ch_pl: .res 4
ch_ph: .res 4
ch_len: .res 4          ; 今の長さ
ch_cnt: .res 4
ch_note: .res 4         ; $FF 休み
ch_ins: .res 4
ch_age: .res 4
ch_env: .res 4
ch_hi: .res 4           ; 最後に書いた上位
fxa_l: .res 1           ; 効果音 矩形
fxa_h: .res 1
fxb_l: .res 1           ; 効果音 雑音
fxb_h: .res 1
duck: .res 1
.segment "ZEROPAGE"
sp0: .res 2
sp1: .res 2
.segment "CODE"
snd_play:               ; A=曲（0=止める）．同じ曲なら続ける
 cmp s_song
 bne @go
 rts
@go:
 sta s_song
 ldx #0
 stx s_on
 stx s_acc
 cmp #0
 beq @quiet
 tax
 lda songbank-1,x
 sta s_bank
 lda songtempo-1,x
 sta s_tmp
 txa
 asl
 asl
 asl
 tay
 ldx #0
@l: lda songptr-8,y
 sta ch_pl,x
 lda songptr-7,y
 sta ch_ph,x
 lda #0
 sta ch_cnt,x
 sta ch_age,x
 sta ch_ins,x
 lda #$FF
 sta ch_note,x
 sta ch_hi,x
 lda #4
 sta ch_len,x
 iny
 iny
 inx
 cpx #4
 bne @l
 lda #1
 sta s_on
 rts
@quiet:
 lda #$30
 sta $4000
 sta $4004
 sta $400C
 lda #$80
 sta $4008
 rts
sfx:                    ; A=番号
 stx sfxsave
 tax
 lda sfxal,x
 ora sfxah,x
 beq @b
 lda sfxal,x
 sta fxa_l
 lda sfxah,x
 sta fxa_h
@b: lda sfxbl,x
 ora sfxbh,x
 beq @c
 lda sfxbl,x
 sta fxb_l
 lda sfxbh,x
 sta fxb_h
@c: ldx sfxsave
 rts
.segment "BSS"
sfxsave: .res 1
.segment "CODE"
snd_tick:
 lda s_on
 beq @fx
 lda #$86
 sta $8000
 lda s_bank
 sta $8001
 lda s_acc
 clc
 adc s_tmp
 sta s_acc
 bcc @nr
 ldx #3
@r: jsr chrow
 dex
 bpl @r
@nr: ldx #3
@e: jsr chenv
 dex
 bpl @e
@fx: jsr sfxtick
 lda #$86
 sta $8000
 lda bank8
 sta $8001
 rts
chrow:                  ; X=本
 lda ch_cnt,x
 beq @rd
 dec ch_cnt,x
 bne @rd0
 beq @rd
@rd0: rts
@rd:
 lda ch_pl,x
 sta sp0
 lda ch_ph,x
 sta sp0+1
 beq @rd0
 ldy #0
@n: lda (sp0),y
 iny
 cmp #$61
 bcc @note
 cmp #$C0
 bcc @len
 cmp #$F0
 beq @loop
 cmp #$FF
 beq @end
 and #15
 sta ch_ins,x
 jmp @n
@len: and #$3F
 sta ch_len,x
 inc ch_len,x
 jmp @n
@loop: lda (sp0),y
 pha
 iny
 lda (sp0),y
 sta sp0+1
 pla
 sta sp0
 ldy #0
 beq @n
@end: lda #0
 sta ch_ph,x
 lda #$FF
 sta ch_note,x
 rts
@note: cmp #$60
 bne @on
 lda #$FF
@on: sta ch_note,x
 lda #0
 sta ch_age,x
 lda ch_len,x
 sta ch_cnt,x
 tya
 clc
 adc sp0
 sta ch_pl,x
 lda sp0+1
 adc #0
 sta ch_ph,x
 rts
chenv:
 cpx #2
 jeq @tri
 cpx #3
 bne @pul
 jmp @noi
@pul:
 lda ch_note,x
 cmp #$FF
 jeq @off
 ldy ch_ins,x
 lda insl,y
 sta sp1
 lda insh,y
 sta sp1+1
 ldy ch_age,x
 lda (sp1),y
 cmp #$FF
 bne @k
 dec ch_age,x           ; 最後の値でとめる
 dey
 lda (sp1),y
@k: ora #$30
 cpx #1
 bne @w0
 ldy fxa_h
 bne @adv               ; 効果音が使っている
 sta $4004
 jmp @pit
@w0: sta $4000
@pit:
 ldy ch_note,x
 lda notel,y
 sta sp1
 lda noteh,y
 sta sp1+1
 lda ch_age,x           ; ビブラート：18 コマ目から
 cmp #18
 bcc @nv
 lda ch_ins,x
 cmp #4
 bcs @nv
 lda ch_env,x
 lsr
 and #7
 tay
 lda vibt,y
 clc
 adc sp1
 sta sp1
@nv: inc ch_env,x
 cpx #1
 beq @p1
 lda sp1
 sta $4002
 lda sp1+1
 cmp ch_hi
 beq @adv
 sta ch_hi
 sta $4003
 jmp @adv
@p1: lda sp1
 sta $4006
 lda sp1+1
 cmp ch_hi+1
 beq @adv
 sta ch_hi+1
 sta $4007
@adv: lda ch_age,x
 cmp #62
 bcs @x
 inc ch_age,x
@x: rts
@off: lda #$30
 cpx #1
 bne @o0
 ldy fxa_h
 bne @x
 sta $4004
 rts
@o0: sta $4000
 rts
@tri:
 ldy ch_note+2
 cpy #$FF
 beq @toff
 lda ch_ins+2
 cmp #1
 beq @kick              ; 低い太鼓：高さが落ちる
 cmp #2
 bne @hold
 lda ch_age+2           ; 音色 2＝短く切る
 cmp #7
 bcs @toff
@hold:
 lda #$FF
 sta $4008
 lda notel,y
 sta $400A
 lda noteh,y
 sta $400B
 inc ch_age+2
 bpl @tx
 dec ch_age+2
@tx: rts
@kick: lda ch_age+2
 cmp #8
 bcs @hold2
 asl
 asl
 asl
 asl
 asl
 sta $400A
 lda ch_age+2
 lsr
 lsr
 lsr
 clc
 adc #1
 sta $400B
 lda #$FF
 sta $4008
 inc ch_age+2
 rts
@hold2:                 ; 打った後は元の低音に戻る
 lda #0
 sta ch_ins+2
 beq @hold
@toff: lda #$80
 sta $4008
 rts
@noi:
 lda fxb_h
 bne @nx
 ldy ch_note+3
 cpy #$FF
 beq @noff
 lda druml,y
 sta sp1
 lda drumh,y
 sta sp1+1
 ldy ch_age+3
 lda (sp1),y
 cmp #$FF
 beq @noff
 sta sp0
 and #15
 sta $400E
 lda sp0
 lsr
 lsr
 lsr
 lsr
 ora #$30
 sta $400C
 lda #8
 sta $400F
 inc ch_age+3
@nx: rts
@noff: lda #$30
 sta $400C
 rts
vibt: .byte 0,1,2,1,0,<-1,<-2,<-1
sfxtick:                ; 効果音は常に固定銀行の表
 lda fxa_h
 beq @b
 sta sp0+1
 lda fxa_l
 sta sp0
 ldy #0
 lda (sp0),y
 cmp #$FF
 bne @a
 lda #0
 sta fxa_h
 lda #$FF
 sta ch_hi+1
 lda #$30
 sta $4004
 bne @b
@a: sta $4004
 iny
 lda #8
 sta $4005
 lda (sp0),y
 sta $4006
 iny
 lda (sp0),y
 cmp ch_hi+1
 beq @s
 sta ch_hi+1
 sta $4007
@s: lda sp0
 clc
 adc #3
 sta fxa_l
 bcc @b
 inc fxa_h
@b: lda fxb_h
 beq @x
 sta sp0+1
 lda fxb_l
 sta sp0
 ldy #0
 lda (sp0),y
 cmp #$FF
 bne @c
 lda #0
 sta fxb_h
 lda #$30
 sta $400C
 rts
@c: sta $400C
 iny
 lda (sp0),y
 sta $400E
 lda #8
 sta $400F
 lda sp0
 clc
 adc #2
 sta fxb_l
 bcc @x
 inc fxb_h
@x: rts
