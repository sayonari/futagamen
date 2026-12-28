; 嵐の生き物 14 種の動きと，連鎖
.segment "ENEMY"
LANDY = 168
enemies:
  ldx #NE-1
@l:
  lda e_t,x
  bne :+
  jmp @nx
: lda e_doom,x
  beq @alive
  dec e_doom,x
  beq :+
  jmp @nx
: lda #1
  jsr ekill
  jmp @nx
@alive:
  lda io_diff         ; やさしい：4 コマに 1 度は休む（時の流れごとゆっくり）
  bne :+
  txa
  eor frame
  and #3
  bne :+
  jmp @coll
: inc e_tm,x
  lda e_fl,x
  and #FL_FOG
  beq :+
  txa
  eor frame
  and #1
  beq :+
  jmp @coll
: lda whirl
  beq @normal
  jsr whirled
  jmp @mv
@normal:
  lda e_fl,x
  and #FL_ICE
  beq :+
  lda #0
  sta e_vx,x
  lda #7
  sta e_vy,x
  bne @mv
: ldy e_t,x
  lda beh_lo-1,y
  sta ptr
  lda beh_hi-1,y
  sta ptr+1
  jsr jptr
@mv:
  ldy e_vx,x
  tya
  asl
  asl
  asl
  asl
  clc
  adc e_xs,x
  sta e_xs,x
  lda sar4,y
  adc e_x,x
  cmp #8
  bcs :+
  lda #8
  bne @bx
: cmp #249
  bcc @okx
  lda #248
@bx:
  sta e_x,x
  lda e_vx,x          ; 端ではね返る
  eor #$ff
  clc
  adc #1
  sta e_vx,x
  lda e_fl,x
  and #FL_LAND
  beq @y
  jmp @leak           ; 甲板の端から町へ
@okx:
  sta e_x,x
@y:
  ldy e_vy,x
  tya
  asl
  asl
  asl
  asl
  clc
  adc e_ys,x
  sta e_ys,x
  lda sar4,y
  adc e_y,x
  sta e_y,x
  cmp #LANDY
  bcc @coll
  cmp #224
  bcs @coll
  ldy e_t,x
  lda walk-1,y
  beq @leak
  lda #LANDY
  sta e_y,x
  lda #0
  sta e_vy,x
  sta e_ys,x
  lda e_fl,x
  and #FL_LAND
  bne @coll
  lda e_fl,x
  and #<~(FL_ICE|FL_FOG)
  ora #FL_LAND
  sta e_fl,x
  lda #0
  sta e_tm,x
  beq @coll
@leak:
  jsr leak
  jmp @nx
@coll:
  lda e_y,x
  cmp #26
  bcc @far
  cmp #224
  bcs @far
  lda e_x,x
  sec
  sbc hx
  clc
  adc #11
  cmp #23
  bcs @nx
  lda hy
  sec
  sbc e_y,x
  clc
  adc #8
  cmp #60
  bcs @nx
  cmp #36
  bcs @kite
  jsr touch
@far:
  jmp @nx
@kite:
  lda hkite           ; 凧ではね上げる
  beq @nx
  lda e_vy,x
  bmi @nx
  lda e_fl,x
  and #FL_LAND
  bne @nx
  lda #<-40
  sta e_vy,x
  lda e_y,x
  sbc #12
  sta e_y,x
  lda #SFX_TINK
  jsr sfx
  lda #3
  sta stop
@nx:
  dex
  bmi :+
  jmp @l
: rts

touch:                ; 落ちながら上に乗れば踏んでほどく
  lda hgnd
  bne @side
  lda hvy+1
  bmi @side
  lda hy
  sec
  sbc e_y,x
  clc
  adc #10             ; 足が相手の上半分にある
  cmp #22
  bcs @side
@stomp:
  lda #0
  sta hvy
  lda #<-4
  sta hvy+1
  lda #0
  jsr ekill
  lda #4
  sta stop
  rts
@side:                ; 体の当たりは見た目より小さく
  lda e_x,x
  sec
  sbc hx
  clc
  adc #8
  cmp #17
  bcs @r
  lda hy
  sec
  sbc e_y,x
  cmp #25
  bcs @r
  lda hinv
  ora hhurt
  bne @r
  lda e_fl,x
  and #FL_ICE
  bne @break          ; 凍った子は体当たりで割れる
  jmp hero_hurt
