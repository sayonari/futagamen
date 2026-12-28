; 役者「すず丸」
.segment "PLAY"
hero_reset:
  lda #0
  sta hst
  sta ht
  sta hvx
  sta hvy
  sta hvy+1
  sta hinv
  sta hdir
  sta hform
  sta hcoy
  sta hjb
  sta combo
  sta call_t
  lda #1
  sta hgnd
  lda #GND
  sta hy
  rts

hero:
  lda hinv
  beq :+
  dec hinv
: lda combot
  beq :+
  dec combot
  bne :+
  lda #0
  sta combo
: lda hst
  asl
  tax
  lda hstab,x
  sta ptr
  lda hstab+1,x
  sta ptr+1
  jsr jptr
  lda hfly
  beq :+
  jmp hero_fly
: jmp hero_phys
jptr: jmp (ptr)
hstab: .word hs_norm, hs_slash, hs_miew, hs_mieh, hs_miep, hs_hurt, hs_down, hs_gag, hs_chg, hs_throw, hs_auto

hs_norm:
  jsr hwalk
  ; 跳ぶ
  lda padn
  bpl :+
  lda #7
  sta hjb
: lda hjb
  beq @nj
  dec hjb
  lda hfly
  bne @nj
  lda hgnd
  bne :+
  lda hcoy
  beq @nj
: lda #0
  sta hgnd
  sta hcoy
  sta hjb
  lda #<-6
  sta hvy+1
  lda #$98
  sta hvy
  SFX SE_JUMP
@nj:
  lda padn
  and #BT_B
  beq @nb
  lda pad
  and #BT_UP
  beq :+
  lda ki
  cmp kimax
  bcc :+
  jmp mie_go
: jsr foes_n           ; 気合が足りない：相手がいなければ，ひとりで固まる
  tya
  bne :+
  lda bs_on
  beq @poor
: lda pad
  and #BT_DOWN
  beq :+
  lda hfly
  bne :+
  lda #H_CHG
  sta hst
  lda #0
  sta ht
  SFX SE_CHG
  rts
: lda #0
  sta ht
  sta hhit
  lda hform
  beq :+
  lda #H_THROW
  sta hst
  rts
: lda #H_SLASH
  sta hst
  SFX SE_SWING
  rts
@poor:                 ; 気合が足りない：ひとりで固まる
  lda #H_MIEP
  sta hst
  lda #100
  sta ht
  lda #SH_SHIN
  jmp shout
@nb:
  ; 姿
  lda hgnd
  bne :++
  ldx #FR_JUMP
  lda hvy+1
  bmi :+
  ldx #FR_FALL
: stx hfr
  rts
: lda hvx
  beq @idle
  inc hanim
  lda hanim
  lsr
  lsr
  lsr
  and #3
  tax
  lda walkf,x
  sta hfr
  lda hanim
  and #15
  bne :+
  SFX SE_STEP
: rts
@idle:
  lda pad
  and #BT_DOWN
  beq :+
  lda #FR_DUCK
  sta hfr
  rts
: lda frame
  lsr
  lsr
  lsr
  lsr
  lsr
  and #1
  clc
  adc #FR_IDLE0
  sta hfr
  rts
walkf: .byte FR_WALK0, FR_IDLE0, FR_WALK1, FR_IDLE0

hwalk:                 ; 左右 → hvx (4.4)
  lda pad
  and #BT_DOWN
  beq :+
  lda hgnd
  bne @stop
: lda pad
  and #3
  beq @stop
  cmp #BT_RIGHT
  bne @lf
  lda #0
  sta hdir
  lda hvx
  bmi :+
  cmp #22
  bcs @r
: clc
  adc #4
  sta hvx
  rts
@lf:
  lda #1
  sta hdir
  lda hvx
  bpl :+
  cmp #<-22
  bcc @r
: sec
  sbc #4
  sta hvx
@r: rts
@stop:
  lda hvx
  beq @r
  bmi :+
  sec
  sbc #4
  bcs :++
  lda #0
  beq :++
: clc
  adc #4
  bcc :+
  lda #0
: sta hvx
  rts

hs_slash:
  jsr hstopg
  inc ht
  lda ht
  cmp #4
  bcs :+
  lda #FR_SLASH0
  sta hfr
  rts
: cmp #9
  bcs :+
  lda #FR_SLASH1
  sta hfr
  jmp hattack
: cmp #17
  bcs :+
  lda #FR_SLASH2
  sta hfr
  lda ht
  cmp #12
  bcc :++
  lda padn             ; つづけ斬り
  and #BT_B
  beq :++
  lda #0
  sta ht
  sta hhit
  SFX SE_SWING
  rts
