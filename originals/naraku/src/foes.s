; 共演者と飛び物
.segment "PLAY"
ES_WALK = 0
ES_ATK = 1
ES_STUN = 2
ES_FLUNG = 3
ES_FLY = 4             ; とんぼを切って退場
SF_BAD = 1
SF_CUT = 2
SF_GRAV = 4
SF_PICK = 8
SF_HOM = 16
SF_ANIM = 32
SF_WALK = 64           ; 床を走る

; A=種, t4=x, t5=y, t6=向き(0右 1左) → 出す
foe_spawn:
  ldx #NE-1
: ldy e_t,x
  beq :+
  dex
  bpl :-
  rts
: sta e_t,x
  tay
  lda t4
  sta e_x,x
  lda t5
  sta e_y,x
  lda t6
  sta e_dir,x
  lda et_hp,y
  sta e_hp,x
  lda #0
  sta e_st,x
  sta e_vx,x
  sta e_vy,x
  sta e_vys,x
  sta e_g,x
  sta e_p,x
  sta e_cd,x
  sta e_fr,x
  sta e_xs,x
  sta e_ys,x
  jsr rand
  and #31
  sta e_tm,x
  lda et_ai,y
  cmp #3               ; とびうお：下から跳ねる
  bne :+
  lda #<-6
  sta e_vy,x
  lda #0
  sta e_tm,x
: rts

foes:
  ldx #NE-1
@l:
  lda e_t,x
  bne :+
  jmp @n
: stx vmx
  lda e_cd,x
  beq :+
  dec e_cd,x
: lda e_st,x
  cmp #ES_FLUNG
  bcc :+
  jsr foe_fly
  jmp @n
: cmp #ES_STUN
  bne :+
  jsr foe_grav
  dec e_tm,x
  bne @n
  lda #0
  sta e_st,x
  jmp @n
: lda stop
  bne @n
  ldy e_t,x
  lda et_ai,y
  asl
  tay
  lda aitab,y
  sta ptr
  lda aitab+1,y
  sta ptr+1
  jsr jptr
@n:
  ldx vmx
  dex
  bpl @l2
  rts
@l2: stx vmx
  jmp @l
aitab: .word ai_walk, ai_nin, ai_roll, ai_fish, ai_crab, ai_float, ai_shoot, ai_fall, ai_hop, ai_rise, ai_flyby

; 役者との横の差：A=|dx|, C=1 なら役者は右
hdx:
  lda hx
  sec
  sbc e_x,x
  bcs :+
  eor #$ff
  adc #1
  clc
: rts
hdy:
  lda hy
  sec
  sbc e_y,x
  bcs :+
  eor #$ff
  adc #1
: rts
face:
  jsr hdx
  lda #0
  bcs :+
  lda #1
: sta e_dir,x
  rts
; 速さ A (4.4) で向いている方へ．せりの壁と端で止まる → C=1 止まった
foe_step:
  ldy e_dir,x
  beq :+
  eor #$ff
  clc
  adc #1
: jsr sl4
  lda e_xs,x
  clc
  adc t0
  sta t2
  lda e_x,x
  adc t1
  sta t3
  cmp #8
  bcc @stop
  cmp #248
  bcs @stop
  stx vmx
  jsr ground
  ldx vmx
  lda gl
  beq @go
  lda e_y,x
  sec
  sbc gy
  bcc @go
  cmp #9
  bcs @stop
@go:
  lda t2
  sta e_xs,x
  lda t3
  sta e_x,x
  clc
  rts
@stop:
  sec
  rts
; 重さと足場
foe_grav:
  lda e_g,x
  bne @on
  lda e_vys,x
  clc
  adc #$40
  sta e_vys,x
  bcc :+
  inc e_vy,x
: lda e_ys,x
  clc
  adc e_vys,x
  sta e_ys,x
  lda e_y,x
  adc e_vy,x
  sta e_y,x
  lda e_vy,x
  bmi @r
  lda e_x,x
  stx vmx
  jsr ground
  ldx vmx
  lda gl
  beq @sea
  lda e_y,x
  cmp gy
  bcc @r
  lda gy
  sta e_y,x
  lda gl
  sta e_g,x
  lda #0
  sta e_vy,x
  sta e_vys,x
