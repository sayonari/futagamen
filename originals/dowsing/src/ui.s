; ---------------------------------------------------------------- 場面・計器盤・せりふ・保存
.segment "BSS"
foundt: .res 1
polish: .res 1
selhold: .res 1
fadet: .res 1
escape: .res 1
mpw: .res 1
moview: .res 1
heatt: .res 1
menusel: .res 1
hassave: .res 1
savseq: .res 1
sprhide: .res 1
subq: .res 1
langsh: .res 1          ; 画面に出ている文の言葉
.segment "CODE"
; ---- 画面の位置を決める
camera:
 lda moview
 beq @h
 lda mpx
 sec
 sbc #120
 sta t0
 lda mpx+1
 sbc #0
 sta t1
 lda mpy
 sec
 sbc #96
 sta t2
 lda mpy+1
 sbc #0
 sta t3
 jmp @tgt
@h:
 ldx #<-100
 lda face
 beq @a
 ldx #<-140
@a: stx t4
 lda px+1
 clc
 adc t4
 sta t0
 lda px+2
 adc #$FF
 sta t1
 lda py+1
 sec
 sbc #92
 sta t2
 lda py+2
 sbc #0
 sta t3
 lda pad                ; 上下を見る
 and #P_D
 beq @tgt
 lda ground
 beq @tgt
 lda t2
 clc
 adc #40
 sta t2
 bcc @tgt
 inc t3
@tgt:
 lda t1
 bpl @x1
 lda #0
 sta t0
 sta t1
@x1: cmp #3
 bcc @x2
 lda #3
 sta t1
 lda #0
 sta t0
@x2:
 lda t3
 bpl @y1
 lda #0
 sta t2
 sta t3
@y1: lda t2
 cmp #<560
 lda t3
 sbc #>560
 bcc @y2
 lda #<560
 sta t2
 lda #>560
 sta t3
@y2:
 ; 近づく：差/8（上限 4，下限 1）
 lda t0
 sec
 sbc camx
 sta t4
 lda t1
 sbc camx+1
 jsr @step
 clc
 adc camx
 sta camx
 txa
 adc camx+1
 sta camx+1
 lda t2
 sec
 sbc camy
 sta t4
 lda t3
 sbc camy+1
 jsr @stepy
 clc
 adc camy
 sta camy
 txa
 adc camy+1
 sta camy+1
 rts
@step: ldy #3
 bne @sg
@stepy: ldy #4
@sg: sty t6
 sta t5
 cmp #0
 bmi @neg
 beq @p
 lda #255
 sta t4
@p: lda t4
 beq @z
 lsr
 lsr
 lsr
 bne @p1
 lda t4
 cmp #4
 lda #0
 rol
@p1: cmp t6
 bcc @p2
 lda t6
@p2: ldx #0
 rts
@z: tax
 rts
@neg:
 lda #0
 sec
 sbc t4
 sta t4
 lda #0
 sbc t5
 beq @n0
 lda #255
 sta t4
@n0: lda t4
 lsr
 lsr
 lsr
 bne @n1
 lda t4
 cmp #4
 lda #0
 rol
@n1: cmp t6
 bcc @n2
 lda t6
@n2: ldx #0
 cmp #0
 beq @r
 dex
 eor #$FF
 clc
 adc #1
@r: rts

camcommit:
 lda camy
 sta t0
 lda camy+1
 sta t1
@m: lda t0
 cmp #240
 lda t1
 sbc #0
 bcc @k
 lda t0
 sec
 sbc #240
 sta t0
 lda t1
 sbc #0
 sta t1
 jmp @m
@k: lda t0
 sta n_sy
 lda camx
 sta n_sx
 lda camx+1
 and #1
 sta n_nt
 lda shake
 beq @ns
 dec shake
 and #2
 beq @ns
 lda n_sx
 clc
 adc #2
 sta n_sx
 bcc @ns
 lda n_nt
 eor #1
 sta n_nt
@ns:
 lda camx
 lsr
 lsr
 and #15
 clc
 adc theme
 sta n_chr+2
 lda frame
 lsr
 lsr
 lsr
 and #3
 clc
 adc animc
 sta n_chr+3
 rts

; ---- せりふ  A=番号
.segment "PLAY"
say:
 sta st_msg
 sta msgon
 inc msgon
 lda #0
 sta msgc
 sta msgr
 sta msgt
 lda #4
 sta msgclr
 lda #SFX_TALK
 jmp sfx
