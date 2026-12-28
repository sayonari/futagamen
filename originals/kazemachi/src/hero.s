; 主人公イト：走る・跳ぶ・凧で飛ぶ・射る・受け止める
.segment "CODE"
FLOOR = 176
hero_init:
  lda #128
  sta hx
  lda #FLOOR
  sta hy
  lda #0
  sta hvx
  sta hvy
  sta hvy+1
  sta hdir
  sta hkite
  sta hinv
  sta hhurt
  sta hshot
  sta hcd
  sta bolts
  sta jbuf
  sta hsq
  lda #1
  sta hgnd
  rts

hero_update:
  lda hinv
  beq :+
  dec hinv
: lda hcd
  beq :+
  dec hcd
: lda hshot
  beq :+
  dec hshot
: lda hsq
  beq :+
  dec hsq
: lda jbuf
  beq :+
  dec jbuf
: lda coyote
  beq :+
  dec coyote
: lda #0
  sta hkite
  lda hhurt
  beq :+
  dec hhurt
  lda #0
  sta t0              ; 操作なし
  beq @phys
: lda pad
  sta t0
  lda padn
  bpl :+
  lda #7
  sta jbuf
: ; 凧をかざす
  lda t0
  and #BT_DOWN
  beq @noshield
  inc hkite
  lda t0
  and #$ff-BT_LEFT-BT_RIGHT-BT_B
  sta t0
@noshield:
@phys:
  ; 横
  lda t0
  and #BT_LEFT
  beq :+
  lda #1
  sta hdir
  lda hvx
  sec
  sbc #3
  bpl @setv
  cmp #<-26
  bcs @setv
  lda #<-26
  bne @setv
: lda t0
  and #BT_RIGHT
  beq @fric
  lda #0
  sta hdir
  lda hvx
  clc
  adc #3
  bmi @setv
  cmp #26
  bcc @setv
  lda #26
  bne @setv
@fric:
  lda hvx
  beq @setv
  bmi :+
  sec
  sbc #2
  bpl @setv
  lda #0
  beq @setv
: clc
  adc #2
  bmi @setv
  lda #0
@setv:
  sta hvx
  tay
  asl
  asl
  asl
  asl
  clc
  adc hxs
  sta hxs
  lda sar4,y
  adc hx
  sta t1
  lda hkite           ; 滑空中は風に流される
  tya
  bmi @chkl
  lda t1
  cmp #246
  bcs @stopx
  bcc @okx
@chkl:
  lda t1
  cmp #10
  bcs @okx
@stopx:
  lda #0
  sta hvx
  beq @vert
@okx:
  lda t1
  cmp #10
  bcc @stopx
  cmp #247
  bcs @stopx
  sta hx
@vert:
  ; 跳ぶ
  lda jbuf
  beq @nojump
  lda hgnd
  ora coyote
  beq @nojump
  lda #0
  sta jbuf
  sta coyote
  sta hgnd
  lda #$20
  sta hvy
  lda #<-5
  sta hvy+1
  lda #SFX_JUMP
  jsr sfx
  jsr dust
@nojump:
  lda hgnd
  beq @air
  ; 足場から落ちたか
  jsr onplat
  bcc @fell
  jmp @ground
@fell:
  lda #0
  sta hgnd
  sta hvy
  sta hvy+1
  lda #6
  sta coyote
@air:
  lda #$44            ; 重さ
  sta t2
  lda hvy+1
  bpl @fall
  lda t0
  bmi :+
  lda #$90            ; はなすと低く
  sta t2
: jmp @grav
@fall:
  lda t0
  bpl @grav
  lda hhurt
  bne @grav
  lda hkite
  bne @grav
  lda #2              ; 凧で滑空
  sta hkite
  lda hvy+1
  bne :+
  lda hvy
  cmp #$90
  bcc @grav
: lda #$90
  sta hvy
  lda #0
  sta hvy+1
  sta t2
@grav:
  lda hvy
  clc
  adc t2
  sta hvy
  bcc :+
  inc hvy+1
: lda hvy+1
  bmi :+
  cmp #6
  bcc :+
  lda #6
  sta hvy+1
: lda hy
  sta t3
  lda hys
  clc
  adc hvy
  sta hys
  lda hy
  adc hvy+1
  sta hy
  cmp #60
  bcs :+
  lda #60
  sta hy
  lda #0
  sta hvy
  sta hvy+1