: lda #H_NORM
  sta hst
: rts
hstopg:                ; 地面では止まる
  lda hgnd
  beq :+
  jmp hwalk_stop
: jmp hwalk
hwalk_stop:
  lda hvx
  beq @r
  bmi :+
  sec
  sbc #3
  bcs :++
  lda #0
  beq :++
: clc
  adc #3
  bcc :+
  lda #0
: sta hvx
@r: rts

hs_throw:
  jsr hwalk
  inc ht
  lda #FR_THROW
  sta hfr
  lda ht
  cmp #5
  bne :+
  lda hx
  sta t4
  lda hy
  sec
  sbc #20
  sta t5
  lda #ST_FAN
  jsr shot
  bcc :+
  lda #48
  ldx hdir
  beq @s
  lda #<-48
@s: sta s_vx,y
  SFX SE_FAN
: lda ht
  cmp #14
  bcc :+
  lda #H_NORM
  sta hst
: rts

; ---- 見得 ----
mie_go:
  lda #0
  sta ki
  sta ht
  sta ts_new
  lda #H_MIEW
  sta hst
  lda #0
  sta hvx
  SFX SE_ROLL
  rts
hs_miew:               ; 首を振ってにらむ．裏方はここでツケを待つ
  lda #1
  sta stop
  lda #2
  sta dark
  lda #FR_MIE0
  sta hfr
  inc ht
  lda ht
  and #7
  bne :+
  SFX SE_ROLL
: lda ht
  cmp #34
  bcc @r
  lda #H_MIEH
  sta hst
  lda #0
  sta ht
@r: rts
hs_mieh:               ; この 32 コマの間のツケが「バッタリ」
  lda #1
  sta stop
  inc ht
  lda ts_new
  bne @hit
  lda io_auto
  beq :+
  lda ht
  cmp #8
  bcs @plain
  rts
: lda ht
  cmp #34
  bcs @plain
  rts
@hit:
  inc io_hits
  lda #30
  jsr heat_add
  lda #2
  sta mj
  lda #5
  ldx #3
  jsr score
  lda #SH_MATTE
  jsr shout
  jmp @pose
@plain:
  lda #14
  jsr heat_add
  lda #1
  sta mj
  lda #1
  ldx #3
  jsr score
  lda #SH_YO
  jsr shout
@pose:
  SFX SE_BATTARI
  lda #H_MIEP
  sta hst
  lda #0
  sta ht
  sta dark
  lda #3
  sta flash
  lda #14
  sta shake
  lda #90
  sta audt
  jsr petals
  jsr petals
  ; 舞台じゅうの敵がひっくり返る
  ldx #NE-1
@e:
  lda e_t,x
  beq @n
  lda e_st,x
  cmp #ES_FLY
  beq @n
  jsr foe_ko
@n:
  dex
  bpl @e
  ldy #NS-1
@s:
  ldx s_t,y
  beq @sn
  lda st_flag,x
  and #SF_BAD
  beq @sn
  lda #0
  sta s_t,y
@sn:
  dey
  bpl @s
  lda bs_on
  beq @r
  lda mj
  asl
  adc mj
  asl
  jsr boss_hit
@r: rts
hs_miep:
  lda #FR_MIE1
  sta hfr
  lda #0
  sta hvx
  inc ht
  lda ht
  cmp #50
  bcc :+
  cmp #100
  bcc @end
  cmp #150
  bcc :+
@end:
  lda #H_NORM
  sta hst
  lda #40
  sta hinv
: rts
petals:
  ldx #5
: stx t7
  jsr rand
  and #63
  clc
  adc hx
  sbc #32
  tay
  sty t0
  lda hy
  sec
  sbc #50
  pha
  lda sn_kind
  pha
  lda #1
  sta sn_kind
  pla
  sta t1
  pla
  jsr flake
  lda t1
  sta sn_kind
  ldx t7
  dex
  bpl :-
  rts

hs_hurt:
  lda #FR_HURT
  sta hfr
  inc ht
  lda ht
  cmp #22
  bcc :+
  lda hp
  beq :++
  lda #H_NORM
  sta hst
: rts
: lda #H_DOWN
  sta hst
  lda #0
  sta ht
  rts
hs_down:
  lda #0
  sta hvx
  lda #FR_DOWN
  sta hfr
  inc ht
  bne :+
  dec ht