hush: lda #0
 sta msgon
 lda #$28
 sta hudnt
 rts
saytick:
 lda msgon
 bne @a
 rts
@a: lda vqn
 bne @x
 lda msgclr
 beq @type
 dec msgclr             ; 4 コマで欄を空にする
 lda msgclr
 asl
 asl
 asl
 asl
 asl
 adc #$40
 sta t1
 lda #$2F
 sta t0
 lda #32
 jsr vqopen
 ldy #32
 lda #0
@c: sta vq,x
 inx
 dey
 bne @c
 jsr vqclose
 lda msgclr
 bne @x
 lda msgon
 sec
 sbc #1
 jsr txtptr
 lda p1
 sta msgp
 lda p1+1
 sta msgp+1
 lda #$2C
 sta hudnt
@x: rts
@type:
 lda msgt
 beq @go
 dec msgt
 bne @x
 jmp hush
@go:
 lda frame
 lsr
 bcs @x
 lda #BANK_TEXT
 sta bank8
 jsr setbanks
 lda msgp
 sta p1
 lda msgp+1
 sta p1+1
 ldy #0
 lda (p1),y
 inc msgp
 bne @i
 inc msgp+1
@i: cmp #$FF
 bne @n1
 lda #150               ; 読む時間
 sta msgt
 rts
@n1: cmp #$FD
 bne @n2
 lda #64
 sta msgr
 lda #0
 sta msgc
 rts
@n2:
 pha
 ldx #$2F
 stx t0
 cmp #GL_DAKU
 beq @dk
 cmp #GL_HAN
 beq @dk
 lda msgc
 clc
 adc #$62
 adc msgr
 sta t1
 inc msgc
 lda #1
 jsr vqopen
 pla
 sta vq,x
 inx
 jsr vqclose
 ; 次が濁点なら同じコマに
 ldy #1
 lda (p1),y
 cmp #GL_DAKU
 beq @dn
 cmp #GL_HAN
 beq @dn
 lda msgc
 and #1
 beq @q
 lda #SFX_TYPE
 jsr sfx
@q: rts
@dn: pha
 inc msgp
 bne @dk
 inc msgp+1
@dk: lda msgc
 clc
 adc #$41
 adc msgr
 sta t1
 lda #$2F
 sta t0
 lda #1
 jsr vqopen
 pla
 sta vq,x
 inx
 jmp vqclose
.segment "CODE"
txtptr:                 ; A=番号 → p1（文の銀行に切り替わる）
 pha
 lda #BANK_TEXT
 sta bank8
 jsr setbanks
 pla
 ldx st_lang
 beq @j
 clc
 adc #NTEXT
@j: asl
 tay
 lda #0
 rol
 clc
 adc #$80
 sta p1+1
 lda #0
 sta p1
 lda (p1),y
 pha
 iny
 lda (p1),y
 sta p1+1
 pla
 sta p1
 rts
; 画面を消している間に文を直接書く  A=番号 t0:t1=文字段の番地
puttext:
 pha
 lda t0
 sta t2
 lda t1
 sta t3
 pla
 jsr txtptr
 ldy #0
@l: lda (p1),y
 cmp #$FF
 beq @x
 cmp #$FD
 bne @n
 lda t3                 ; 改行＝2 段下
 clc
 adc #64
 sta t3
 sta t1
 lda t2
 adc #0
 sta t2
 sta t0
 iny
 bne @l
@n: cmp #GL_DAKU
 beq @d
 cmp #GL_HAN
 beq @d
 ldx t0
 stx $2006
 ldx t1
 stx $2006
 sta $2007
 inc t1
 bne @k
 inc t0
@k: iny
 bne @l
@d: pha
 lda t1
 sec
 sbc #33
 tax
 lda t0
 sbc #0
 sta $2006
 stx $2006
 pla
 sta $2007
 iny
 bne @l
@x: rts

; ---- 計器盤
.segment "PLAY"
hudtick:
 lda vqn
 bne @x
 lda hudi
 clc
 adc #1
 cmp #5
 bcc @a
 lda #0
@a: sta hudi
 beq @heart
 cmp #1
 beq @bat
 cmp #2
 beq @depth
 cmp #3
 beq @got
 jmp @val
