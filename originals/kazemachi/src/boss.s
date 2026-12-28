; 大きな嵐 4 体．動きは表（攻撃, 長さ）で決める
.segment "BOSS"
A_REST = 0
A_RAIN = 1
A_FAN = 2
A_AIM = 3
A_STRIKE = 4
A_GUST = 5
A_OPEN = 6
A_ICE = 7
A_CROSS = 8           ; 雨＋落雷
bhpt: .byte 0,104,128,120,160
bp1: .byte 0,70,86,84,108
bp2: .byte 0,35,43,42,54
boss_begin:
  lda #1
  sta bs_on
  lda #128
  sta bs_x
  lda #0
  sta bs_y
  sta bs_xs
  sta bs_st
  sta bs_ph
  sta bs_open
  sta bs_hit
  sta bs_vx
  sta bs_c
  sta io_bopen
  sta atk
  lda #60
  sta bs_tm
  ldx io_boss
  lda bhpt,x
  ldy io_diff         ; やさしいでは 3/4
  bne :+
  lsr
  lsr
  eor #$ff
  sec
  adc bhpt,x
: sta io_bhp
  sta io_bmax
  lda #0
  ldx #NSP-1
: sta q_t,x
  dex
  bpl :-
  ldx #NB-1
: sta b_t,x
  dex
  bpl :-
  rts
.segment "BSS"
atk: .res 1
bdead: .res 1
gdir: .res 1
.segment "BOSS"

boss_update:
  inc bs_c
  lda io_bhp
  bne :+
  jmp dying
: ; ゆったり左右に（段階が進むと大きく速く）
  ldy bs_ph
  lda bs_c
  and spmask,y
  bne @nomove
  inc bs_vx
@nomove:
  lda bs_vx
  and #63
  tay
  lda sin64,y
  ldy bs_ph
  beq @half
  cpy #1
  beq @full
  sta t0              ; 1.5 倍
  cmp #$80
  ror
  clc
  adc t0
  jmp @full
@half:
  cmp #$80
  ror
@full:
  clc
  adc #128
  sta bs_x
  lda bs_c
  lsr
  lsr
  and #31
  tay
  lda sin64,y
  lsr
  lsr
  lsr
  sta bs_y
  ; 段階
  lda io_bhp
  ldy #0
  ldx io_boss
  cmp bp1,x
  bcs :+
  iny
  cmp bp2,x
  bcs :+
  iny
: cpy bs_ph
  beq :+
  sty bs_ph
  lda #0
  sta bs_st
  lda #1
  sta bs_tm
  lda #SFX_ROAR
  jsr sfx
  lda #20
  sta shake
: ; 稲妻が届いた
  lda bs_hit
  beq :+
  dec bs_hit
  bne :+
  lda #6
  jsr bdamage
: dec bs_tm
  beq :+
  jmp @run
:
  ; 次の手
  ldx io_boss
  dex
  txa
  asl
  adc io_boss
  adc #<-1            ; (boss-1)*3
  clc
  adc bs_ph
  asl
  tay
  lda btab,y
  sta ptr
  lda btab+1,y
  sta ptr+1
@again:
  lda bs_st
  asl
  tay
  lda (ptr),y
  cmp #$ff
  bne :+
  lda #0
  sta bs_st
  beq @again
: sta atk
  iny
  lda (ptr),y
  sta bs_tm
  inc bs_st
  lda #0
  ldy atk
  cpy #A_OPEN
  bne :+
  ldy io_diff         ; 花が開いている長さ
  lda bs_tm
  clc
  adc opent,y
  sta bs_tm
  lda #1
: sta bs_open
  sta io_bopen
  tay
  ldx io_boss
  lda bos_ra,x
  cpy #0
  beq :+
  lda #SFX_HEAL
  jsr sfx
  lda bos_rb,x
: sta b_r1+1
  lda hx
  sta bs_tx
  lda atk
  cmp #A_GUST
  bne @run
  lda #SFX_GUST
  jsr sfx
  lda rnd
  sta gdir
@run:
  lda atk
  asl
  tay
  lda atab,y
  sta ptr
  lda atab+1,y
  sta ptr+1
  jmp (ptr)
opent: .byte 40,0,<-10
spmask: .byte 3,1,1
atab: .word at_rest, at_rain, at_fan, at_aim, at_strike, at_gust, at_open, at_ice, at_cross
at_rest:
  rts