@r: rts
@sea:
  lda e_y,x
  cmp #GND+20
  bcc @r
  lda #0
  sta e_t,x
  rts
@on:
  lda e_x,x
  stx vmx
  jsr ground
  ldx vmx
  lda gl
  beq @drop
  lda gy
  sec
  sbc e_y,x
  bcc @set
  cmp #9
  bcs @drop
@set:
  lda gy
  sta e_y,x
  lda gl
  sta e_g,x
  rts
@drop:
  lda #0
  sta e_g,x
  sta e_vy,x
  sta e_vys,x
  rts
walkanim:
  lda frame
  lsr
  lsr
  lsr
  and #1
  sta e_fr,x
  rts

ai_walk:
  jsr foe_grav
  lda e_t,x
  beq @r
  lda e_st,x
  bne @atk
  lda e_tm,x
  beq :+
  dec e_tm,x
: jsr face
  jsr walkanim
  jsr hdx
  cmp #28
  bcs @go
  jsr hdy
  cmp #26
  bcs @go
  lda e_tm,x
  bne @r
  lda #ES_ATK
  sta e_st,x
  lda #0
  sta e_tm,x
  rts
@go:
  ldy e_t,x
  lda et_sp,y
  jsr foe_step
  bcc @r
  lda e_g,x            ; 壁：ときどき跳びあがる
  beq @r
  jsr rand
  and #31
  bne @r
  lda #<-5
  sta e_vy,x
  lda #0
  sta e_g,x
  sta e_vys,x
@r: rts
@atk:
  inc e_tm,x
  lda e_tm,x
  cmp #20              ; ふりかぶり：ゆれて知らせる
  bcs @hit
  and #4
  beq :+
  lda #1
: sta e_fr,x
  rts
@hit:
  lda #2
  sta e_fr,x
  lda e_tm,x
  cmp #21
  bne @end
  lda #14
  jsr foe_step
  jsr hdx
  cmp #28
  bcs @r
  jsr hdy
  cmp #26
  bcs @r
  jmp foe_strike
@end:
  cmp #38
  bcc @r
  lda #ES_WALK
  sta e_st,x
  lda #50
  sta e_tm,x
  rts
; 打ちこみ：役者がしゃがんで受ければ弾かれる
foe_strike:
  lda pad
  and #BT_DOWN
  beq @hit
  lda hst
  bne @hit
  lda hgnd
  beq @hit
  SFX SE_CLANG
  lda #ES_STUN
  sta e_st,x
  lda #50
  sta e_tm,x
  lda ki
  cmp kimax
  bcs :+
  inc ki
: ldy hx
  ldx hy
  txa
  sec
  sbc #20
  tax
  jsr sparkle
  ldx vmx
  rts
@hit:
  jsr hero_hurt
  ldx vmx
  rts

ai_nin:                ; 見えない忍び：雪の床に足跡だけが残る
  lda e_p,x
  bne @seen
  jsr foe_grav
  lda e_t,x
  bne :+
  rts
: jsr face
  lda #13
  jsr foe_step
  bcc :+
  lda e_g,x            ; せりの壁は跳びこえる
  beq :+
  lda #<-6
  sta e_vy,x
  lda #0
  sta e_g,x
  sta e_vys,x
:
  lda frame
  and #15
  bne :+
  lda e_g,x
  cmp #1
  bne :+
  lda e_x,x
  lsr
  lsr
  lsr
  tax
  lda flo,x
  cmp #TF_SNOW
  bne :+
  lda #TF_FOOT
  jsr setflo
  SFX SE_STEP
: ldx vmx
  jsr hdx
  cmp #20
  bcs @r
  lda #1
  sta e_p,x
  lda #0
  sta e_tm,x
  sta e_fr,x
  SFX SE_SWING
@r: rts
@seen:
  jsr foe_grav
  inc e_tm,x
  lda e_tm,x
  cmp #26
  bcs :+
  rts