@x: rts
@heart:
 lda hp
 ora st_hpmax
 eor frame
 and #0
 lda hp
 cmp hudv
 beq @x
 sta hudv
 lda #$2B
 sta t0
 lda #$62
 sta t1
 lda st_hpmax
 jsr vqopen
 ldy #0
@h1: lda #HT_HEART
 cpy hp
 bcc @h2
 lda #HT_HEART0
@h2: sta vq,x
 inx
 iny
 cpy st_hpmax
 bne @h1
 jmp vqclose
@bat:
 lda st_bat
 lsr
 cmp hudv+1
 beq @x
 sta hudv+1
 sta t2                 ; 0..50 → 6 マス×8 = 48
 lda #$2B
 sta t0
 lda #$83
 sta t1
 lda #6
 jsr vqopen
 ldy #6
@b1: lda t2
 cmp #8
 bcc @b2
 lda #8
@b2: pha
 clc
 adc #HT_BAR
 sta vq,x
 inx
 pla
 sta t3
 lda t2
 sec
 sbc t3
 sta t2
 dey
 bne @b1
 jmp vqclose
@depth: rts
@x2: rts
@got:
 lda st_got
 cmp hudv+3
 bne @g0
 lda st_relic
 cmp hudv+4
 beq @x2
@g0:
 lda st_relic
 sta hudv+4
 lda st_got
 sta hudv+3
 sta t2
 lda #$2B
 sta t0
 lda #$97
 sta t1
 lda #6
 jsr vqopen
 ldy #6
@g1: lsr t2
 lda #HT_PIP0
 bcc @g2
 lda #HT_PIP
@g2: sta vq,x
 inx
 dey
 bne @g1
 jsr vqclose
 ldy layer              ; ともしび
 lda st_relic
 and bit6,y
 beq @r0
 lda #4
@r0: clc
 adc #HT_LAMP
 sta t2
 lda #$74
 sta t1
 lda #2
 jsr vqopen
 lda t2
 sta vq,x
 clc
 adc #1
 sta vq+1,x
 inx
 inx
 jsr vqclose
 lda #$94
 sta t1
 lda #2
 jsr vqopen
 lda t2
 clc
 adc #2
 sta vq,x
 adc #1
 sta vq+1,x
 inx
 inx
 jmp vqclose
@val:
 lda st_val
 cmp hudv+5
 jeq @x2
 sta hudv+5
 lda #$2B
 sta t0
 lda #$78
 sta t1
 jmp num5
num5:                   ; st_val → 5 けた
 lda st_val
 sta t2
 lda st_val+1
 sta t3
 lda #5
 jsr vqopen
 ldy #3
@l: lda #GL_0
 sta vq,x
@s: lda t2
 cmp d10l,y
 lda t3
 sbc d10h,y
 bcc @n
 sta t3
 lda t2
 sbc d10l,y
 sta t2
 inc vq,x
 bne @s
@n: inx
 dey
 bpl @l
 lda t2
 clc
 adc #GL_0
 sta vq,x
 inx
 jmp vqclose
d10l: .byte <10,<100,<1000,<10000
d10h: .byte >10,>100,>1000,>10000

; ---------------------------------------------------------------- 下画面の注文
mailbox:
 lda o_seq
 cmp st_ack
 bne @go
 rts
@go:
 lda o_cmd
 cmp #10
 bcs @bad
 asl
 tay
 lda ctab,y
 sta pc
 lda ctab+1,y
 sta pc+1
 lda #>(@ret-1)
 pha
 lda #<(@ret-1)
 pha
 jmp (pc)
@bad: lda #2
@ret: sta st_res
 lda o_seq
 sta st_ack
 rts
ctab: .word c_bad,c_ping,c_rub,c_valve,c_path,c_table,c_lang,c_save,c_call,c_bad
c_bad: lda #2
 rts
c_play: lda scene
 cmp #SC::PLAY
 rts
c_ping:
 jsr c_play
 bne @no
 lda o_a0
 cmp #64
 bcs c_bad
 lda o_a1
 cmp #48
 bcs c_bad
 lda st_bat
 cmp #8
 bcc @low
 sbc #8
 sta st_bat
 lda o_a0
 sta st_pcx
 lda o_a1
 sta st_pcy
 jsr pingstart
 lda #0
 rts
@no: lda #1
 rts
@low: lda #3
 rts