@break:
  lda #0
  jmp ekill
@r:
  rts

leak:                 ; 町の灯がひとつ消える
  lda #0
  sta e_t,x
  inc io_leak
  lda e_x,x
  sta cx1
  lda #174
  sta cy1
  stx sub
  lda #6
  ldy #4
  jsr burst
  ldx sub
  lda io_town
  beq :+
  dec io_town
: lda #6
  sta shake
  lda #SFX_LEAK
  jmp sfx

; 矢が当たった（X=相手, t5=矢の種, sub=矢の番号）
ehit:
  lda e_x,x
  sta cx1
  lda e_y,x
  sta cy1
  lda t5
  cmp #3
  bcc :+
  lda #0
  sta e_hp,x
  lda e_fl,x
  ora #FL_CHG         ; 稲妻の矢は火つけ役
  sta e_fl,x
  bne @kill
: dec e_hp,x
  beq @kill
  bmi @kill
  lda #SFX_TINK
  jsr sfx
  lda #2
  sta stop
  lda #<-8            ; 少し押し返す
  sta e_vy,x
  lda sub
  pha
  stx sub
  lda #1
  ldy #2
  jsr burst
  ldx sub
  pla
  sta sub
  rts
@kill:
  lda sub
  pha
  lda #0
  jsr ekill
  pla
  sta sub
  rts

; ほどけて消える．A=0 矢，1 稲妻．X を壊さない
ekill:
  sta kcause
  lda e_t,x
  sta kkind
  lda e_fl,x
  sta kfl
  lda #0
  sta e_t,x
  sta e_doom,x
  lda e_x,x
  sta cx1
  lda e_y,x
  sta cy1
  stx kx
  inc io_kills
  ; 連鎖
  lda chtm
  bne :+
  lda #0
  sta io_chain
: lda #80
  sta chtm
  inc io_chain
  lda io_chain
  sta io_cpk
  cmp io_best
  bcc :+
  sta io_best
: lda cx1
  cmp #24
  bcs :+
  lda #24
: cmp #224
  bcc :+
  lda #224
: sta chx
  lda cy1             ; 数は花と重ならない高さに
  cmp #66
  bcs :+
  adc #18
  bne :++
: sbc #34
:
  sta chy
  lda #56
  sta chshow
  ; 得点＝連鎖の数
  lda io_chain
  clc
  adc io_score
  sta io_score
  bcc :+
  inc io_score+1
: lda #1
  jsr addenergy
  ; 音：連鎖ごとに高く
  ldy io_chain
  dey
  cpy #16
  bcc :+
  ldy #15
: tya
  clc
  adc #SFX_CH0
  jsr sfx
  ; 手ごたえ
  lda io_chain
  cmp #3
  bcc @small
  lda kcause
  beq :+
  lda #2
  bne @st
: lda #3
@st:
  sta stop
  lda io_chain
  cmp #4
  bcc @fx
  lda #4
  sta shake
  lda cx1             ; 4 つ目からは大きな花
  sta bigx
  lda cy1
  sta bigy
  lda #14
  sta big
  lda flcd
  bne @fx
  lda #90             ; 光りすぎないように間をあける
  sta flcd
  lda #2
  sta flash
  bne @fx
@small:
  lda #2
  sta stop
@fx:
  jsr flower
  ldy kkind
  lda ethread-1,y
  ldy #4
  jsr burst
  ; 連鎖のごほうび：6 で体力，8 と 16 で町の灯がもどる（やさしいでは 4 と 8，6 と 12）
  ldy io_diff
  lda io_chain
  cmp hch1,y
  beq @hpup
  cmp hch2,y
  bne :+
@hpup:
  lda io_hp
  cmp io_hpmax
  bcs @noheal
  inc io_hp
  lda #SFX_HEAL
  jsr sfx
  jmp @noheal
:
  cmp tch1,y
  beq @heal
  cmp tch2,y
  bne @noheal