: cmp #40
  bcs @away
  lda #1
  sta e_fr,x
  lda #40
  jsr foe_step
  jsr hdx
  cmp #16
  bcs @r
  jsr hdy
  cmp #26
  bcs @r
  jmp hero_hurt
@away:
  cmp #90
  bcc @r
  lda #0
  sta e_p,x
  lda e_dir,x
  eor #1
  sta e_dir,x
  rts

ai_roll:
  jsr foe_grav
  lda frame
  lsr
  lsr
  and #1
  sta e_fr,x
  ldy e_t,x
  lda et_sp,y
  jsr foe_step
  bcc touch
  lda e_x,x
  cmp #14
  bcc @out
  cmp #242
  bcs @out
  lda e_dir,x
  eor #1
  sta e_dir,x
  rts
@out:
  lda #0
  sta e_t,x
  rts
touch:                 ; さわると痛い
  jsr hdx
  cmp #14
  bcs :+
  jsr hdy
  cmp #24
  bcs :+
  jsr hero_hurt
  ldx vmx
: rts

ai_fish:
  lda e_vys,x
  clc
  adc #$20
  sta e_vys,x
  bcc :+
  inc e_vy,x
: lda e_ys,x
  clc
  adc e_vys,x
  sta e_ys,x
  lda e_y,x
  adc e_vy,x
  sta e_y,x
  lda e_vy,x
  asl
  lda #0
  adc #0
  eor #1
  sta e_fr,x
  ldy e_t,x
  lda et_sp,y
  jsr foe_step2
  lda e_vy,x
  bmi touch
  lda e_y,x
  cmp #GND+22
  bcc touch
  lda #0
  sta e_t,x
  rts
foe_step2:             ; 壁を気にしない
  ldy e_dir,x
  beq :+
  eor #$ff
  clc
  adc #1
: jsr sl4
  lda e_xs,x
  clc
  adc t0
  sta e_xs,x
  lda e_x,x
  adc t1
  sta e_x,x
  cmp #250
  bcc :+
  lda #0
  sta e_t,x
: rts

ai_crab:
  jsr foe_grav
  jsr walkanim
  ldy e_t,x
  lda et_sp,y
  jsr foe_step
  bcs @turn
  lda sea
  beq @k
  lda e_g,x            ; せりの端で折り返す
  beq @k
  lda e_x,x
  ldy e_dir,x
  bne :+
  clc
  adc #6
  bne :++
: sec
  sbc #6
: jsr liftat
  ldx vmx
  bcs @k
@turn:
  lda e_dir,x
  eor #1
  sta e_dir,x
@k: jmp touch

ai_float:              ; ふらふらと寄ってくる
  jsr walkanim
  jsr face
  inc e_tm,x
  ldy e_t,x
  lda et_sp,y
  jsr foe_step2
  lda e_t,x
  beq @r
  lda e_tm,x
  lsr
  lsr
  lsr
  and #15
  tay
  lda e_y,x
  clc
  adc floaty,y
  sta e_y,x
  lda frame
  and #3
  bne :+
  lda hy
  sec
  sbc #8
  cmp e_y,x
  beq :+
  bcs @dn
  dec e_y,x
  bne :+
@dn: inc e_y,x
: jmp touch
@r: rts
floaty: .byte 0, 1, 0, 1, 1, 0, 1, 0, 0, <-1, 0, <-1, <-1, 0, <-1, 0

ai_shoot:              ; その場で射る
  jsr foe_grav
  lda e_t,x
  beq @r
  jsr face
  inc e_tm,x
  lda e_tm,x
  cmp #70
  bcc @idle
  cmp #96
  bcs @fire
  lda #1
  sta e_fr,x
  rts
@idle:
  lda #0
  sta e_fr,x
@r: rts
@fire:
  bne @aft
  lda #2
  sta e_fr,x
  lda e_x,x
  sta t4
  lda e_y,x
  sec
  sbc #16
  sta t5
  lda #ST_NEEDLE
  jsr shot
  ldx vmx
  bcc @r
  lda #36
  sta t0
  lda e_dir,x
  beq :+
  lda #<-36
  sta t0