: lda hvy+1
  bmi @ground
  jsr landchk
  bcc @ground
  lda #1
  sta hgnd
  lda #5
  sta hsq
  lda #0
  sta hvy
  sta hvy+1
  sta hys
  sta hkite
  jsr dust
  lda #SFX_LAND
  jsr sfx
@ground:
  lda hkite
  cmp #2
  bne @shoot
  lda frame           ; 風で流れる
  and #1
  beq @shoot
  lda io_wind
  cmp #$80
  ror
  cmp #$80
  ror
  cmp #$80
  ror
  clc
  adc hx
  cmp #12
  bcc @shoot
  cmp #245
  bcs @shoot
  sta hx
@shoot:
  lda t0
  and #BT_B
  beq @done
  lda hcd
  bne @done
  ldx #NA-1
: lda a_t,x
  beq @fire
  dex
  bpl :-
@done:
  rts
@fire:
  lda #11
  sta hcd
  sta hshot
  lda #0
  sta haim
  lda t0
  and #BT_UP
  bne @up
  lda t0
  and #BT_LEFT|BT_RIGHT
  beq @up
  inc haim
@up:
  lda #1
  ldy bolts
  beq :+
  dec bolts
  lda #3
: sta a_t,x
  pha
  lda hx
  sta a_x,x
  lda hy
  sec
  sbc #34
  sta a_y,x
  lda #0
  sta a_vx,x
  lda #<-7
  sta a_vy,x
  lda haim
  beq @snd
  inc a_t,x
  lda hy
  sec
  sbc #24
  sta a_y,x
  lda #<-5
  sta a_vy,x
  lda #5
  ldy hdir
  beq :+
  lda #<-5
: sta a_vx,x
@snd:
  pla
  cmp #3
  beq :+
  lda #SFX_SHOT
  jmp sfx
: lda #SFX_BOLT
  jmp sfx

; 足の下に足場があるか → C=1
onplat:
  lda hy
  cmp #FLOOR
  bcs @y
  ldy #0
@l:
  lda plats,y
  beq @n
  cmp hx
  beq :+
  bcs @nx
: lda plats+1,y
  cmp hx
  bcc @nx
  lda plats+2,y
  cmp hy
  beq @y
@nx:
  iny
  iny
  iny
  bne @l
@n:
  clc
  rts
@y:
  sec
  rts
; t3=前の高さ から hy へ落ちて何かに乗ったか
landchk:
  lda hy
  cmp #FLOOR
  bcc :+
  lda #FLOOR
  sta hy
  sec
  rts
: lda pad
  and #BT_DOWN
  bne @n
  ldy #0
@l:
  lda plats,y
  beq @n
  cmp hx
  beq :+
  bcs @nx
: lda plats+1,y
  cmp hx
  bcc @nx
  lda plats+2,y
  cmp t3
  bcc @nx             ; もともと下にいた
  cmp hy
  beq :+
  bcs @nx
: sta hy
  sec
  rts
@nx:
  iny
  iny
  iny
  bne @l
@n:
  clc
  rts
.segment "BSS"
plats: .res 13
.segment "CODE"

dust:
  lda hx
  sta cx1
  lda hy
  sec
  sbc #4
  sta cy1
  lda #4
  ldy #2
  jmp burst

invt: .byte 150,100,84
hero_hurt:            ; X を壊さない
  lda hinv
  ora hhurt
  bne @r
  lda io_hp
  beq @r
  dec io_hp
  ldy io_diff
  lda invt,y
  sta hinv
  lda #22
  sta hhurt
  lda #7
  sta stop
  sta shake
  lda #0
  sta hgnd
  lda #$80
  sta hvy
  lda #<-3
  sta hvy+1
  lda #SFX_HURT
  jsr sfx
  lda #<-18
  ldy hdir
  beq :+
  lda #18
: sta hvx
@r:
  rts

.macro PUT dx, dy, slot, attr
.endmacro
; A=絵の番号(8x16) t0=x t1=y t2=属性
put:
  stx t6
  ldx oi
  cpx #252
  bcs @r
  ora #1              ; 必ず $1000 側の絵（走査線割り込みを乱さない）
  sta $0201,x
  lda t1
  sta $0200,x
  lda t2
  sta $0202,x
  lda t0
  sta $0203,x
  txa
  adc #4
  sta oi
  lda t1              ; この高さに並ぶ数を数えておく
  lsr
  lsr
  lsr
  tax
  inc lb,x
  inc lb+1,x
  inc lb+2,x