c_rub:                  ; 鑑定おわり a0=品 a1=星 1..3
 ldx o_a0
 cpx #36
 bcs c_bad
 lda cat,x
 beq c_bad
 cmp #2
 bcs c_bad4
 lda o_a1
 beq c_bad
 cmp #4
 bcs c_bad
 jsr grade
 lda scene
 cmp #SC::FOUND
 bne @a
 lda #3
 sta st_fst
@a: jsr dosave
 lda #0
 rts
c_bad4: lda #4
 rts
grade:                  ; X=品 A=星
 pha
 clc
 adc #1
 sta cat,x
 pla
 tay
 lda gval-1,y
 jsr addval
 lda hp
 cmp st_hpmax
 bcs @b
 inc hp
@b: lda st_bat
 clc
 adc #20
 cmp #100
 bcc @c
 lda #100
@c: sta st_bat
 ; 完全鑑定 6 個ごとに いのちの上限 +1
 ldx #35
 ldy #0
@l: lda cat,x
 cmp #2
 bcc @n
 iny
@n: dex
 bpl @l
 tya
 ldx #3
@d: cmp #6
 bcc @e
 sbc #6
 inx
 bne @d
@e: cpx #7
 bcc @f
 ldx #6
@f: cpx st_hpmax
 bcc @g
 beq @g
 stx st_hpmax
 stx hp
 lda #$FF
 sta hudv
@g: lda #SFX_GRADE
 jmp sfx
gval: .byte 30,80,200
c_valve:
 jsr c_play
 bne @no
 lda o_a0
 cmp nvalve
 bcs @no
 jsr valve
 lda #0
 rts
@no: lda #1
 rts
c_path:                 ; もぐらの道：a0=向き 4 つ a1=数 a2 bit0=はじめから
 jsr c_play
 bne @no
 lda layer
 cmp #2
 bcc @no
 lda o_a2
 and #1
 beq @app
 lda #0
 sta mqr
 sta mqw
 lda mo_s
 bne @app
 jsr moleout
@app:
 lda o_a1
 and #7
 cmp #5
 bcs @no
 sta t2
 lda o_a0
 sta t3
@l: lda t2
 beq @ok
 lda mqw                ; あふれたら受けない
 clc
 adc #1
 and #63
 cmp mqr
 beq @no
 ldx mqw
 sta mqw
 lda t3
 and #3
 sta mqbuf,x
 lsr t3
 lsr t3
 dec t2
 jmp @l
@ok: lda #0
 rts
@no: lda #1
 rts
c_table:                ; 1=鑑定台を開いた 0=閉じた
 lda o_a0
 beq @close
 lda scene
 cmp #SC::FOUND
 beq @f
 cmp #SC::PLAY
 bne @no
 lda #SC::MENU
 sta scene
 lda #0
 rts
@f: lda st_fst
 cmp #1
 bne @no
 lda #2
 sta st_fst
@ok: lda #0
 rts
@close:
 lda scene
 cmp #SC::MENU
 bne @c2
 lda #SC::PLAY
 sta scene
 lda #0
 sta bgfade
 jsr fadepal
 bne @ok
@c2: cmp #SC::FOUND
 bne @no
 lda #3
 sta st_fst
 bne @ok
@no: lda #1
 rts
c_lang:                 ; a0=0 日本語 1 英語   a1=1 下画面が端末の設定を伝えただけ（本人が選んでいれば受けない）
 lda o_a1
 beq @pick
 lda st_flags
 lsr
 bcs @no
 lda st_flags
 ora #2
 sta st_flags
 lda o_a0
 and #1
 sta st_lang
 lda #0
 rts
@pick: lda o_a0
 and #1
 jsr picklang
 lda #0
 rts
@no: lda #1
 rts
.segment "CODE"
; 本人が選んだ言葉：冒険の記録とは別の小さな控えに残す（A=0/1）
LREC=$7DF0              ; 'H' 'L' 言葉 言葉の反転（最後に書く）
picklang:
 sta st_lang
 lda st_flags
 ora #1
 sta st_flags
 lda #0
 sta LREC+3
 lda #'H'
 sta LREC
 lda #'L'
 sta LREC+1
 lda st_lang
 sta LREC+2
 eor #$FF
 sta LREC+3
 rts
