; 予定表（本体が持つ）・札・出現
.segment "ENEMY"
plan_init:
  ldx #NQ*6-1
  lda #0
: sta io_plan,x
  dex
  bpl :-
  ldx #NSP-1
: sta q_t,x
  dex
  bpl :-
  sta horizon
  sta io_sub
  sta whirl
  sta io_put
  sta io_leak
  rts

; 空いた枠へ次の群れを書く
plan_fill:
  lda wleft
  beq @r
  ldx #0
@l:
  lda io_plan,x
  beq @slot
  txa
  clc
  adc #6
  tax
  cpx #NQ*6
  bcc @l
@r:
  rts
@slot:
  ldy #0
  lda (wptr),y
  sta t0
  ldy io_diff         ; 群れの間：やさしい 1.25 倍，むずかしい 7/8
  beq @easy
  dey
  beq @gap
  lsr
  lsr
  lsr
  eor #$ff
  sec
  adc t0
  sta t0
  bne @gap
@easy:
  lsr
  lsr
  clc
  adc t0
  sta t0
@gap:
  ldy #0
  lda t0
  clc
  adc horizon
  bcs @r              ; まだ遠い
  cmp #230
  bcs @r
  sta horizon
  sta io_plan,x
  iny
  lda (wptr),y
  sta io_plan+1,x
  iny
  lda (wptr),y
  sta io_plan+2,x
  iny
  lda (wptr),y
  ldy io_diff         ; やさしい：4 ひき以上の群れを 1 ぴきへらす
  bne @hd
  cmp #4
  bcc @cn
  sbc #1
  bne @cn
@hd:
  cpy #2              ; むずかしい：ひとつおきの群れを 1 ぴきふやす
  bne @cn
  cmp #7
  bcs @cn
  sta t0
  lda wleft
  and #1
  adc t0
@cn:
  sta io_plan+3,x
  lda #0
  sta io_plan+4,x
  inc io_plan+5,x
  bne :+
  inc io_plan+5,x
: lda wptr
  clc
  adc #4
  sta wptr
  bcc :+
  inc wptr+1
: dec wleft
  rts

plan_tick:
  inc io_sub
  lda io_sub
  cmp #16
  bcc @r
  lda #0
  sta io_sub
  lda horizon
  beq :+
  dec horizon
: ldx #0
@l:
  lda io_plan,x
  beq @n
  dec io_plan,x
  bne @n
  jsr release
@n:
  txa
  clc
  adc #6
  tax
  cpx #NQ*6
  bcc @l
@r:
  rts
; 枠 X の群れが空に現れる
release:
  ldy #NSP-1
: lda q_t,y
  beq @f
  dey
  bpl :-
  inc io_plan,x       ; 出口がいっぱいなら次の目盛りで
  rts
@f:
  lda io_plan+2,x
  clc
  adc #1
  sta q_t,y
  lda io_plan+3,x
  sta q_n,y
  lda io_plan+1,x
  sta q_l,y
  lda io_plan+4,x
  sta q_m,y
  lda #0
  sta q_i,y
  lda #1
  sta q_c,y
  lda bs_on
  bne :+
  dec io_left
:
  inc windi
  lda io_plan+4,x
  and #FL_WHIRL
  beq :+
  lda io_plan+1,x
  stx t3
  tax
  lda lanex,x
  sta whx
  ldx t3
  lda #200
  sta whirl
  lda #SFX_GUST
  jsr sfx
: lda io_plan+4,x
  and #FL_CHG
  beq :+
  lda #SFX_THUNDER
  jsr sfx
  lda #2
  sta flash
: rts
.segment "BSS"
windi: .res 1
.segment "ENEMY"
lanex: .byte 32,80,128,176,224

spawn:
  lda whirl
  beq :+
  dec whirl
: ldx #NSP-1
@l:
  lda q_t,x
  beq @nx
  dec q_c,x
  bne @nx
@more:
  ldy #NE-1
: lda e_t,y
  beq @f
  dey
  bpl :-
  lda #8
  sta q_c,x
  bne @nx
@f:
  jsr newe
  inc q_i,x
  dec q_n,x
  bne :+
  lda #0
  sta q_t,x
  beq @nx
: lda #16
  sta q_c,x
  lda q_m,x           ; 避雷針・氷・追い風は一度にまとまって来る
  and #FL_CHG|FL_ICE
  bne @more
@nx:
  dex
  bpl @l
  rts
newe:                 ; 出口 X の次の 1 ぴきを枠 Y に
  lda q_t,x
  sta e_t,y
  lda q_m,x
  and #<~(FL_WHIRL|FL_LAND)
  sta e_fl,y
  stx t3
  lda q_i,x
  sta t4
  lda q_m,x
  sta t5
  lda q_l,x
  tax
  lda lanex,x
  sta t0
  lda t5
  and #FL_CHG|FL_ICE
  beq @wide
  ldx t4
  lda clx,x
  clc
  adc t0
  sta t0
  lda cly,x
  sta t1
  jmp @p
@wide:
  ldx t4
  lda wdx,x
  clc
  adc t0
  sta t0
  lda #10
  sta t1
@p:
  lda t0              ; はしからはみ出さない
  cmp #14
  bcs :+
  lda #14