: lda t0
  sta s_vx,y
  SFX SE_FAN
  rts
@aft:
  cmp #110
  bcc @r
  lda #0
  sta e_tm,x
  rts

ai_fall:               ; 上でゆれてから落ちる
  lda e_tm,x
  cmp #46
  bcs @dn
  inc e_tm,x
  lda frame
  lsr
  lsr
  and #1
  sta e_fr,x
  lda hx
  cmp e_x,x
  beq @r
  bcs :+
  dec e_x,x
  rts
: inc e_x,x
@r: rts
@dn:
  lda #0
  sta e_fr,x
  lda e_g,x
  bne @land
  jsr foe_grav
  lda e_g,x
  beq :+
  lda #8
  sta shake
  SFX SE_THUD
: jmp touch
@land:
  jsr foe_grav
  inc e_tm,x
  lda e_tm,x
  cmp #110
  bcc @r
  lda #<-7
  sta e_vy,x
  lda #0
  sta e_g,x
  sta e_tm,x
  sec
  lda e_y,x
  sbc #90
  sta e_y,x
  rts

ai_rise:               ; 下からぬっと出て，しばらくして引っこむ
  jsr walkanim
  inc e_tm,x
  lda e_tm,x
  cmp #40
  bcc @warn
  cmp #56
  bcc @up
  cmp #130
  bcc @stay
  inc e_y,x
  inc e_y,x
  lda e_y,x
  cmp #GND+34
  bcc @r
  lda #0
  sta e_t,x
@r: rts
@warn:
  lda #GND+20          ; 予告：頭だけのぞく
  sta e_y,x
  rts
@up:
  lda e_y,x
  sec
  sbc #3
  sta e_y,x
@stay:
  jmp touch
ai_flyby:              ; 横へ飛びながら波うつ
  jsr walkanim
  inc e_tm,x
  ldy e_t,x
  lda et_sp,y
  jsr foe_step2
  lda e_t,x
  beq @r
  lda e_tm,x
  lsr
  lsr
  and #15
  tay
  lda floaty,y
  asl
  clc
  adc e_y,x
  sta e_y,x
  jmp touch
@r: rts
ai_hop:
  lda e_g,x
  beq @air
  lda #0
  sta e_fr,x
  dec e_tm,x
  bpl :+
  jsr face
  lda #28
  sta e_tm,x
  lda #<-4
  sta e_vy,x
  lda #0
  sta e_g,x
  sta e_vys,x
: jsr foe_grav
  jmp touch
@air:
  lda #1
  sta e_fr,x
  jsr foe_grav
  ldy e_t,x
  beq @r
  lda et_sp,y
  jsr foe_step
  jmp touch
@r: rts

; はね上げられた／とんぼを切って退場
foe_fly:
  lda e_vys,x
  clc
  adc #$40
  sta e_vys,x
  bcc :+
  inc e_vy,x
: lda e_ys,x
  clc
  adc e_vys,x
  sta e_ys,x
  lda e_y,x
  adc e_vy,x
  sta e_y,x
  lda e_st,x
  cmp #ES_FLUNG
  bne :+
  lda e_vy,x           ; てっぺんで気絶して退場へ
  bmi @r
  jmp foe_ko
: lda e_vx,x
  jsr sl4
  lda e_x,x
  clc
  adc t1
  sta e_x,x
  cmp #250
  bcs @del
  lda e_y,x
  cmp #224
  bcc @r
  cmp #250
  bcs @r
@del:
  lda #0
  sta e_t,x
@r: rts
; X をとんぼで退場させる（X,Y を壊さない）
foe_ko:
  tya
  pha
  lda #ES_FLY
  sta e_st,x
  lda #<-4
  sta e_vy,x
  lda #0
  sta e_vys,x
  sta e_g,x
  sta e_tm,x
  lda #1
  sta e_p,x
  lda #24
  ldy hdir
  beq :+
  lda #<-24
: sta e_vx,x
  stx vmx
  ldy e_t,x
  lda et_sc,y
  ldx #4
  jsr score
  lda sc+5             ; （1 の位は飾り）
  ldx vmx
  lda e_x,x
  sta t4
  lda e_y,x
  sec
  sbc #20
  sta t5
  lda #ST_COIN
  jsr shot
  bcc :+
  lda #<-4
  sta s_vy,y