loadlang:               ; 記録を読んだ後に：控え → 冒険の記録 の順に尊重する
 lda LREC
 cmp #'H'
 bne @old
 lda LREC+1
 cmp #'L'
 bne @old
 lda LREC+2
 cmp #2
 bcs @old
 eor #$FF
 cmp LREC+3
 bne @old
 lda LREC+2
 sta st_lang
@set: lda st_flags
 ora #1
 sta st_flags
@x: rts
@old: lda hassave       ; 控えのない前からの記録：その中の言葉
 bne @set
 rts
; 濁点の無い 1 行だけ：t2 の 1 段上へ  A=番号
vqtop:
 jsr txtptr
 lda #$2B
 sta t0
 lda t2
 sec
 sbc #32
 sta t1
 lda t3
 jsr vqopen
 stx t4
 ldy t3
 lda #0
@c: sta vq,x
 inx
 dey
 bne @c
 jsr vqclose
 ldx t4
 ldy #0
@l: lda (p1),y
 cmp #$FD
 bcs @x
 sta vq,x
 inx
 iny
 bne @l
@x: rts
; 1 行の文を vq に積む（濁点は上の段へ）  A=番号 t2=文字段の下位（上位 $2B） t3=幅
vqtext:
 jsr txtptr
 lda #$2B
 sta t0
 lda t2
 sec
 sbc #32
 sta t1
 jsr @open
 stx t4
 jsr @clr
 lda t2
 sta t1
 jsr @open
 stx t5
 jsr @clr
 ldy #0
 ldx t5
@l: lda (p1),y
 cmp #$FD
 bcs @x
 cmp #GL_DAKU
 beq @d
 cmp #GL_HAN
 beq @d
 sta vq,x
 inx
@n: iny
 bne @l
@x: rts
@d: stx t6
 txa
 clc
 adc t4
 sec
 sbc t5
 tax
 lda (p1),y
 sta vq-1,x
 ldx t6
 bne @n
@open: lda t3
 jmp vqopen
@clr: ldy t3
 lda #0
@c: sta vq,x
 inx
 dey
 bne @c
 jmp vqclose
; 遊んでいる間に言葉が変わった：層の名前と，出ている文を書き直す
langtick:
 lda st_lang
 cmp langsh
 beq @x
 lda vqn
 ora ncell
 ora paldirty
 bne @x
 lda st_lang
 sta langsh
 lda #$8A
 sta t2
 lda #10
 sta t3
 lda layer
 clc
 adc #MSG_LAYER
 jsr vqtext
 lda msgon
 beq @x
 lda st_msg
 jmp say
@x: rts
.segment "PLAY"
c_save: jsr dosave
 lda #0
 rts
c_call:                 ; もぐら a0=0 呼び戻す 1 いまの場所に出す
 lda #0
 sta mqr
 sta mqw
 lda o_a0
 bne @out
 sta mo_s
 rts
@out: jsr c_play
 bne @no
 lda layer
 cmp #2
 bcc @no
 jsr moleout
 lda #0
 rts
@no: lda #1
 rts

; ---- 音波（上の画面のひらめき）
pingstart:
 lda #120
 sta st_ping
 lda #SFX_PING
 jsr sfx
 lda st_pcx
 sta cx
 lda st_pcy
 sta cy
 jsr cellpos
 lda #30
 sta t7
 lda #0
 sta t6
 ldy #7
@l: tya
 pha
 lda pgx,y
 sta t4
 lda pgy,y
 sta t5
 lda #SP_GLINT
 ldx #3
 jsr fx
 pla
 tay
 dey
 bpl @l
 lda dark
 beq @x
 lda #2
 sta lampr
 lda #255
 sta hcx
 lda #0
 sta lqi
@x: rts
pgx: .byte 60,42,0,<-42,<-60,<-42,0,42
pgy: .byte 0,42,60,42,0,<-42,<-60,<-42
pingtick:
 lda st_ping
 beq @x
 dec st_ping
 bne @g
 lda dark               ; ランプの広さを元へ
 beq @x
 lda #0
 sta lampr
 lda #255
 sta hcx
 lda #8
 sta lqr
 lda #0
 sta lqi
@x: rts
@g:
 ; 近くの宝をきらめかせる
 lda st_ping
 and #7
 bne @x
 lda st_ping
 lsr
 lsr
 lsr
 tay
 cpy #6
 bcc @t
 tya
 sbc #6
 tay
 cpy #6
 bcs @x