@heal:
  lda io_town
  cmp #8
  bcs @noheal
  inc io_town
  lda #SFX_HEAL
  jsr sfx
@noheal:
  lda kkind
  cmp #9              ; あられネズミは針をまく
  bne :+
  lda kcause
  bne :+
  jsr needles
: lda kfl
  and #FL_ICE
  beq :+
  lda #SFX_FREEZE
  jsr sfx
  jmp @zap            ; 氷は割れて回りをまきこむ
: lda kcause
  bne @zap
  lda kfl
  and #FL_CHG
  bne @zap0
  jmp @done
@zap0:
  lda cx1
  sta strkx
  lda cy1
  sta strky
  lda #12
  sta strk
  lda #SFX_THUNDER
  jsr sfx
  inc io_cev
@zap:
  ldy #NE-1
@z:
  lda e_t,y
  beq @zn
  lda e_doom,y
  bne @zn
  lda e_y,y
  cmp #224
  bcs @zn
  sec
  sbc cy1
  jsr abs
  cmp #46
  bcs @zn
  sta t3
  lda e_x,y
  sec
  sbc cx1
  php
  bcs :+
  eor #$ff
  adc #1
: plp
  cmp #52
  bcs @zn
  adc t3
  lsr
  lsr
  lsr
  adc #4
  sta e_doom,y
  ; 間に稲妻の腕
  lda cx1
  pha
  lda cy1
  pha
  tya
  pha
  lda e_x,y
  clc
  adc cx1
  ror
  sta cx1
  lda e_y,y
  clc
  adc cy1
  ror
  sta cy1
  ldy #SL_BOLT*2
  lda t3              ; 縦の差が小さければ横向きの腕
  cmp #22
  bcs :+
  ldy #SL_HB*2
: lda frame
  and #1
  beq :+
  lda #$40
: jsr boltp
  pla
  tay
  pla
  sta cy1
  pla
  sta cx1
@zn:
  dey
  bpl @z
  lda bs_on           ; 大きな嵐にも稲妻が届く
  beq @done
  lda bs_x
  sec
  sbc cx1
  jsr abs
  cmp #84
  bcs @done
  lda cy1
  cmp #140
  bcs @done
  lda #3
  sta bs_hit
@done:
  ldx kx
  rts
abs:
  bcs :+
  eor #$ff
  adc #1
: rts
hch1: .byte 4,6,6
hch2: .byte 8,255,255
tch1: .byte 6,8,8
tch2: .byte 12,16,16
needles:
  lda #14
  sta t0
  lda #<-10
  sta t1
  lda #4
  jsr drop
  lda #<-14
  sta t0
  lda #4
  jsr drop
  lda #0
  sta t0
  lda #20
  sta t1
  lda #4
  jmp drop
.segment "BSS"
kcause: .res 1
kkind: .res 1
kfl: .res 1
kx: .res 1
.segment "ENEMY"

; つむじの札：渦の中心へ吸いよせる
whirled:
  lda e_x,x
  sec
  sbc whx
  sta t0
  ror
  eor #$80
  sta t2
  lda e_y,x
  cmp #224
  bcs @in
  sec
  sbc #88
  sta t1
  ; 中心へ寄る力＋まわる力
  lda t1
  jsr sar3n
  sta t3
  lda t0
  jsr sar3n
  sta t4
  lda t3
  asl
  clc
  adc t4
  sta e_vx,x
  lda t4
  eor #$ff
  clc
  adc #1
  asl
  clc
  adc t3
  sta e_vy,x
  rts
@in:
  lda #20
  sta e_vy,x
  rts
sar3n:                ; -(A/4) を ±15 に
  cmp #$80
  ror
  cmp #$80
  ror
  eor #$ff
  clc
  adc #1
  bmi :+
  cmp #14
  bcc @r
  lda #14
@r:
  rts
: cmp #<-14
  bcs @r
  lda #<-14
  rts

