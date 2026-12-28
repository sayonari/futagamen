; 矢・落ちてくる物・糸くず・連鎖の数字
.segment "CODE"
arrows:
  ldx #NA-1
@l:
  lda a_t,x
  bne :+
  jmp @nx
: lda a_x,x
  clc
  adc a_vx,x
  sta a_x,x
  cmp #4
  bcc @off
  cmp #252
  bcs @off
  lda a_y,x
  clc
  adc a_vy,x
  sta a_y,x
  cmp #20
  bcs :+
@off:
  lda #0
  sta a_t,x
  jmp @nx
: ; 生き物に当たるか
  ldy #NE-1
@e:
  lda e_t,y
  beq @ny
  lda e_x,y
  sec
  sbc a_x,x
  clc
  adc #11
  cmp #23
  bcs @ny
  lda e_y,y
  sec
  sbc a_y,x
  clc
  adc #12
  cmp #25
  bcs @ny
  lda e_doom,y
  bne @ny
  stx sub
  lda a_t,x
  sta t5
  tya
  tax
  jsr ehit
  ldx sub
  lda t5
  cmp #3
  bcs @nx             ; 稲妻の矢は突きぬける
  lda #0
  sta a_t,x
  beq @nx
@ny:
  dey
  bpl @e
  lda bs_on
  beq @nx
  stx sub
  lda a_t,x
  pha
  lda cur8
  pha
  BANK8 #BK_BOSS
  ldx sub
  jsr boss_arrow
  pla
  sta t4
  BANK8 t4
  ldx sub
  pla
@nx:
  dex
  bmi :+
  jmp @l
: rts

arrow_draw:
  ldx #NA-1
@l:
  lda a_t,x
  beq @nx
  tay
  lda a_x,x
  sec
  sbc #4
  sta t0
  lda a_y,x
  sec
  sbc #9
  sta t1
  lda arrat,y
  sta t2
  lda a_vx,x
  bpl :+
  lda t2
  ora #$40
  sta t2
: lda arrsl,y
  jsr put
  cpy #3
  bcc @nx
  lda frame           ; 稲妻の矢は光の粒を残す
  and #3
  bne @nx
  lda a_x,x
  sta cx1
  lda a_y,x
  sta cy1
  stx sub
  lda #1
  ldy #1
  jsr burst
  ldx sub
@nx:
  dex
  bpl @l
  rts
arrsl: .byte 0, SL_ARR*2+1, SL_ARRD*2+1, SL_THU*2+1, SL_THUD*2+1
arrat: .byte 0, 2, 2, 3, 3

; 落ちてくる物：cx1,cy1 から A=種 t0=vx t1=vy
drop:
  stx t7
  ldx #NB-1
: ldy b_t,x
  beq @f
  dex
  bpl :-
  ldx t7
  rts
@f:
  sta b_t,x
  lda cx1
  sta b_px,x
  lda cy1
  sta b_py,x
  lda t0
  sta b_vx,x
  lda t1
  sta b_vy,x
  ldx t7
  rts
; 主人公をねらう速さを t0,t1 に（cx1,cy1 から）
aim:
  lda hx
  sec
  sbc cx1
  sta t0
  ror
  eor #$80
  sta t2              ; 符号（借りあり→bit7=1）
  bpl :+
  lda t0
  eor #$ff
  clc
  adc #1
  sta t0
: lda hy
  sec
  sbc #14
  sec
  sbc cy1
  bcs :+
  lda #8
: sta t1
@sh:
  lda t0
  cmp #24
  bcs @h
  lda t1
  cmp #24
  bcc @ok
@h:
  lsr t0
  lsr t1
  jmp @sh
@ok:
  lda t2
  bpl :+
  lda t0
  eor #$ff
  clc
  adc #1
  sta t0
: rts

bullets:
  lda io_diff         ; やさしい：落ちる物も 3/4 の速さ
  bne :+
  lda frame
  and #3
  bne :+
  rts
: ldx #NB-1
@l:
  lda b_t,x
  bne :+
  jmp @nx
: cmp #2
  bne :+
  lda frame
  and #1
  beq :+
  lda b_vy,x          ; つららは重くなる
  cmp #60
  bcs :+
  adc #2
  sta b_vy,x
: ldy b_vx,x
  tya
  asl
  asl
  asl
  asl
  clc
  adc b_xs,x
  sta b_xs,x
  lda sar4,y
  adc b_px,x
  sta b_px,x
  cmp #4
  bcs :+
  jmp @off
: cmp #252
  bcc :+
  jmp @off
: ldy b_vy,x
  tya
  asl
  asl
  asl
  asl
  clc
  adc b_ys,x
  sta b_ys,x
  lda sar4,y
  adc b_py,x
  sta b_py,x
  cmp #174
  bcc @air
  lda b_px,x
  sta cx1
  lda #172
  sta cy1
  stx sub
  lda #2
  ldy #1
  jsr burst
  ldx sub
@off:
  lda #0
  sta b_t,x
  jmp @nx