: rts
gag:                   ; すってんころり（痛くはない．笑いになる）
  lda hst
  cmp #H_MIEW
  bcs :+
  lda #H_GAG
  sta hst
  lda #0
  sta ht
  lda #SH_LAUGH
  jsr shout
  lda #5
  jsr heat_add
  SFX SE_GAG
: rts
hs_gag:
  inc ht
  lda hgnd
  bne :+
  lda ht
  lsr
  lsr
  lsr
  and #1
  clc
  adc #FR_SPIN0
  sta hfr
  rts
: jsr hwalk_stop
  lda #FR_DOWN
  sta hfr
  lda ht
  cmp #44
  bcc :+
  lda #H_NORM
  sta hst
  lda #40
  sta hinv
: rts
hs_chg:                ; 早替わり
  jsr hwalk_stop
  lda ht
  bne :+
  lda hform
  eor #1
  sta hform
  jsr formpal
  lda #1
  sta flash
  lda #24
  sta hinv
  jsr petals
: inc ht
  lda #FR_SPIN0
  sta hfr
  lda ht
  and #4
  beq :+
  inc hfr
: lda ht
  cmp #16
  bcc :+
  lda #H_NORM
  sta hst
: rts
formpal:
  ldx #$16
  ldy #$20
  lda hform
  beq :+
  ldx #$1c
  ldy #$20
: stx palsrc+18
  sty palsrc+19
  inc palch
  rts
hs_auto:               ; 花道から歩いて出る．ht=行き先
  lda #20
  sta hvx
  lda #0
  sta hdir
  inc hanim
  lda hanim
  lsr
  lsr
  lsr
  and #3
  tax
  lda walkf,x
  sta hfr
  lda hanim
  and #15
  bne :+
  SFX SE_STEP
: lda hx
  cmp ht
  bcc :+
  lda #H_NORM
  sta hst
: rts

; ---- 動きと足場 ----
hero_phys:
  jsr hmovex
  lda hgnd
  beq :+
  jmp @on
:
  ; 空中
  lda hcoy
  beq :+
  dec hcoy
: lda hvy+1
  bpl @f
  lda hpop
  bne @f
  lda pad              ; 早く放すと低く
  bmi @f
  lda hvy+1
  cmp #<-2
  bcs @f
  lda #<-2
  sta hvy+1
@f:
  ldx #$48
  lda hform            ; 白：A で傘のようにふわり
  beq :+
  lda pad
  bpl :+
  lda hvy+1
  bmi :+
  ldx #$0c
: txa
  clc
  adc hvy
  sta hvy
  bcc :+
  inc hvy+1
: lda hvy+1
  bmi @mv
  cmp #5
  bcc @mv
  lda #5
  sta hvy+1
@mv:
  lda hys
  clc
  adc hvy
  sta hys
  lda hy
  adc hvy+1
  sta hy
  cmp #40
  bcs :+
  lda #40
  sta hy
: lda hvy+1
  bmi @r
  lda hx
  jsr ground
  lda hy
  cmp gy
  bcc @r
  lda gl
  beq @r               ; 足場なし（海）
  lda gy
  sta hy
  lda gl
  sta hgnd
  lda #0
  sta hvy
  sta hvy+1
  sta hys
  sta hpop
  SFX SE_LAND
@r: jmp splash
@on:
  lda hx
  jsr ground
  lda gl
  beq @drop
  lda gy
  sec
  sbc hy
  beq @same
  bcc @up
  cmp #9               ; 下がった
  bcs @drop
@up:
@same:
  lda gy
  sta hy
  lda gl
  sta hgnd
  rts
@drop:
  lda #0
  sta hgnd
  sta hvy
  sta hvy+1
  lda #6
  sta hcoy
  rts
splash:
  lda sea
  beq @r
  lda hy
  cmp #GND+16
  bcc @r
  lda #<-7             ; ざぶん：飛び上がって戻る
  sta hvy+1
  sta hpop
  lda #0
  sta hvy
  lda #GND+6
  sta hy
  lda hx               ; いちばん近い舟の方へはね返る
  ldy #<-20
  ldx #2
: sec
  sbc LIFTX,x
  bcs :+
  lda hx
  dex
  bpl :-
  ldx #0
: lda LIFTX,x
  clc
  adc #60              ; この舟と次の舟の間の真ん中より右なら，次の舟へ
  cmp hx
  bcs :+
  ldy #20
: cpx #0
  bne :+
  lda hx
  cmp #32
  bcs :+
  ldy #20
: sty hvx
  SFX SE_SPLASH
  lda #SH_LAUGH
  jsr shout
  lda io_diff          ; やさしい：海に落ちても提灯は減らない
  bne :+
  jsr hero_hurt2
  lda #150             ; 続けて痛い目にあわないよう，長めに守る
  sta hinv