: lda e_x,x
  tay
  lda e_y,x
  sec
  sbc #16
  tax
  jsr sparkle
  SFX SE_KO
  lda #2
  jsr heat_add
  lda combo
  cmp #3
  bcc :+
  lda #SH_YO
  jsr shout
: ldx vmx
  pla
  tay
  rts
; 太刀や扇が当たった
foe_hit:
  lda e_cd,x
  beq :+
  rts
: lda #11
  sta e_cd,x
  ldy e_t,x
  lda et_flag,y
  lsr
  bcc :+               ; 1=赤でしか斬れない
  lda hform
  bne @clang
  beq :++
: lsr
  bcc :+               ; 2=白でしか斬れない
  lda hform
  beq @clang
: lda hhit
  bne :+
  jsr hitgain
  inc hhit
: ldy e_t,x
  lda #1
  sta e_p,x
  dec e_hp,x
  beq :+
  bpl :++
: jmp foe_ko
:
  lda #ES_STUN
  sta e_st,x
  lda #20
  sta e_tm,x
  lda #3
  sta stop
  SFX SE_HIT
  rts
@clang:
  lda e_st,x
  cmp #ES_STUN
  beq @r
  lda #ES_STUN
  sta e_st,x
  lda #16
  sta e_tm,x
  SFX SE_CLANG
@r: rts

draw_foes:
  lda frame
  and #3
  tay
  lda rot6,y
  tax
  ldy #NE
@l:
  sty t7
  stx vmx
  lda e_t,x
  beq @n
  tay
  lda et_ai,y
  cmp #1
  bne :+
  lda e_p,x            ; 忍びは見えない
  bne :+
  lda lx               ; 明かりが当たれば見える
  beq @n
  sec
  sbc e_x,x
  bcs @a
  eor #$ff
  adc #1
@a: cmp #28
  bcs @n
: lda e_st,x
  cmp #ES_STUN
  bne :+
  lda frame
  and #2
  beq @n
: jsr draw_foe
@n:
  ldx vmx
  inx
  cpx #NE
  bcc :+
  ldx #0
: ldy t7
  dey
  bne @l
  rts
rot6: .byte 0, 3, 1, 4
draw_foe:
  ldy e_t,x
  lda et_pal,y
  sta sp_a
  lda e_dir,x
  beq :+
  lda sp_a
  ora #$40
  sta sp_a
: lda et_fb,y
  clc
  adc e_fr,x
  tay
  lda e_st,x
  cmp #ES_FLUNG
  bcc :+
  lda frame
  and #8
  beq :+
  lda sp_a
  ora #$80
  sta sp_a
: lda fmask,y
  sta t3
  tya
  asl
  asl
  asl
  ora #$81
  sta sp_t
  lda e_x,x
  sta t4
  lda e_y,x
  sec
  sbc #31
  sta t5
  ; 4 枚：0 左上 1 右上 2 左下 3 右下
  ldy #0
  ldx oi
@p:
  lsr t3
  bcc @sk
  lda sp_a
  asl                  ; C=縦の裏返し, N=横
  lda pyo,y
  bcc :+
  eor #16
: clc
  adc t5
  sta $0200,x
  bit sp_a
  lda pxo,y
  bvc :+
  eor #8
: sec
  sbc #8
  bcs @rt              ; 0 → -8（借り）, 8 → 0
  adc t4
  bcc @sk              ; 左へはみ出し
  bcs @st
@rt:
  clc
  adc t4
  bcs @sk
@st:
  sta $0203,x
  tya
  asl
  clc
  adc sp_t
  sta $0201,x
  lda sp_a
  sta $0202,x
  inx
  inx
  inx
  inx
  bne :+
  ldx #252
: 
@sk:
  iny
  cpy #4
  bne @p
  stx oi
  lda #$f8             ; 置きかけて飛ばした分を隠す
  sta $0200,x
  rts
pxo: .byte 0, 8, 0, 8
pyo: .byte 0, 0, 16, 16