@air:
  ; 凧で受け止める
  lda hkite
  beq @body
  lda b_px,x
  sec
  sbc hx
  clc
  adc #18
  cmp #37
  bcs @body
  lda hy
  sec
  sbc b_py,x
  sec
  sbc #24
  cmp #26
  bcs @body
  lda #0
  sta b_t,x
  jsr catch
  jmp @nx
@body:
  lda b_px,x
  sec
  sbc hx
  clc
  adc #7
  cmp #15
  bcs @nx
  lda hy
  sec
  sbc b_py,x
  cmp #23
  bcs @nx
  lda hinv
  bne @nx
  lda #0
  sta b_t,x
  jsr hero_hurt
@nx:
  dex
  bmi :+
  jmp @l
: rts
catch:                ; X を壊さない
  stx sub
  lda bolts
  cmp #3
  bcs :+
  inc bolts
: lda #2
  jsr addenergy
  lda hx
  sta cx1
  lda hy
  sec
  sbc #40
  sta cy1
  lda #3
  ldy #6
  jsr burst
  lda #4
  sta stop
  lda #SFX_CATCH
  jsr sfx
  ldx sub
  rts
addenergy:
  clc
  adc io_en
  cmp io_enmax
  bcc :+
  lda io_enmax
: sta io_en
  rts

bullet_draw:
  ldx #NB-1
@l:
  lda b_t,x
  beq @nx
  tay
  lda b_px,x
  sec
  sbc #4
  sta t0
  lda b_py,x
  sec
  sbc #9
  sta t1
  lda bulat,y
  sta t2
  lda bulsl,y
  jsr put
@nx:
  dex
  bpl @l
  rts
bulsl: .byte 0, SL_RAIN*2+1, SL_ICE*2+1, SL_ORB*2+1, SL_NEED*2+1
bulat: .byte 0, 1, 1, 3, 2

; 糸くず：cx1,cy1 を中心に Y 個，A=種（1光 2しずく 3金 4土ぼこり 5白い糸 6だいだいの糸）
burst:
  sta t4
  sty t5
  ldx #NP-1
@l:
  lda p_t,x
  bne @nx
  lda t4
  sta p_t,x
  jsr rand
  and #31
  sec
  sbc #16
  sta p_vx,x
  jsr rand
  and #31
  sec
  sbc #26
  sta p_vy,x
  lda cx1
  sta p_x,x
  lda cy1
  sta p_y,x
  lda rnd
  and #7
  adc #14
  sta p_l,x
  dec t5
  beq @r
@nx:
  dex
  bpl @l
@r:
  rts
; 大きな花：cx1,cy1（種 8）
flower:
  ldx #NP-1
: lda p_t,x
  beq @f
  dex
  bpl :-
  ldx #0
@f:
  lda #8
  sta p_t,x
  lda #0
  sta p_vx,x
  sta p_vy,x
  lda cx1
  sta p_x,x
  lda cy1
  sta p_y,x
  lda #11
  sta p_l,x
  rts

parts:                ; 動かして描く
  ldx #NP-1
@l:
  lda p_t,x
  beq @nx
  dec p_l,x
  bne :+
  lda #0
  sta p_t,x
  beq @nx
: cmp #8
  bcs @big
  ldy p_vx,x
  lda sar4,y
  clc
  adc p_x,x
  sta p_x,x
  sec
  sbc #4
  sta t0
  ldy p_vy,x
  lda sar4,y
  clc
  adc p_y,x
  sta p_y,x
  sec
  sbc #9
  cmp #226
  bcs @nx
  sta t1
  iny
  iny
  tya
  sta p_vy,x
  ldy p_t,x
  lda patt,y
  sta t2
  lda #7
  jsr room
  bcc @nx
  lda p_l,x
  lsr
  lsr
  and #1
  clc
  adc #SL_STI
  asl
  ora #1
  jsr put
@nx:
  dex
  bpl @l
  rts
@big:
  bne @bolt
  ldy p_l,x           ; ほどける花 3 段
  lda flsl,y
  sta t3
  lda p_x,x
  sec
  sbc #8
  sta t0
  lda p_y,x
  sec
  sbc #9
  sta t1
  lda #3
  sta t2
  lda #6
  jsr room
  bcc @nx
  lda t3
  jsr put
  lda #$43
  sta t2
  lda t0
  clc
  adc #8
  sta t0
  lda t3
  jsr put
  jmp @nx
@bolt:                ; 種 9：稲妻の腕
  lda p_x,x
  sec
  sbc #4
  sta t0
  lda p_y,x
  sec
  sbc #9
  sta t1
  lda p_vx,x
  ora #3
  sta t2
  lda #6
  jsr room
  bcc @nx2
  lda p_vy,x
  cmp #SL_HB*2
  beq @hb
  lda p_l,x
  and #2
  ora p_vy,x
  ora #1
  jsr put
@nx2:
  jmp @nx
@hb:
  lda t0
  sec
  sbc #4
  sta t0
  lda p_vx,x
  asl
  lda #SL_HB*2+1
  bcc :+
  lda #SL_HB*2+3