; ---- 動き ----
walk: .byte 0,0,0,1,0,1,0,1,0,0,0,1,0,0
ethread: .byte 5,6,5,6,5,5,6,5,6,5,5,6,5,6
beh_lo: .byte <b_sheep,<b_fish,<b_bird,<b_beetle,<b_jelly,<b_fox,<b_pinw,<b_frog,<b_hog,<b_moth,<b_bat,<b_snail,<b_wisp,<b_swift
beh_hi: .byte >b_sheep,>b_fish,>b_bird,>b_beetle,>b_jelly,>b_fox,>b_pinw,>b_frog,>b_hog,>b_moth,>b_bat,>b_snail,>b_wisp,>b_swift
sway:                 ; e_tm から横ゆれ．A=ふれ幅の割り算の段
  sta t0
  lda e_tm,x
  lsr
  and #63
  tay
  lda sin64,y
  ldy t0
: cmp #$80
  ror
  dey
  bne :-
  sta e_vx,x
  rts
b_sheep:              ; ふわふわ下りる
  lda #1
  jsr sway
  lda e_tm,x
  and #32
  beq :+
  lda #8
  bne @s
: lda #4
@s:
  sta e_vy,x
  rts
b_fish:               ; 稲妻の形に折れながら泳ぐ
  lda e_tm,x
  and #31
  cmp #1
  bne :+
  lda e_tm,x
  and #32
  beq @rt
  lda #<-20
  bne @s
@rt:
  lda #20
@s:
  sta e_vx,x
: lda e_tm,x
  and #31
  cmp #7
  bcs :+
  lda #26
  sta e_vy,x
  rts
: lda #2
  sta e_vy,x
  rts
b_bird:               ; 弧をえがいて飛びかかる
  lda e_st,x
  bne @1
  lda #14
  sta e_vy,x
  lda #2
  jsr sway
  lda e_y,x
  cmp #224
  bcs @r
  cmp #58
  bcc @r
  inc e_st,x
  lda #0
  sta e_tm,x
@r:
  rts
@1:
  lda e_tm,x
  cmp #26
  bcs @2
  lda #0
  sta e_vy,x
  sta e_vx,x
  lda e_tm,x
  cmp #25
  bne @r
  lda #30
  sta e_vy,x
  lda #18
  ldy e_x,x
  cpy hx
  bcc :+
  lda #<-18
: sta e_vx,x
  rts
@2:
  lda e_tm,x
  lsr
  bcs @r
  lda e_vy,x
  sec
  sbc #1
  cmp #<-26
  beq :+
  sta e_vy,x
: lda e_y,x
  cmp #54
  bcs @r
  cmp #30
  bcc :+
  lda e_vy,x
  bpl @r
: lda #0
  sta e_tm,x
  inc e_st,x
  lda e_st,x
  cmp #4
  bne @r
  lda #1
  sta e_st,x
  rts
b_beetle:             ; 重く落ちて，甲板を歩く
  lda e_fl,x
  and #FL_LAND
  bne chase
  lda #15
  sta e_vy,x
  lda #0
  sta e_vx,x
  rts
chase:
  lda e_tm,x
  and #15
  bne @r
  lda #7
  ldy e_tm,x
  bmi @away
  ldy e_x,x
  cpy hx
  bcc :+
  lda #<-7
: sta e_vx,x
@r:
  rts
@away:                ; しばらくすると端へ向かう
  lda #10
  ldy e_x,x
  bmi :+
  lda #<-10
: sta e_vx,x
  lda #$90
  sta e_tm,x
  rts
b_jelly:              ; 脈を打って浮き，しずくを落とす
  lda #3
  jsr sway
  lda e_tm,x
  and #63
  cmp #18
  bcs :+
  lda #<-4
  sta e_vy,x
  bne @d
: lda #11
  sta e_vy,x
@d:
  lda e_tm,x
  and #127
  cmp #70
  bne @r
  jsr epos
  lda #0
  sta t0
  lda #24
  sta t1
  lda #1
  jmp drop
@r:
  rts
epos:
  lda e_x,x
  sta cx1
  lda e_y,x
  sta cy1
  cmp #160
  bcc :+
  pla
  pla
: rts
b_fox:                ; 霧にとけて，甲板を走る
  lda e_fl,x
  and #FL_LAND
  bne @run
  lda #1
  jsr sway
  lda #11
  sta e_vy,x
  rts