@t: lda trx,y
 bmi @x
 sta cx
 sec
 sbc st_pcx
 clc
 adc #8
 cmp #17
 bcs @x
 lda try,y
 sta cy
 sec
 sbc st_pcy
 clc
 adc #7
 cmp #15
 bcs @x
 jsr getcell
 cpx #K_SOFTT
 bne @x
 jsr cellpos
 lda #0
 sta t4
 sta t5
 sta t6
 lda #14
 sta t7
 lda #SP_GLINT
 ldx #3
 jmp fx

; ---------------------------------------------------------------- 相棒のもぐら
moleout:
 WX 8
 WY 20
 jsr probe
molesnap:
 lda cx
 sta mo_x
 jsr mul16
 sta mpx
 stx mpx+1
 lda cy
 sta mo_y
 jsr mul16
 sta mpy
 stx mpy+1
 lda #1
 sta mo_s
 lda #0
 sta mst
 lda #SFX_MOLE
 jmp sfx
moletick:
 lda mqw
 sec
 sbc mqr
 and #63
 sta mo_q
 lda mo_s
 bne @a
 rts
@a: lda mst
 bne @move
 ldx mqr
 cpx mqw
 beq @idle
 lda mqbuf,x
 sta mdir
 inx
 txa
 and #63
 sta mqr
 ldy mdir               ; 0 右 1 下 2 左 3 上
 lda mo_x
 clc
 adc mdx,y
 sta cx
 lda mo_y
 clc
 adc mdy,y
 sta cy
 jsr getcell
 cpx #K_SWOFF
 beq @ok
 lda kflag,x
 tay
 and #FL::SOLID
 beq @ok
 tya
 and #FL::DIG
 bne @ok
 lda mqw                ; 岩：止まる
 sta mqr
 lda #SFX_CLANG
 jmp sfx
@ok: lda cx
 sta mo_x
 lda cy
 sta mo_y
 lda #16
 sta mst
 lda #1
 sta mo_s
 rts
@idle: lda #2
 sta mo_s
 rts
@move:
 ldy mdir
 lda mdx,y
 beq @v
 bmi @l
 inc mpx
 bne @e
 inc mpx+1
 bne @e
@l: lda mpx
 bne @l1
 dec mpx+1
@l1: dec mpx
 jmp @e
@v: lda mdy,y
 bmi @u
 inc mpy
 bne @e
 inc mpy+1
 bne @e
@u: lda mpy
 bne @u1
 dec mpy+1
@u1: dec mpy
@e: dec mst
 lda mst
 and #7
 bne @x
 lda mpx
 clc
 adc #4
 sta t0
 lda mpx+1
 adc #0
 sta t1
 lda mpy
 sta t2
 lda mpy+1
 sta t3
 lda #0
 sta t4
 jsr dust
 lda mst
 bne @x
 lda mo_x
 sta cx
 lda mo_y
 sta cy
 jsr getcell
 cpx #K_SWOFF
 bne @g
 jmp hitswitch
@g: cpx #K_SOFTG
 bne @x
 lda #K_SOFT
 jsr setcell1
 jsr getgem
@x: rts
mdx: .byte 1,0,<-1,0
mdy: .byte 0,1,0,<-1
drawmole:
 lda mo_s
 beq @x
 lda mpx
 sta t0
 lda mpx+1
 sta t1
 lda mpy
 sta t2
 lda mpy+1
 sta t3
 ldx #3
 ldy mdir
 cpy #2
 bne @f
 ldx #$43
@f: lda frame
 and #8
 beq @g
 lda #2
@g: ldy mst
 bne @h
 lda #4
@h: clc
 adc #SP_MOLE
 jmp spr16
@x: rts

; ---- 地図を 4 行ずつ下画面へ流す
.segment "CODE"
stream:
 inc mpw
 lda mpw
 cmp #18
 bcc @a
 lda #0
 sta mpw
 lda #0
@a:
 cmp #8
 beq @done
 bcs @x
 cmp #0
 bne @row
 lda #$FF
 sta mapidx
 lda #0
@row:                   ; 段 0..7：半行ずつ
 sta t0
 asl
 asl
 asl
 asl
 tax                    ; mapwin の位置
 lda strgrp
 asl
 asl
 sta t1
 lda t0
 lsr
 ora t1
 tay                    ; 行
 lda rowlo,y
 clc
 adc #65
 sta p0
 lda rowhi,y
 adc #0
 sta p0+1
 lda t0
 and #1
 beq @l0
 lda #32