bpos:                 ; 弱点の位置を cx1,cy1 に
  ldx io_boss
  lda bos_wx,x
  clc
  adc bs_x
  sta cx1
  lda bos_wy,x
  clc
  adc bs_y
  sta cy1
  rts
at_rain:              ; 体のあちこちから雨
  lda bs_tm
  ldy bs_ph
  and rainm,y
  bne @r
  jsr rand
  and #127
  sec
  sbc #64
  clc
  adc bs_x
  sta cx1
  lda #112
  sta cy1
  lda #0
  sta t0
  lda #26
  sta t1
  lda #1
  jmp drop
@r:
  rts
rainm: .byte 15,11,7
at_ice:
  lda bs_tm
  and #15
  bne @r
  lda bs_tm           ; 端から順に落ちるつらら
  asl
  adc hx
  and #$f0
  ora #8
  sta cx1
  lda #40
  sta cy1
  lda #0
  sta t0
  lda #4
  sta t1
  lda #2
  jmp drop
@r:
  rts
at_fan:               ; 羽の扇
  lda bs_tm
  and #31
  cmp #16
  bne @r
  jsr bpos
  lda #<-22
  sta t0
@l:
  lda #18
  sta t1
  lda #4
  jsr drop
  lda t0
  clc
  adc #11
  sta t0
  cmp #33
  bne @l
@r:
  rts
at_aim:
  lda bs_tm
  ldy bs_ph
  and aimm,y
  bne @r
  jsr bpos
  jsr aim
  lda #3
  jmp drop
@r:
  rts
aimm: .byte 31,23,15
at_cross:
  jsr at_rain
at_strike:            ; 足もとが光る → 落雷．凧で受けると大きな嵐がひるむ
  lda bs_tm
  cmp #60
  bcs @r
  cmp #59
  bne :+
  lda hx
  sta bs_tx
: cmp #16
  bcs @r
  cmp #15
  bne @hit
  lda #SFX_THUNDER
  jsr sfx
  lda #8
  sta shake
  lda bs_tx
  sta strkx
  lda #160
  sta strky
  lda #15
  sta strk
@hit:
  lda hx
  sec
  sbc bs_tx
  clc
  adc #11
  cmp #23
  bcs @r
  lda hkite
  cmp #1
  beq @caught
  jmp hero_hurt
@caught:
  jsr catch
  lda #3
  sta bolts
  lda #8              ; 跳ね返り
  jsr bdamage
  lda #1
  sta bs_tm
@r:
  rts
at_gust:              ; 強い風で押す
  lda gdir
  bmi @l
  lda #26
  sta io_wind
  lda frame
  and #1
  beq @r
  lda hx
  cmp #244
  bcs @r
  inc hx
@r:
  jmp at_gx
@l:
  lda #<-26
  sta io_wind
  lda frame
  and #1
  beq at_gx
  lda hx
  cmp #12
  bcc at_gx
  dec hx
at_gx:                ; 風で押しながらねらうのは，最後の段階だけ
  lda bs_ph
  cmp #2
  bcc :+
  jmp at_aim
: rts
at_open:
  lda bs_ph
  beq :+
  lda bs_tm
  and #63
  cmp #32
  bne :+
  jsr bpos
  jsr aim
  lda #3
  jmp drop
: rts

; A だけ体力をへらす
bdamage:
  sta t0
  lda io_bhp
  sec
  sbc t0
  bcs :+
  lda #0
: sta io_bhp
  php
  lda #2
  sta flash
  lda #3
  sta stop
  lda #6
  sta shake
  lda #SFX_BHIT
  jsr sfx
  jsr bpos
  lda cx1
  sta bigx
  lda cy1
  sta bigy
  lda #14
  sta big
  lda #3
  ldy #5
  jsr burst
  plp
  bne :+
  lda #150
  sta bdead
  lda #$ff
  jsr play_song
: rts

boss_arrow:           ; 矢 X が弱点に届いたか
  lda io_bhp
  beq @r
  jsr bpos2
  lda a_y,x
  sec
  sbc cy1
  clc
  adc #9
  cmp #18
  bcs @r
  ldy io_boss
  lda a_x,x
  sec
  sbc cx1
  bcs :+
  eor #$ff
  adc #1
: cmp bos_ww,y
  bcs @r
  lda a_t,x
  cmp #3
  bcs @strong
  lda bs_open
  beq @tink
  lda #0
  sta a_t,x
  lda #2
  jmp bdamage