@run:
  lda e_tm,x
  cmp #30
  bcc @wait
  cmp #31
  bne :+
  lda #24
  ldy e_x,x
  cpy hx
  bcc @go
  lda #<-24
@go:
  sta e_vx,x
: rts
@wait:
  lda #0
  sta e_vx,x
  rts
b_pinw:               ; 止まって，ねらって，突っこむ
  lda e_st,x
  bne @1
  lda #16
  sta e_vy,x
  lda e_y,x
  cmp #224
  bcs @r
  cmp #56
  bcc @r
  inc e_st,x
  lda #0
  sta e_tm,x
  sta e_vy,x
@r:
  rts
@1:
  lda e_tm,x
  cmp #44
  bcc @hov
  bne :+
  jsr epos2
  jsr aim
  lda t0
  sta e_vx,x
  lda t1
  asl
  cmp #26
  bcc @k
  lda #26
@k:
  sta e_vy,x
: rts
@hov:
  lda #2
  jsr sway
  lda #0
  sta e_vy,x
  rts
epos2:
  lda e_x,x
  sta cx1
  lda e_y,x
  sta cy1
  rts
b_frog:               ; 甲板ではねる
  lda e_fl,x
  and #FL_LAND
  bne @g
  lda e_st,x
  bne @air
  lda #18
  sta e_vy,x
  lda #0
  sta e_vx,x
  rts
@air:
  lda e_vy,x
  bmi :+
  cmp #40
  bcs @r
: clc
  adc #2
  sta e_vy,x
@r:
  rts
@g:
  lda #0
  sta e_vx,x
  lda e_tm,x
  cmp #26
  bcc @r
  lda e_fl,x
  and #<~FL_LAND
  sta e_fl,x
  inc e_st,x
  lda #LANDY-3
  sta e_y,x
  lda #<-46
  sta e_vy,x
  lda e_st,x
  cmp #5
  bcs @out
  lda #14
  ldy e_x,x
  cpy hx
  bcc :+
  lda #<-14
: sta e_vx,x
  rts
@out:
  lda #20
  ldy e_x,x
  bmi :+
  lda #<-20
: sta e_vx,x
  lda e_fl,x
  ora #FL_LAND        ; はねながら端へ → 町へ
  sta e_fl,x
  rts
b_hog:                ; ころがり落ちる
  lda e_tm,x
  cmp #1
  bne :+
  txa
  and #1
  beq @l
  lda #14
  bne @s
@l:
  lda #<-14
@s:
  sta e_vx,x
: lda e_tm,x
  and #31
  sbc #6
  cmp #20
  bcc :+
  lda #20
: cmp #$80
  bcc :+
  lda #0
: sta e_vy,x
  rts
b_moth:               ; 大きくひらひら
  lda #1
  jsr sway
  asl e_vx,x
  lda #6
  sta e_vy,x
  lda e_tm,x
  and #127
  cmp #90
  bne :+
  jsr epos
  jsr aim
  lda #3
  jmp drop
: rts
b_bat:                ; 天井にいて，つららを落とす
  lda e_st,x
  bne @dive
  lda #12
  sta e_vy,x
  lda e_y,x
  cmp #224
  bcs @r
  cmp #42
  bcc @r
  lda #0
  sta e_vy,x
  lda #1
  jsr sway
  lda e_tm,x
  cmp #250
  bcc :+
  inc e_st,x
: and #63
  cmp #40
  bne @r
  jsr epos
  lda #0
  sta t0
  lda #8
  sta t1
  lda #2
  jmp drop
@r:
  rts
@dive:
  lda #26
  sta e_vy,x
  lda #0
  sta e_vx,x
  rts
b_snail:              ; ゆっくり．近くの風を吸いこむ
  lda e_fl,x
  and #FL_LAND
  bne @w
  lda #6
  sta e_vy,x
  lda #2
  jsr sway
@pull:
  lda e_tm,x
  and #3
  bne @r
  lda hhurt
  bne @r
  lda hx
  cmp e_x,x
  bcs :+
  cmp #240
  bcs @r
  inc hx
  rts
: cmp #16
  bcc @r
  dec hx
@r:
  rts
@w:
  lda #4
  ldy e_x,x
  bmi :+
  lda #<-4