; ---- 飛び物 ----
; A=種, t4=x, t5=y → Y=番号, C=1
shot:
  ldy #NS-1
: ldx s_t,y
  beq :+
  dey
  bpl :-
  clc
  rts
: sta s_t,y
  tax
  lda st_life,x
  sta s_l,y
  lda t4
  sta s_x,y
  lda t5
  sta s_y,y
  lda #0
  sta s_vx,y
  sta s_vy,y
  sta s_xs,y
  sta s_ys,y
  ldx vmx
  sec
  rts
shots:
  ldy #NS-1
@l:
  lda s_t,y
  bne :+
  jmp @n
: tax
  sty t7
  lda stop
  beq :+
  lda s_t,y
  cmp #ST_SPARK
  beq :+
  jmp @n
: lda s_l,y
  sec
  sbc #1
  sta s_l,y
  bne :+
  jmp @del
: lda st_flag,x
  sta t6
  and #SF_GRAV
  beq :+
  lda s_l,y
  and #3
  bne :+
  lda s_vy,y
  clc
  adc #1
  sta s_vy,y
: lda t6
  and #SF_HOM
  beq :+
  lda s_l,y
  and #7
  bne :+
  jsr home
: ; 縦（整数）
  lda s_y,y
  clc
  adc s_vy,y
  sta s_y,y
  cmp #236
  bcc :+
  jmp @del
: lda s_vx,y
  sty t7
  jsr sl4
  ldy t7
  lda s_xs,y
  clc
  adc t0
  sta s_xs,y
  lda s_x,y
  adc t1
  sta s_x,y
  cmp #250
  bcc :+
  jmp @del
: ; 床
  lda t6
  and #SF_GRAV|SF_WALK
  beq @hero
  lda s_vy,y
  bmi @hero
  lda s_x,y
  jsr ground
  ldx s_t,y
  lda gy
  sec
  sbc #7
  cmp s_y,y
  bcs @hero
  lda gl
  beq @hero
  lda t6
  and #SF_WALK
  beq :+
  lda gy
  sbc #7
  sta s_y,y
  jmp @hero
: lda gy
  sbc #7
  sta s_y,y
  lda #0
  sta s_vy,y
  sta s_vx,y
  lda t6
  and #SF_BAD
  beq @hero
  jsr shot_pop         ; 床でくだける
  jmp @n
@hero:
  ldx s_t,y
  cpx #ST_SPARK
  bne :+
  jmp @n
: cpx #ST_FAN
  bne :+
  jsr fan_run
  jmp @n
: ; 役者にさわったか
  lda s_x,y
  sec
  sbc hx
  bcs :+
  eor #$ff
  adc #1
: cmp #12
  bcs @n
  lda hy
  sec
  sbc #18
  sec
  sbc s_y,y
  bcs :+
  eor #$ff
  adc #1
: cmp #20
  bcs @n
  lda t6
  and #SF_PICK
  beq :+
  lda #0
  sta s_t,y
  lda #1
  ldx #4
  jsr score
  inc coins            ; おひねり 12 で提灯 1 つ
  lda coins
  cmp #12
  bcc @cn
  lda #0
  sta coins
  jsr heal
@cn:
  SFX SE_COIN
  jmp @n
: cpx #ST_BASKET
  bne :+
  jsr shot_pop         ; 籠をかぶる
  sty t7
  lda #0
  sta hst
  jsr gag
  ldy t7
  jmp @n
: lda t6
  and #SF_BAD
  beq @n
  sty t7
  jsr hero_hurt
  ldy t7
  jsr shot_pop
@n:
  dey
  bmi :+
  jmp @l
: rts
@del:
  lda #0
  sta s_t,y
  jmp @n
home:
  lda hx
  cmp s_x,y
  lda s_vx,y
  bcs :+
  cmp #<-20
  beq :++
  sec
  sbc #4
  jmp :++
: cmp #20
  beq :+
  clc
  adc #4
: sta s_vx,y
  rts