@l0: tay
 lda #16
 sta t2
@l: stx t3
 lda (p0),y
 tax
 lda kcls,x
 asl
 asl
 asl
 asl
 sta t4
 iny
 lda (p0),y
 iny
 tax
 lda kcls,x
 ora t4
 ldx t3
 sta mapwin,x
 inx
 dec t2
 bne @l
@x: rts
@done: lda strgrp
 sta mapidx
 clc
 adc #1
 cmp #12
 bcc @d1
 lda #0
@d1: sta strgrp
 rts
.segment "BSS"
strgrp: .res 1

; ---------------------------------------------------------------- 保存（2 か所に交互．最後に検査の値）
.segment "WRAM"
.res 0
sav0 = $7E00
sav1 = $7F00
SAVN=64
.segment "BSS"
savbuf: .res SAVN       ; 'HD2' 番号 層 ともしび 価値2 上限 言語 sid2 total cat36
.segment "SCEN"
; 0..2 合図 3 通し番号 4 層 5 ともしび 6,7 価値 8 上限 9 言語 10,11 名札 12 発見数 13.. 図鑑 62,63 検査
.segment "CODE"
dosave:
 lda #'H'
 sta savbuf
 lda #'D'
 sta savbuf+1
 lda #'2'
 sta savbuf+2
 inc savseq
 lda savseq
 sta savbuf+3
 lda layer
 sta savbuf+4
 lda st_relic
 sta savbuf+5
 lda st_val
 sta savbuf+6
 lda st_val+1
 sta savbuf+7
 lda st_hpmax
 sta savbuf+8
 lda st_lang
 sta savbuf+9
 lda st_sid
 sta savbuf+10
 lda st_sid+1
 sta savbuf+11
 lda st_total
 sta savbuf+12
 ldx #35
@c: lda cat,x
 sta savbuf+13,x
 dex
 bpl @c
 jsr savsum
 lda savseq
 lsr
 lda #>sav0
 adc #0
 sta p2+1
 lda #0
 sta p2
 ldy #62                ; 先に検査の値を壊してから中身，最後に検査
 lda #0
 sta (p2),y
 iny
 sta (p2),y
 ldy #61
@w: lda savbuf,y
 sta (p2),y
 dey
 bpl @w
 ldy #62
 lda t0
 sta (p2),y
 iny
 lda t1
 sta (p2),y
 rts
savsum:                 ; savbuf → t0,t1
 lda #$A5
 sta t0
 lda #$3C
 sta t1
 ldx #0
@l: lda t0
 clc
 adc savbuf,x
 sta t0
 eor t1
 asl
 adc #0
 sta t1
 inx
 cpx #62
 bne @l
 rts
savread:                ; A=上位 → savbuf，正しければ C=1
 sta p2+1
 lda #0
 sta p2
 ldy #63
@l: lda (p2),y
 sta savbuf,y
 dey
 bpl @l
 jsr savsum
 lda t0
 cmp savbuf+62
 bne @no
 lda t1
 cmp savbuf+63
 bne @no
 lda savbuf
 cmp #'H'
 bne @no
 lda savbuf+4
 cmp #6
 bcs @no
 sec
 rts
@no: clc
 rts
loadsave:               ; 新しいほうを読む．C=1 あり
 lda #0
 sta hassave
 lda #>sav0
 jsr savread
 bcc @b
 inc hassave
 lda savbuf+3
 sta t7
@b: lda #>sav1
 jsr savread
 bcc @c
 lda hassave
 beq @use
 lda savbuf+3
 sec
 sbc t7
 bmi @c
@use: lda #1
 sta hassave
 bne @apply
@c: lda hassave
 bne @a2
 clc
 rts
@a2: lda #>sav0
 jsr savread
@apply:
 lda savbuf+3
 sta savseq
 lda savbuf+4
 sta layer
 lda savbuf+5
 sta st_relic
 lda savbuf+6
 sta st_val
 lda savbuf+7
 sta st_val+1
 lda savbuf+8
 sta st_hpmax
 lda savbuf+9
 sta st_lang
 lda savbuf+10
 sta st_sid
 lda savbuf+11
 sta st_sid+1
 lda savbuf+12
 sta st_total
 ldx #35
@l: lda savbuf+13,x
 sta cat,x
 dex
 bpl @l
 sec
 rts