:
  ldy hx
  ldx #170
  jmp sparkle
@r: rts

; A=横 → gy=足場の高さ, gl=0 なし 1 床 2..4 せり
ground:
  jsr liftat
  bcc @fl
  lda #GND
  sec
  sbc lf_h,x
  sta gy
  inx
  inx
  stx gl
  rts
@fl:
  lda #GND
  sta gy
  lda #1
  ldx sea
  beq :+
  ldx rev_on           ; 盆が回る間だけは，海の上にも立てる
  bne :+
  lda #0
: sta gl
  rts

hmovex:
  lda hvx
  beq @r
  jsr sl4              ; t0=小数, t1=整数（符号つき）
  lda hxs
  clc
  adc t0
  sta t2
  lda hx
  adc t1
  sta t3
  cmp #12
  bcc @stop
  cmp #244
  bcs @stop
  ; せりの側面
  jsr ground
  lda gl
  beq @go
  lda hy
  sec
  sbc gy
  bcc @go
  cmp #9
  bcs @stop
@go:
  lda t2
  sta hxs
  lda t3
  sta hx
@r: rts
@stop:
  lda #0
  sta hvx
  rts
sl4:                   ; A (4.4 符号つき) → t1.t0
  sta t1
  lda #0
  sta t0
  ldy #4
: lda t1
  cmp #$80
  ror t1
  ror t0
  dey
  bne :-
  rts

; ---- 宙乗り ----
hero_fly:
  lda #0
  sta hgnd
  jsr hmovex2
  ; 綱：裏方の巻き上げが高さの中心．上下キーで±28
  lda io_auto
  bne @au
  lda o_wire
  cmp #$ff
  beq @au
  cmp #101
  bcs @au
  clc
  adc #60
  sec
  sbc ropeY
  beq @k
  bcs :++
  cmp #<-2
  bcs :+
  lda #<-2
: jmp @ad
: cmp #2
  bcc @ad
  lda #2
@ad:
  clc
  adc ropeY
  sta ropeY
  jmp @k
@au:                   ; ねずみは役者の行きたい方へ巻く
  lda pad
  and #BT_UP
  beq :+
  lda ropeY
  cmp #60
  bcc :+
  dec ropeY
: lda pad
  and #BT_DOWN
  beq @k
  lda ropeY
  cmp #160
  bcs @k
  inc ropeY
@k:
  ldx #0
  lda pad
  and #BT_UP
  beq :+
  ldx #<-28
: lda pad
  and #BT_DOWN
  beq :+
  ldx #28
: txa
  clc
  adc ropeY
  sec
  sbc hy
  beq @r
  bcs :++
  cmp #<-3
  bcs :+
  lda #<-3
: jmp :++
: cmp #3
  bcc :+
  lda #3
: clc
  adc hy
  sta hy
@r:
  lda hst
  bne :+
  lda frame
  lsr
  lsr
  lsr
  lsr
  and #1
  clc
  adc #FR_FLY0
  sta hfr
: rts
hmovex2:
  lda hvx
  beq @r
  jsr sl4
  lda hxs
  clc
  adc t0
  sta hxs
  lda hx
  adc t1
  cmp #20
  bcc @r
  cmp #236
  bcs @r
  sta hx
@r: rts

; ---- 当たり ----
; 役者の太刀：共演者・飛び物・ボスに当てる
hattack:
  lda hx
  ldx hdir
  bne :+
  clc
  adc #22
  bne :++
: sec
  sbc #22
: sta t4               ; 太刀の中心．半幅 20，縦は足元-46〜+4
  lda hy
  sec
  sbc #20
  sta t5
  ldx #NE-1
@e:
  lda e_t,x
  beq @n
  lda e_st,x
  cmp #ES_FLY
  bcs @n
  lda e_x,x
  sec
  sbc t4
  bcs :+
  eor #$ff
  adc #1
: cmp #27
  bcs @n
  lda e_y,x
  sbc #11
  sec
  sbc t5
  bcs :+
  eor #$ff
  adc #1
: cmp #36
  bcs @n
  jsr foe_hit
@n:
  dex
  bpl @e
  ldy #NS-1
@s:
  ldx s_t,y
  beq @sn
  lda st_flag,x
  and #SF_CUT
  beq @sn
  lda s_x,y
  sec
  sbc t4
  bcs :+
  eor #$ff
  adc #1
: cmp #26
  bcs @sn
  lda s_y,y
  sec
  sbc t5
  bcs :+
  eor #$ff
  adc #1