shot_pop:
  lda s_x,y
  sta t4
  lda s_y,y
  sta t5
  lda #ST_SPARK
  sta s_t,y
  lda st_life+ST_SPARK
  sta s_l,y
  lda #0
  sta s_vx,y
  sta s_vy,y
  rts
shot_cut:              ; 斬り払う
  jsr shot_pop
  SFX SE_HIT
  tya
  pha
  lda hhit
  bne :+
  inc hhit
  jsr hitgain
: lda #1
  ldx #4
  jsr score
  pla
  tay
  rts
fan_run:               ; 扇：行って戻る
  lda s_l,y
  cmp #34
  bcs :+
  lda hx
  cmp s_x,y
  lda #52
  bcs @v
  lda #<-52
@v: sta s_vx,y
  lda s_l,y
  and #3
  bne :+
  lda hy
  sec
  sbc #20
  cmp s_y,y
  lda #1
  bcs @w
  lda #<-1
@w: sta s_vy,y
: ldx #NE-1
@e:
  lda e_t,x
  beq @n
  lda e_st,x
  cmp #ES_STUN
  bcs @n
  lda e_x,x
  sec
  sbc s_x,y
  bcs :+
  eor #$ff
  adc #1
: cmp #14
  bcs @n
  lda e_y,x
  sec
  sbc #13
  sec
  sbc s_y,y
  bcs :+
  eor #$ff
  adc #1
: cmp #20
  bcs @n
  stx vmx
  tya
  pha
  lda #0
  sta hhit
  jsr foe_hit
  pla
  tay
  ldx vmx
@n:
  dex
  bpl @e
  lda bs_on
  beq @r
  lda s_x,y
  sta t4
  lda s_y,y
  sta t5
  sty t7
  jsr boss_near2
  ldy t7
  bcc @r
  lda s_l,y
  cmp #34
  bcc @r
  lda #33
  sta s_l,y
  lda #2
  jsr boss_hit
  ldy t7
@r: rts

draw_shots:
  ldy #NS-1
@l:
  ldx s_t,y
  beq @n
  sty t7
  lda s_x,y
  sta sp_x
  lda s_y,y
  sta sp_y
  lda st_pal,x
  sta sp_a
  lda st_tile,x
  sta sp_t
  lda st_flag,x
  and #SF_ANIM
  beq :+
  lda frame
  and #4
  beq :+
  lda sp_t
  clc
  adc #4
  sta sp_t
: cpx #ST_COIN
  bne :+
  lda sp_x
  sec
  sbc #4
  sta sp_x
  lda sp_y
  sec
  sbc #4
  sta sp_y
  jsr spr
  jmp :++
: jsr spr16
: ldy t7
@n:
  dey
  bpl @l
  rts

; ---- ひらひら ----
parts:
  ldx #NP-1
@l:
  lda p_l,x
  beq @n
  dec p_l,x
  lda frame
  and #15
  sta t0
  lda p_vy,x           ; 1/16 画素
  clc
  adc p_vx,x           ; （ばらつき）
  lda p_vy,x
  and #15
  cmp t0
  lda p_vy,x
  lsr
  lsr
  lsr
  lsr
  adc p_y,x
  sta p_y,x
  cmp #GND+2
  bcs @del
  lda p_vx,x
  bmi @lf
  cmp t0
  beq @d
  bcc @d
  inc p_x,x
  bne @d
@lf:
  eor #$ff
  cmp t0
  bcc @d
  dec p_x,x
@d:
  lda p_l,x            ; ゆらゆら
  and #31
  cmp #16
  bne @n
  lda p_vx,x
  eor #$ff
  sta p_vx,x
@n:
  dex
  bpl @l
  rts
@del:
  lda #0
  sta p_l,x
  beq @n
draw_parts:
  ldx #NP-1
@l:
  lda p_l,x
  beq @n
  stx t7
  ldy p_k,x
  lda p_l,x
  and #16
  beq :+
  iny
: lda pk_tile,y
  sta sp_t
  lda pk_pal,y
  sta sp_a
  lda p_x,x
  sta sp_x
  lda p_y,x
  sta sp_y
  jsr spr
  ldx t7
@n:
  dex
  bpl @l
  rts