@strong:
  lda #0
  sta a_t,x
  lda #6
  ldy bs_open
  beq :+
  lda #10
: jmp bdamage
@tink:
  lda a_x,x
  sta cx1
  lda a_y,x
  sta cy1
  lda #0
  sta a_t,x
  lda #SFX_TINK
  jsr sfx
  lda #1
  ldy #2
  jmp burst
@r:
  rts
bpos2:
  ldy io_boss
  lda bos_wx,y
  clc
  adc bs_x
  sta cx1
  lda bos_wy,y
  clc
  adc bs_y
  sta cy1
  rts

dying:                ; ほどけていく
  lda bdead
  beq @end
  dec bdead
  and #7
  bne :+
  jsr rand
  and #127
  sec
  sbc #64
  clc
  adc bs_x
  sta cx1
  sta bigx
  lda rnd
  and #63
  clc
  adc #40
  sta cy1
  sta bigy
  lda #14
  sta big
  lda #5
  ldy #6
  jsr burst
  jsr flower
  lda #SFX_HIT
  jsr sfx
: lda bdead
  and #3
  bne :+
  lda #3
  sta shake
: lda bdead
  cmp #1
  bne :+
  lda #0
  sta bs_on
  sta io_bopen
  sta wleft
  jsr clearall
: rts
@end:
  rts
clearall:
  ldx #NE-1
  lda #0
: sta e_t,x
  dex
  bpl :-
  ldx #NQ*6-1
: sta io_plan,x
  dex
  bpl :-
  ldx #NSP-1
: sta q_t,x
  dex
  bpl :-
  ldx #NB-1
: sta b_t,x
  dex
  bpl :-
  sta whirl
  rts

boss_draw:
  lda atk             ; 落雷の予告
  cmp #A_STRIKE
  beq :+
  cmp #A_CROSS
  bne @w
: lda bs_tm
  cmp #60
  bcs @w
  cmp #16
  bcc @w
  and #4
  beq @w
  lda bs_tx
  sec
  sbc #4
  sta t0
  lda #160
  sta t1
  lda #3
  sta t2
  lda #SL_ORB*2+1
  jsr put
  lda #30
  sta t1
  lda #SL_SPK*2+1
  jsr put
@w:                   ; 開いた弱点に光の輪
  lda bs_open
  beq @r
  lda frame
  and #8
  beq @r
  jsr bpos
  lda cx1
  sec
  sbc #4
  sta t0
  lda cy1
  sec
  sbc #9
  sta t1
  lda #3
  sta t2
  lda #7
  jsr room
  bcc @r
  lda #SL_ORB*2+1
  jsr put
@r:
  rts

; 攻撃の表：体ごと・段階ごと
btab: .word w0,w1,w2, o0,o1,o2, k0,k1,k2, m0,m1,m2
w0: .byte A_RAIN,150, A_OPEN,170, A_GUST,100, A_OPEN,150, $ff
w1: .byte A_RAIN,120, A_AIM,100, A_OPEN,150, A_GUST,100, A_OPEN,130, $ff
w2: .byte A_ICE,140, A_OPEN,130, A_CROSS,120, A_OPEN,130, A_GUST,90, $ff
o0: .byte A_FAN,110, A_OPEN,160, A_STRIKE,90, A_OPEN,140, $ff
o1: .byte A_FAN,100, A_STRIKE,80, A_OPEN,140, A_AIM,100, A_OPEN,130, $ff
o2: .byte A_STRIKE,75, A_OPEN,120, A_FAN,100, A_CROSS,100, A_OPEN,130, $ff
k0: .byte A_GUST,120, A_OPEN,145, A_ICE,100, A_OPEN,130, $ff
k1: .byte A_GUST,110, A_OPEN,130, A_STRIKE,80, A_FAN,100, A_OPEN,130, $ff
k2: .byte A_ICE,100, A_OPEN,120, A_GUST,100, A_STRIKE,75, A_OPEN,120, A_CROSS,90, A_OPEN,120, $ff
m0: .byte A_AIM,120, A_OPEN,130, A_STRIKE,80, A_RAIN,120, A_OPEN,130, $ff
m1: .byte A_FAN,110, A_ICE,110, A_OPEN,120, A_GUST,110, A_STRIKE,70, A_OPEN,110, $ff
m2: .byte A_CROSS,90, A_STRIKE,65, A_OPEN,110, A_ICE,100, A_FAN,90, A_AIM,90, A_OPEN,110, $ff