: sta t3
  jsr put
  lda t0
  clc
  adc #8
  sta t0
  lda t3
  eor #2
  jsr put
  jmp @nx
flsl: .byte SL_FL3*2+1,SL_FL3*2+1,SL_FL3*2+1,SL_FL3*2+1,SL_FL2*2+1,SL_FL2*2+1,SL_FL2*2+1,SL_FL2*2+1,SL_FL1*2+1,SL_FL1*2+1,SL_FL1*2+1,SL_FL1*2+1
patt: .byte 0,3,1,3,2,1,2,0
; 稲妻の腕を置く：cx1,cy1，A=左右反転($40)，Y=絵(縦/横)
boltp:
  sta t4
  sty t5
  ldx #NP-1
: lda p_t,x
  beq @f
  lda p_t,x
  cmp #8
  bcc @f              ; 糸くずは上書きしてよい
  dex
  bpl :-
  rts
@f:
  lda #9
  sta p_t,x
  lda t4
  sta p_vx,x
  lda t5
  sta p_vy,x
  lda cx1
  sta p_x,x
  lda cy1
  sta p_y,x
  lda #10
  sta p_l,x
  rts

strike_draw:          ; 落雷：雲から相手まで縦につなぐ
  lda flcd
  beq :+
  dec flcd
: lda strk
  beq @big
  dec strk
  and #2
  beq @big
  lda #22
  sta t1
@s:
  lda t1
  lsr
  lsr
  lsr
  lsr
  adc frame
  and #2
  sec
  sbc #5
  clc
  adc strkx
  sta t0
  lda frame
  asl
  asl
  asl
  asl
  asl
  and #$40
  ora #3
  sta t2
  lda #7
  jsr room
  bcc :+
  lda t1
  lsr
  lsr
  lsr
  and #2
  ora #SL_BOLT*2+1
  jsr put
: lda t1
  clc
  adc #16
  sta t1
  cmp strky
  bcc @s
@big:
  lda big
  bne :+
  rts
: dec big
  ldy #SL_BIG*2+1
  cmp #7
  bcs :+
  ldy #SL_BIG*2+5
: sty t3
  lda bigx
  sec
  sbc #16
  bcs :+
  lda #0
: sta t4
  lda bigy
  sec
  sbc #17
  sta t1
  lda #3
  sta t2
  lda #5              ; 混んでいる高さには置かない（上半分と下半分はいっしょに決める）
  jsr room
  bcc @no
  lda t1
  adc #15             ; C=1 なので 16 下
  sta t1
  lda #5
  jsr room
  bcc @no
  lda t1
  sbc #16
  sta t1
  ldy #0
@r:
  lda t4
  sta t0
  ldx #0
@c:
  txa                 ; 絵 0 2 2 0
  beq :+
  cmp #3
  beq :+
  lda #2
  bne :++
: lda #0
: clc
  adc t3
  pha
  lda t2
  and #$bf
  cpx #2
  bcc :+
  ora #$40
: sta t2
  pla
  jsr put
  lda t0
  clc
  adc #8
  bcs @cx
  sta t0
  inx
  cpx #4
  bne @c
@cx:
  lda t1
  clc
  adc #16
  sta t1
  lda #$83
  sta t2
  iny
  cpy #2
  bne @r
@no:
  rts

chain_draw:           ; 連鎖の数：花飾り＋数字
  lda chshow
  bne :+
  rts
: dec chshow
  lda io_cpk
  cmp #2
  bcs :+
  rts
: lda chy
  sta t1
  lda chshow
  cmp #48
  bcc :+
  sbc #48
  asl
  adc t1
  sta t1
: lda #4              ; 混んでいたら，すいている高さへうつす
  jsr room
  bcs @ok
  ldy #3
@try:
  lda chtry,y
  clc
  adc chy
  cmp #28
  bcc @tn
  cmp #150
  bcs @tn
  sta t1
  lda #4
  jsr room
  bcs @mv
@tn:
  dey
  bpl @try
  rts
@mv:
  lda t1
  sta chy
@ok:
  lda frame
  and #4
  lsr
  lsr
  ora #2
  sta t2
  lda chx
  sec
  sbc #12
  sta t0
  lda io_cpk
  cmp #10
  bcc @one
  ldy #0
: sbc #10
  iny
  cmp #10
  bcs :-
  pha
  tya
  clc
  adc #SL_DIG
  asl
  ora #1
  jsr put
  pla
  jmp @o2
@one:
  pha
  pla
@o2:
  clc
  adc #SL_DIG
  asl
  ora #1
  pha
  lda t0
  clc
  adc #8
  sta t0
  pla
  jsr put
  lda t0
  clc
  adc #9
  sta t0
  lda io_lang
  beq :+
  lda #SL_EXC*2+1
  jmp put
: lda #SL_REN*2+1
  jsr put
  lda t0
  clc
  adc #8
  sta t0
  lda #SL_REN*2+3
  jmp put
chtry: .byte 40,<-40,20,<-20
sar4:
.repeat 256,I
  .if I < 128
  .byte I >> 4
  .else
  .byte $f0 | (I >> 4)
  .endif
.endrepeat