: sta e_vx,x
  jmp @pull
b_wisp:               ; 主人公を追う
  lda e_tm,x
  and #3
  bne @r
  ldy e_x,x
  cpy hx
  bcc @p
  lda e_vx,x
  cmp #<-15
  beq @v
  sec
  sbc #1
  sta e_vx,x
  jmp @v
@p:
  lda e_vx,x
  cmp #15
  beq @v
  clc
  adc #1
  sta e_vx,x
@v:
  lda e_tm,x
  and #64
  beq :+
  lda #14
  bne @s
: lda #5
@s:
  sta e_vy,x
@r:
  rts
b_swift:              ; ためて，町へまっすぐ
  lda e_st,x
  bne @d
  lda #14
  sta e_vy,x
  lda #2
  jsr sway
  lda e_y,x
  cmp #224
  bcs @r
  cmp #46
  bcc @r
  inc e_st,x
  lda #0
  sta e_tm,x
@r:
  rts
@d:
  lda e_tm,x
  cmp #34
  bcs :+
  lda #0
  sta e_vx,x
  sta e_vy,x
  rts
: lda #38
  sta e_vy,x
  lda #12
  ldy whx             ; 向きは群れごと
  bmi :+
  lda #<-12
: sta e_vx,x
  rts

; ---- 描く ----
enemy_draw:
  lda rot             ; 描く順を毎コマ回して，消える子を散らす
  clc
  adc #5
  cmp #NE
  bcc :+
  sbc #NE
: sta rot
  tax
  lda #NE
  sta t7
@l:
  lda e_t,x
  bne :+
  jmp @nx
: tay
  ; きりキツネは見えかくれ
  cpy #6
  bne :+
  lda e_doom,x
  bne :+
  lda e_tm,x
  and #64
  beq :+
  lda e_tm,x
  and #7
  cmp #2
  bcc :+
  jmp @nx
: lda e_x,x
  sec
  sbc #8
  sta t0
  lda e_y,x
  sec
  sbc #9
  sta t1
  ; コマ
  lda e_fl,x
  and #FL_ICE
  bne @f0
  lda e_tm,x
  lsr
  lsr
  lsr
  and #1
  asl
  asl
@f0:
  sta t3
  lda etile-1,y
  clc
  adc t3
  sta t3
  lda epal-1,y
  sta t2
  lda e_doom,x
  bne @glow
  lda e_fl,x
  and #FL_CHG
  beq @noc
  lda frame
  and #8
  bne @noc
@glow:
  lda #3
  sta t2
@noc:
  lda eside-1,y       ; 横向きの子は進む向きへ
  beq @sym
  lda e_vx,x
  beq @sym
  asl
  lda eside-1,y
  bcs :+
  eor #3
: cmp #1
  beq @sym
  lda #$40
  ora t2
  sta t2
  lda t3
  clc
  adc #2
  jsr put
  lda t0
  clc
  adc #8
  sta t0
  lda t3
  jsr put
  jmp @ex
@sym:
  lda t3
  jsr put
  lda t0
  clc
  adc #8
  sta t0
  lda t3
  clc
  adc #2
  jsr put
@ex:
  lda e_fl,x          ; 帯電の火花
  and #FL_CHG
  beq @fog
  txa
  asl
  asl
  adc frame
  and #31
  cmp #6
  bcs @fog
  and #1
  sta t3
  lda e_x,x
  sec
  sbc #4
  sta t0
  lda e_y,x
  sec
  sbc #19
  sta t1
  lda #3
  sta t2
  lda #7
  jsr room
  bcc @fog
  lda #SL_SPK*2+1
  jsr put
@fog:
@nx:
  dex
  bpl :+
  ldx #NE-1
: dec t7
  beq :+
  jmp @l
: rts
eside: .byte 1,1,0,0,0,2,0,0,0,0,0,2,0,2      ; 1=左向きの絵 2=右向きの絵
epal: .byte 1,2,1,2,1,1,2,1,2,1,1,2,1,2
etile:
.repeat 14,I
  .byte (64+I*4)*2+1
.endrepeat
eall_hp: .byte 1,1,1,3,1,1,1,2,1,2,1,4,1,1