@r:
  ldx t6
  rts
; 飾りを置く余地があるか．A=すでに並んでいてよい数，t1=y → C=1 置ける．X,Y を壊さない
room:
  sta rm
  stx t6
  lda t1
  lsr
  lsr
  lsr
  tax
  lda rm
  cmp lb,x
  bcc @n
  cmp lb+1,x
  bcc @n
  cmp lb+2,x
@n:
  ldx t6
  rts
lbclear:
  lda #0
.repeat 36,I
  sta lb+I
.endrepeat
  rts

hero_draw:
  ; 姿を選ぶ
  lda hhurt
  beq :+
  lda #14
  jmp @have
: lda hkite
  beq @nok
  cmp #1
  beq @sh
  lda #13
  jmp @have
@sh:
  lda #12
  ldy hgnd
  bne :+
  lda #13
: jmp @have
@nok:
  lda hshot
  beq @nos
  lda haim
  bne @dg
  lda #6
  ldy hgnd
  bne :+
  lda #7
: jmp @have
@dg:
  lda #10
  ldy hgnd
  beq @have
  lda hvx
  beq :+
  jsr runf
  tay
  lda rundiag,y
  jmp @have
: lda #11
  jmp @have
@nos:
  lda hgnd
  bne :+
  lda #4
  jmp @have
: lda hsq
  beq :+
  lda #5
  jmp @have
: lda hvx
  bne :+
  lda #0
  beq @have
: jsr runf
  tay
  lda runs,y
@have:
  sta hfr
  lsr
  lsr
  lsr
  clc
  adc #CHR_HERO
  sta rs2
  lda hinv
  and #2
  beq :+
  lda hhurt
  bne :+
  rts
: lda hfr
  and #7
  asl
  asl
  asl
  ora #1
  sta t3
  lda hx
  sec
  sbc #8
  sta t0
  lda hy
  sec
  sbc #33
  sta t1
  lda #0
  ldy hdir
  beq :+
  lda #$40
: sta t2
  beq :+
  lda t3
  clc
  adc #2
  sta t3
: ldy #0
@c:
  lda t3
  jsr put
  lda t0
  clc
  adc #8
  sta t0
  lda t3
  eor #0
  ldx hdir
  beq :+
  sec
  sbc #2
  jmp @p2
: clc
  adc #2
@p2:
  jsr put
  lda t0
  sec
  sbc #8
  sta t0
  lda t1
  clc
  adc #16
  sta t1
  lda t3
  clc
  adc #4
  sta t3
  iny
  cpy #2
  bne @c
@kite:
  rts
; 凧と，体のまわりの稲妻（弾より後に置く）
kite_draw:
  lda hkite
  beq @bolt
  lda hx
  sec
  sbc #16
  sta t0
  lda hy
  sec
  sbc #46
  sta t1
  lda frame
  and #8
  beq :+
  inc t1
: lda #0
  sta t2
  lda #SL_KITE*2+1
  jsr put
  lda t0
  clc
  adc #8
  sta t0
  lda #SL_KITE*2+3
  jsr put
  lda #$40
  sta t2
  lda t0
  clc
  adc #8
  sta t0
  lda #SL_KITE*2+3
  jsr put
  lda t0
  clc
  adc #8
  sta t0
  lda #SL_KITE*2+1
  jsr put
@bolt:                ; ためた稲妻が体のまわりを回る
  lda bolts
  beq @r
  sta t4
@bl:
  lda t4
  asl
  asl
  asl
  asl
  asl
  adc frame
  asl
  and #63
  tay
  lda sin64,y
  cmp #$80
  ror
  clc
  adc hx
  sec
  sbc #4
  sta t0
  lda sin64+16,y
  cmp #$80
  ror
  cmp #$80
  ror
  clc
  adc hy
  sec
  sbc #22
  sta t1
  lda #3
  sta t2
  lda #SL_ORB*2+1
  jsr put
  dec t4
  bne @bl
@r:
  rts
runf:
  lda hanim
  clc
  adc #1
  sta hanim
  lsr
  lsr
  and #3
  rts
runs: .byte 1,2,3,2
rundiag: .byte 8,9,15,9