: cmp #32
  bcs @sn
  jsr shot_cut
@sn:
  dey
  bpl @s
  lda bs_on
  beq @r
  lda hhit
  bne @r
  jsr boss_near
  bcc @r
  lda #1
  sta hhit
  lda #2
  jmp boss_hit
@r: rts

; 当てた：気合とつづけ技
hitgain:
  lda #0
  sta hit_t
  lda ki
  cmp kimax
  bcs :+
  inc ki
: inc combo
  lda #70
  sta combot
  lda #2
  jsr heat_add
  lda ts_t             ; 直前のツケも拾う（下画面の遅れぶん）
  cmp #14
  bcs :+
  lda #20
  sta hit_t
  inc io_hits
  lda #3
  jsr heat_add
: rts

hero_hurt:             ; 敵に当たった
  lda hst
  cmp #H_MIEW
  bcc hero_hurt2
  rts
hero_hurt2:
  lda hinv
  bne @r
  lda warpact          ; 試験用の無敵ではなく，幕あき直後の守り
  bne @r
  lda hp
  beq @r
  dec hp
  lda #90
  sta hinv
  lda #H_HURT
  sta hst
  lda #0
  sta ht
  lda #6
  jsr heat_sub
  SFX SE_HURT
  lda #10
  sta shake
  lda sea
  beq :+
  lda hy
  cmp #GND
  bcs @r
: lda hfly
  bne @r
  lda #<-3
  sta hvy+1
  lda #0
  sta hgnd
  lda #<-16
  ldx hdir
  beq :+
  lda #16
: sta hvx
@r: rts

; ---- 描く ----
draw_hero:
  lda hst
  cmp #H_DOWN
  bcs :+
  lda hinv
  and #4
  beq :+
  rts
: ldx hfr
  lda hf_bank,x
  sta rs2
  lda hf_lo,x
  sta ptr
  lda hf_hi,x
  sta ptr+1
  lda hx
  sta sp_x
  lda hy
  clc
  adc #2
  sta sp_y
  lda #0
  ldx hdir
  beq :+
  lda #$40
: sta sp_a
  jsr dmeta
  lda hfly             ; 宙乗りの綱
  beq @r
  lda hx
  sec
  sbc #4
  sta sp_x
  lda hy
  sec
  sbc #50
@w:
  cmp #26
  bcc @r
  sta sp_y
  lda #PC_ROPE
  sta sp_t
  lda #3
  sta sp_a
  jsr spr
  lda sp_y
  sec
  sbc #16
  bcs @w
@r: rts
; ptr=[数,(dx,dy,絵)…]
dmeta:
  ldy #0
  lda (ptr),y
  sta t0
  iny
  ldx oi
@l:
  lda (ptr),y
  bit sp_a
  bvc :+
  eor #$ff
  sec
  sbc #7
: sta t1
  clc
  adc sp_x
  sta t2
  ror
  eor t1
  bmi @skip
  lda t2
  sta $0203,x
  iny
  lda (ptr),y
  clc
  adc sp_y
  sta $0200,x
  iny
  lda (ptr),y
  sta $0201,x
  lda sp_a
  sta $0202,x
  iny
  inx
  inx
  inx
  inx
  beq @full
@nx:
  dec t0
  bne @l
  stx oi
  rts
@skip:
  iny
  iny
  iny
  bne @nx
@full:
  ldx #252
  stx oi
  rts
; 8x16 を 1 枚：sp_x,sp_y（左上）,sp_t,sp_a
spr:
  ldx oi
  lda sp_x
  sta $0203,x
  lda sp_y
  sta $0200,x
  lda sp_t
  sta $0201,x
  lda sp_a
  sta $0202,x
  inx
  inx
  inx
  inx
  beq :+
  stx oi
: rts
; 16x16：sp_x=中心, sp_y=中心
spr16:
  lda sp_x
  sec
  sbc #8
  bcc @r1              ; 左へはみ出した半分は描かない
  sta sp_x
  lda sp_y
  sec
  sbc #8
  sta sp_y
  lda sp_a
  and #$40
  beq :+
  inc sp_t
  inc sp_t
: jsr spr
  lda sp_x
  clc
  adc #8
  bcs @r1
  sta sp_x
  lda sp_a
  and #$40
  beq :+
  dec sp_t
  dec sp_t
  jmp spr
: inc sp_t
  inc sp_t
  jmp spr
@r1: rts
; 火花：Y=横, X=縦
sparkle:
  sty t4
  stx t5
  ldy #ST_SPARK
  tya
  jmp shot