: cmp #242
  bcc :+
  lda #242
: sta e_x,y
  lda t1
  sta e_y,y
  lda #0
  sta e_vx,y
  sta e_vy,y
  sta e_xs,y
  sta e_ys,y
  sta e_st,y
  sta e_tm,y
  sta e_doom,y
  lda e_t,y
  tax
  lda eall_hp-1,x
  sta e_hp,y
  ldx t3
  rts
clx: .byte 0, <-21, 21, <-10, 11, <-31, 32, 0
cly: .byte 16, 14, 14, 254, 254, 252, 252, 238
wdx: .byte 0, <-44, 40, <-80, 78, <-20, 24, 60

; ---- 札 ----
cost: .byte 0,6,4,5,6,8,8,8,12
orders:
  lda io_heart
  beq @auto
  dec io_heart
  lda #0
  sta io_auto
  beq @ord
@auto:
  lda #1
  sta io_auto
  jsr autocard
@ord:
  lda io_seq
  cmp io_ack
  beq @r
  sta io_ack
  lda io_ocard
  beq @bad
  cmp io_cards
  beq :+
  bcs @bad
: lda io_olane
  cmp #5
  bcs @bad
  lda io_oslot
  cmp #NQ
  bcs @bad
  asl
  sta t0
  asl
  adc t0
  tax
  lda io_plan+5,x
  cmp io_otok
  bne @late
  lda io_plan,x
  cmp #3
  bcc @late
  ldy io_ocard
  lda io_en
  cmp cost,y
  bcc @poor
  sbc cost,y
  sta io_en
  jsr apply
  lda #1
  bne @ans
@bad:
  lda #2
  bne @ans2
@poor:
  lda #3
  bne @ans2
@late:
  lda #4
@ans2:
  sta io_ans
  lda #SFX_NOPE
  jmp sfx
@ans:
  sta io_ans
@r:
  rts
; 札 io_ocard を枠 X，列 io_olane へ
apply:
  inc io_put
  lda io_olane
  sta io_plan+1,x
  lda io_ocard
  asl
  tay
  lda ap-2,y
  sta ptr
  lda ap-1,y
  sta ptr+1
  lda #SFX_CARD
  jsr sfx
  jmp (ptr)
ap: .word ap_rod, ap_wind, ap_fog, ap_sun, ap_whirl, ap_echo, ap_ice, ap_bell
ap_rod:
  lda #FL_CHG
apor:
  ora io_plan+4,x
  sta io_plan+4,x
  rts
ap_wind:
  lda io_plan,x
  lsr
  cmp #3
  bcs :+
  lda #3
: sta io_plan,x
  lda #SFX_GUST
  jsr sfx
  lda #FL_WIND
  bne apor
ap_fog:
  lda io_plan,x
  clc
  adc #16
  cmp #250
  bcc :+
  lda #250
: sta io_plan,x
  lda #FL_FOG
  bne apor
ap_sun:
  lda #0
  sta io_plan+2,x
  rts
ap_whirl:
  lda #FL_WHIRL
  bne apor
ap_echo:
  lda io_plan+3,x
  asl
  cmp #8
  bcc :+
  lda #7
: sta io_plan+3,x
  rts
ap_ice:
  lda #FL_ICE
  bne apor
ap_bell:              ; 近くの群れをみな同じ時に
  lda io_plan,x
  sta t1
  ldy #0
@l:
  lda io_plan,y
  beq @n
  sec
  sbc t1
  bcs :+
  eor #$ff
  adc #1
: cmp #44
  bcs @n
  lda io_plan,y
  cmp #3
  bcc @n
  lda t1
  sta io_plan,y
@n:
  tya
  clc
  adc #6
  tay
  cpy #NQ*6
  bcc @l
  rts

; 下画面が無いとき：札は順に自動．SELECT で，いま見えている札を次の群れへ置く
autocard:
  inc autot
  lda padn
  and #BT_SEL
  bne @now
  lda autot
  cmp #200
  bcc @r
  dec autot           ; 置けるまで待つ
  lda io_en           ; 余裕があるときだけ
  cmp #12
  bcc @r
  lda bs_on           ; 大きな嵐の間は避雷針（帯電した群れの稲妻が届く）
  beq @now
  lda #1
  sta io_card
@now:
  ldx #0
  ldy #255
  sty t2
  sty t3
@l:
  lda io_plan,x
  cmp #4
  bcc @n
  cmp t2
  bcs @n
  ldy io_plan+4,x
  bne @n
  sta t2
  stx t3
@n:
  txa
  clc
  adc #6
  tax
  cpx #NQ*6
  bcc @l
  ldx t3
  bmi @r
  lda io_card
  sta io_ocard
  tay
  lda io_en
  cmp cost,y
  bcs :+
  lda #SFX_NOPE
  jmp sfx
: sbc cost,y
  sta io_en
  ldy #0              ; 主人公に近い列
  lda hx
: cmp lanet,y
  bcc :+
  iny
  bne :-
: sty io_olane
  jsr apply
  lda #0
  sta autot
  inc io_card
  lda io_cards
  cmp io_card
  bcs @r
  lda #1
  sta io_card
@r:
  rts
lanet: .byte 56,104,152,200,255
