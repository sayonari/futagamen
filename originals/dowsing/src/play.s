; ---------------------------------------------------------------- 探検
.segment "BSS"
NE=8
e_type: .res NE
e_xs: .res NE
e_xl: .res NE
e_xh: .res NE
e_ys: .res NE
e_yl: .res NE
e_yh: .res NE
e_vx: .res NE           ; 1/16 ドット，符号つき
e_vy: .res NE
e_st: .res NE
e_t: .res NE
e_src: .res NE
e_fl: .res NE
NP=14
f_n: .res NP            ; 0=なし，絵の番号
f_a: .res NP            ; 属性
f_xs: .res NP
f_xl: .res NP
f_xh: .res NP
f_ys: .res NP
f_yl: .res NP
f_yh: .res NP
f_vx: .res NP
f_vy: .res NP
f_g: .res NP            ; 重力
f_t: .res NP
fnext: .res 1
NS=20
s_x: .res NS            ; 崩れる砂の列
s_y: .res NS            ; $FF=なし
s_idx: .res 1

.segment "WRAM"
elist: .res 128         ; 敵の置き場所  種類,cx,cy,状態(0 いない 1 いる $80 倒した)
.segment "BSS"
eptr: .res 1
trx: .res 6
try: .res 6
startx: .res 1
starty: .res 1
airt: .res 1
wasg: .res 1
coyote: .res 1
jbuf: .res 1
pegt: .res 1
struck: .res 1
swing: .res 1
swingt: .res 1
idlet: .res 1
landt: .res 1
inwater: .res 1
liqpal: .res 1
liqt: .res 1            ; 目ざす水面
liqspd: .res 1
liqrow: .res 1
lmx: .res 1
lmy: .res 1
lampr: .res 1
bdset: .res 1
animc: .res 1
mpx: .res 2             ; もぐらの位置（ドット）
mpy: .res 2
.segment "WRAM"
mqbuf: .res 64
.segment "BSS"
mqr: .res 1
mqw: .res 1
mdir: .res 1
mst: .res 1
; せりふ
msgon: .res 1
msgp: .res 2
msgc: .res 1
msgr: .res 1
msgt: .res 1
msgclr: .res 1
savecx: .res 1
savecy: .res 1
hudi: .res 1
hudv: .res 8
curhint: .res 1
playt: .res 3
.segment "CODE"
.macro WX ofs           ; t0/t1 = px+ofs
 lda px+1
 clc
 adc #<(ofs)
 sta t0
 lda px+2
 adc #>(ofs)
 sta t1
.endmacro
.macro WY ofs
 lda py+1
 clc
 adc #<(ofs)
 sta t2
 lda py+2
 adc #>(ofs)
 sta t3
.endmacro
; (t0,t1),(t2,t3) のマス → cx,cy, A=性質 X=種類
probe:
 ldx t1
 lda t0
 lsr
 lsr
 lsr
 lsr
 ora shl4,x
 sta cx
probey:
 ldx t3
 lda t2
 lsr
 lsr
 lsr
 lsr
 ora shl4,x
 sta cy
 tax
 lda rowlo,x
 clc
 adc cx
 sta p0
 lda rowhi,x
 adc #0
 sta p0+1
 ldy #65
 lda (p0),y
 tax
 lda kflag,x
 rts

; ---- 粒を出す  A=絵 X=属性(色)  t0..t3=位置 t4=vx t5=vy t6=重力 t7=寿命
fx:
 ldy fnext
 sta f_n,y
 txa
 sta f_a,y
 lda t0
 sta f_xl,y
 lda t1
 sta f_xh,y
 lda t2
 sta f_yl,y
 lda t3
 sta f_yh,y
 lda t4
 sta f_vx,y
 lda t5
 sta f_vy,y
 lda t6
 sta f_g,y
 lda t7
 sta f_t,y
 iny
 cpy #NP
 bcc @a
 ldy #0
@a: sty fnext
 rts
; マス cx,cy の中心を t0..t3 へ
cellpos:
 lda cx
 jsr mul16
 clc
 adc #4
 sta t0
 stx t1
 lda cy
 jsr mul16
 sta t2
 stx t3
 rts
mul16:                  ; A*16 → X:A
 pha
 lsr
 lsr
 lsr
 lsr
 tax
 pla
 asl
 asl
 asl
 asl
 rts
; 土のかけら 4 つ
crumbs:
 jsr cellpos
 lda #3
 sta t6
 lda #26
 sta t7
 ldy #3
@l: tya
 pha
 lda crvx,y
 sta t4
 jsr rand
 and #15
 pha
 tya
 lda crvy,y
 sta t5
 pla
 clc
 adc t5
 sta t5
 tya
 and #1
 clc
 adc #SP_CRUMB
 ldx #3
 jsr fx
 pla
 tay
 dey
 bpl @l
 rts
crvx: .byte <-22,<-9,10,24
crvy: .byte <-40,<-58,<-54,<-36
dust:                   ; t0..t3 に土ぼこり
 lda #0
 sta t6
 lda #<-4
 sta t5
 lda #16
 sta t7
 lda #SP_DUST
 ldx #3
 jmp fx
sparks:                 ; 火花 3 つ
 lda #2
 sta t6
 lda #14
 sta t7
 ldy #2
@l: tya
 pha
 lda spvx,y
 ldx face
 bne @a
 eor #$FF
@a: sta t4
 lda spvy,y
 sta t5
 lda #SP_SPARK
 ldx #3
 jsr fx
 pla
 tay
 dey
 bpl @l
 rts
spvx: .byte 20,30,12
spvy: .byte <-30,<-8,<-44

fxmove:
 ldx #NP-1
@l: lda f_n,x
 beq @n
 dec f_t,x
 bne @g
 lda #0
 sta f_n,x
 beq @n
@g: lda f_vy,x
 clc
 adc f_g,x
 bvc @nv
 lda #127
@nv: sta f_vy,x
 ; y
 jsr s16
 clc
 lda f_ys,x
 adc t0
 sta f_ys,x
 lda f_yl,x
 adc t1
 sta f_yl,x
 lda f_yh,x
 adc t2
 sta f_yh,x
 lda f_vx,x
 jsr s16
 clc
 lda f_xs,x
 adc t0
 sta f_xs,x
 lda f_xl,x
 adc t1
 sta f_xl,x
 lda f_xh,x
 adc t2
 sta f_xh,x
@n: dex
 bpl @l
 rts
s16:                    ; A(1/16,符号つき) → t0=小数 t1,t2=整数
 ldy #0
 cmp #$80
 bcc @p
 ldy #$FF
@p: sty t2
 pha
 asl
 asl
 asl
 asl
 sta t0
 pla
 cmp #$80
 ror
 cmp #$80
 ror
 cmp #$80
 ror
 cmp #$80
 ror
 sta t1
 rts

; ---- 絵を出す
; 8x16 を 1 枚  A=番号 X=属性  t0..t3=世界の位置
spr8:
 sta t6
 stx t7
 lda t0
 sec
 sbc camx
 sta t4
 lda t1
 sbc camx+1
 bne @x
 lda t2
 sec
 sbc camy
 sta t5
 lda t3
 sbc camy+1
 bne @x
 lda t5
 cmp #PF_H
 bcs @x
 ldy oamp
 sec
 sbc #1
 bcs @y
 lda #0
@y: sta $0200,y
 lda t6
 asl
 ora #1
 sta $0201,y
 lda t7
 sta $0202,y
 lda t4
 sta $0203,y
 tya
 clc
 adc #4
 bcc @o
 lda #252
@o: sta oamp
@x: rts
; 16x16 A=番号（左右 2 枚） X=属性（$40 で左右反転）
spr16:
 pha
 txa
 and #$40
 beq @n
 pla
 pha
 clc
 adc #1
 jsr spr8
 jsr @rx
 pla
 ldx t7
 jsr spr8
 jmp @lx
@n: pla
 pha
 jsr spr8
 jsr @rx
 pla
 clc
 adc #1
 ldx t7
 jsr spr8
@lx: lda t0
 sec
 sbc #8
 sta t0
 bcs @q
 dec t1
@q: rts
@rx: lda t0
 clc
 adc #8
 sta t0
 bcc @q
 inc t1
 rts

drawfx:
 ldx #NP-1
@l: lda f_n,x
 beq @n
 stx t6
 lda f_xl,x
 sta t0
 lda f_xh,x
 sta t1
 lda f_yl,x
 sta t2
 lda f_yh,x
 sta t3
 txa
 pha
 ldy f_t,x
 lda f_a,x
 sta t5
 lda f_n,x
 cmp #SP_DUST
 bne @a
 cpy #8
 bcs @a
 lda #SP_DUST+1
@a: ldx t5
 jsr spr8
 pla
 tax
@n: dex
 bpl @l
 rts

oamclear:
 lda #$F8
 ldx #0
@l: sta $0200,x
 sta $0240,x
 sta $0280,x
 sta $02C0,x
 inx
 inx
 inx
 inx
 cpx #64
 bne @l
 ldx #0                 ; 絵番号の下位は常に 1（表 $1000）に
 stx oamp
 rts

; ---------------------------------------------------------------- 主人公を描く
.segment "PLAY"
; panim → 頭, 胴, 頭の上下, つるはし番号(FF なし), つるはし dx, dy
.macro PA h,b,bob,p,dx,dy
 .byte h,b,bob,p,<(dx),<(dy)
.endmacro
AN_STAND=0
AN_BLINK=1
AN_W1=2
AN_JUMP=6
AN_FALL=7
AN_WIND=8
AN_HIT=9
AN_DWIND=10
AN_DHIT=11
AN_UWIND=12
AN_UHIT=13
AN_CL1=14
AN_CL2=15
AN_JOY=16
AN_HURT=17
AN_SIT=18
AN_LAND=19
AN_BREATH=20
AN_BACK=21
AN_OOH=22
AN_SWIM=23
antab:
 PA 0,0,0,$FF,0,0
 PA 1,0,0,$FF,0,0
 PA 0,1,0,$FF,0,0
 PA 0,2,1,$FF,0,0
 PA 0,3,0,$FF,0,0
 PA 0,2,1,$FF,0,0
 PA 0,4,0,$FF,0,0
 PA 2,5,<-1,$FF,0,0
 PA 5,6,0,0,-7,-2
 PA 5,7,1,1,10,8
 PA 5,8,0,0,7,-3
 PA 5,9,2,2,0,16
 PA 5,8,0,0,-6,2
 PA 5,12,0,3,3,-12
 PA 6,10,0,$FF,0,0
 PA 6,11,1,$FF,0,0
 PA 7,12,1,$FF,0,0
 PA 4,14,0,$FF,0,0
 PA 0,13,2,$FF,0,0
 PA 1,13,3,$FF,0,0
 PA 0,0,1,$FF,0,0
 PA 6,10,0,$FF,0,0
 PA 2,0,0,$FF,0,0
 PA 0,4,1,$FF,0,0
drawhero:
 lda inv
 and #4
 beq @v
 lda scene
 cmp #SC::PLAY
 bne @v
 rts
@v:
 lda panim
 asl
 sta t0
 asl
 clc
 adc t0
 tay                    ; *6
 lda face
 beq @f
 lda #$40
@f: sta savecx          ; 反転
 sty savecy
 ; つるはし（後ろ or 前）
 lda antab+3,y
 bmi @nopick
 pha
 lda antab+4,y
 ldx face
 beq @r
 eor #$FF
 clc
 adc #1
@r: jsr @ofx
 lda antab+5,y
 jsr @ofy
 pla
 cmp #3                 ; 上向きは 下向きの上下反転
 bne @pp
 lda savecx
 ora #$83
 tax
 lda #SP_PICK+4
 jmp @pd
@pp: asl
 clc
 adc #SP_PICK
 pha
 lda savecx
 ora #3
 tax
 pla
@pd: jsr spr16
@nopick:
 ldy savecy
 lda #0
 jsr @ofx
 ldy savecy
 lda antab+2,y
 jsr @ofy
 ldy savecy
 lda antab,y
 asl
 ldx savecx
 jsr spr16
 lda #12
 jsr @ofy
 ldy savecy
 lda antab+1,y
 asl
 clc
 adc #SP_BODY
 pha
 lda savecx
 ora #1
 tax
 pla
 jmp spr16
@ofx:                   ; t0,t1 = px + A(符号)
 ldx #0
 cmp #$80
 bcc @x1
 dex
@x1: clc
 adc px+1
 sta t0
 txa
 adc px+2
 sta t1
 rts
@ofy:
 ldx #0
 cmp #$80
 bcc @y1
 dex
@y1: clc
 adc py+1
 sta t2
 txa
 adc py+2
 sta t3
 rts

; ---------------------------------------------------------------- 主人公を動かす
.macro VSET v,n
 lda #<(n)
 sta v
 lda #>(n)
 sta v+1
.endmacro
player:
 lda hitstop
 beq @go
 dec hitstop
 rts
@go:
 lda inv
 beq @i0
 dec inv
@i0:
 lda combot
 beq @c0
 dec combot
 bne @c0
 sta combo
@c0:
 ; 水の中か
 WY 18
 lda t2
 ldx t3
 jsr y8
 cmp liq
 lda #0
 rol
 cmp inwater
 beq @sw
 sta inwater
 jsr splash
@sw:
 lda pst
 cmp #2
 bne @walk
 jmp climb
@walk:
 ; ---- 左右
 lda #$60               ; 速さの上限
 ldx #1
 ldy digt
 beq @nd
 lda #$90
 ldx #0
@nd: ldy inwater
 beq @nw
 lda #$C0
 ldx #0
@nw: sta t4
 stx t5
 lda inv
 cmp #70
 bcs @fric              ; はね飛ばされている間は操作できない
 lda pad
 and #P_R
 beq @nr
 lda #0
 ldx digt
 bne @kf
 sta face
@kf: lda vx
 clc
 adc #$1A
 sta vx
 bcc @r1
 inc vx+1
@r1: lda vx+1
 jmi @xd
 cmp t5
 bcc @xd
 bne @rc
 lda vx
 cmp t4
 bcc @xd
@rc: lda t4
 sta vx
 lda t5
 sta vx+1
 jmp @xd
@nr: lda pad
 and #P_L
 beq @fric
 lda #1
 ldx digt
 bne @kg
 sta face
@kg: lda vx
 sec
 sbc #$1A
 sta vx
 bcs @l1
 dec vx+1
@l1: lda vx+1
 bpl @xd
 lda #0
 sec
 sbc t4
 sta t6
 lda #0
 sbc t5
 sta t7
 lda vx
 sec
 sbc t6
 lda vx+1
 sbc t7
 bpl @xd
 lda t6
 sta vx
 lda t7
 sta vx+1
 jmp @xd
@fric:
 lda vx+1
 bmi @fn
 ora vx
 beq @xd
 lda vx
 sec
 sbc #$18
 sta vx
 bcs @xd
 dec vx+1
 bpl @xd
@fz: lda #0
 sta vx
 sta vx+1
 beq @xd
@fn: lda vx
 clc
 adc #$18
 sta vx
 bcc @xd
 inc vx+1
 bpl @fz
@xd:
 jsr movex
 ; ---- 上下
 lda inwater
 beq @air
 jmp @wat
@air:
 lda padp
 bpl @nj
 lda #7
 sta jbuf
@nj: lda jbuf
 beq @j0
 dec jbuf
 lda coyote
 beq @j0
 VSET vy,-$370
 lda #0
 sta jbuf
 sta coyote
 sta ground
 lda #SFX_JUMP
 jsr sfx
@j0:
 lda coyote
 beq @j1
 dec coyote
@j1:
 lda vy+1
 bpl @hv
 lda pad
 bmi @lt
@hv: lda #$44
 bne @gv
@lt: lda #$24
@gv: clc
 adc vy
 sta vy
 bcc @g1
 inc vy+1
@g1: lda vy+1
 bmi @ym
 cmp #4
 bcc @ym
 VSET vy,$400
 jmp @ym
@wat:
 lda padp
 bpl @w1
 WY 2                   ; 頭が水から出ていれば 水面から跳び上がれる
 lda t2
 ldx t3
 jsr y8
 cmp liq
 bcs @deep
 VSET vy,-$360
 lda #SFX_SPLASH
 jsr sfx
 jmp @w1
@deep:
 VSET vy,-$1A0
 lda #SFX_SWIM
 jsr sfx
 jsr bubble
@w1: lda vy
 clc
 adc #$0C
 sta vy
 bcc @w2
 inc vy+1
@w2: lda vy+1
 bmi @ym
 beq @ym
 VSET vy,$0F0
@ym:
 lda ground
 sta wasg
 jsr movey
 ; 着地
 lda ground
 beq @na
 lda #6
 sta coyote
 lda wasg
 bne @na
 lda inwater
 bne @na
 lda #6
 sta landt
 WX 4
 WY 14
 lda #<-10
 sta t4
 jsr dust
 lda #10
 sta t4
 jsr dust
 lda #SFX_LAND
 jsr sfx
@na:
 ; ---- はしご
 lda pad
 and #P_B
 bne @nolad
 lda pad
 and #P_U
 beq @dnlad
 jsr usecheck
 bcs @nolad
 WX 8
 WY 20
 jsr probe
 and #FL::CLIMB
 bne @grab
 lda padp
 and #P_U
 beq @nolad
 jsr tryladder
 bcc @nolad
@grab: lda #2
 sta pst
 lda #0
 sta vx
 sta vx+1
 sta vy
 sta vy+1
 sta digt
 jmp @nolad
@dnlad:
 lda pad
 and #P_D
 beq @nolad
 WX 8
 WY 29
 jsr probe
 and #FL::CLIMB
 beq @nolad
 inc py+1
 bne @gb
 inc py+2
@gb: jmp @grab
@nolad:
 jsr digging
 jsr touch
 jmp heroanim

y8:                     ; X:A(ドット) → A=8 ドット単位
 stx t7
 lsr t7
 ror
 lsr t7
 ror
 lsr t7
 ror
 rts

; ---- はしごの上
climb:
 lda padp
 bpl @nj
 lda #1
 sta pst
 VSET vy,-$220
 lda pad
 and #P_R
 beq @jl
 VSET vx,$140
@jl: lda pad
 and #P_L
 beq @jx
 VSET vx,-$140
@jx: lda #SFX_JUMP
 jsr sfx
 jmp heroanim
@nj:
 lda pad                ; はしごの上でも向きは変えられる
 lsr
 bcc @fl
 lda #0
 sta face
@fl: lda pad
 and #P_L
 beq @fc
 lda #1
 sta face
@fc:
 ; 中心へ寄せる
 lda px+1
 and #15
 beq @cc
 cmp #8
 bcc @cl
 inc px+1
 bne @cc
 inc px+2
 bne @cc
@cl: dec px+1
@cc:
 lda digt
 beq @mv
 jmp @end
@mv:
 lda padp               ; 左右を押したら はしごから降りる
 and #P_L|P_R
 beq @mv2
 jmp @sd
@mv2:
 lda pad
 and #P_U
 jeq @dn
 lda pad
 and #P_B
 jne @end
 ; 足もとがはしごか
 WX 8
 WY 20
 jsr probe
 and #FL::CLIMB
 bne @u1
 ; 頭側だけはしごの上端：立ち上がる
 WY 27
 jsr probe
 and #FL::CLIMB
 bne @u1
 lda #1
 sta pst
 jmp @end
@u1:
 WX 8
 WY 11                  ; 体の中ほどが空なら 1 段つぎ足す
 jsr probe
 tax
 and #FL::CLIMB
 bne @go
 txa
 and #FL::SOLID
 bne @go
 lda pegt
 bne @pg
 lda #9
 sta pegt
 jsr putladder
@pg: dec pegt
 jmp @end
@go:
 WX 8
 WY 4
 jsr probe
 and #FL::SOLID
 jne @end
 lda frame
 and #3
 jeq @end
 lda py+1
 bne @g2
 dec py+2
@g2: dec py+1
 lda frame
 and #15
 cmp #1
 jne @end
 lda #SFX_STEP
 jsr sfx
 jmp @end
@dn:
 lda pad
 and #P_D
 beq @sd
 WX 8
 WY 28
 jsr probe
 tax
 and #FL::SOLID
 bne @land
 inc py+1
 bne @d1
 inc py+2
@d1: WX 8
 WY 20
 jsr probe
 and #FL::CLIMB
 jne @end
 WY 28
 jsr probe
 and #FL::CLIMB
 jne @end
@land: lda #1
 sta pst
 jmp @end
@sd: ; 左右で降りる（足もとが床なら）
 lda pad
 and #P_L|P_R
 jeq @end
 WX 8
 WY 28
 jsr probe
 and #FL::SOLID
 bne @land
 lda padp
 and #P_L|P_R
 beq @end
 lda pad
 and #P_R
 beq @sl
 WX 20
 jmp @s2
@sl: WX -5
@s2: WY 26
 jsr probe
 and #FL::SOLID
 bne @end
 WY 10
 jsr probe
 and #FL::SOLID
 bne @end
 VSET vy,-$1C0          ; 小さく跳んで となりの段へ
 lda face
 bne @hl
 VSET vx,$150
 jmp @land
@hl: VSET vx,-$150
 jmp @land
@end:
 jsr digging
 jsr touch
 jmp heroanim

; はしごを足もとのマスに置けるか → 置いて C=1
tryladder:
 lda ground
 beq @no
 WX 8
 WY 20
 jsr probe
 and #FL::SOLID|FL::HURT|FL::USE
 bne @no
 cpx #K_AIR
 beq @ok
 lda kdraw,x
 cmp #5
 bne @no
@ok: jsr putladder
 sec
 rts
@no: clc
 rts
putladder:              ; cx,cy
 lda #K_LADDER
 jsr setcell1
 jsr evpush
 lda #SFX_PEG
 jmp sfx

; ---- 左右に動かす
movex:
 ldy #0
 lda vx+1
 bpl @p
 dey
@p: sty t7
 clc
 lda vx
 adc px
 sta px
 lda vx+1
 adc px+1
 sta px+1
 tya
 adc px+2
 sta px+2
 lda vx+1
 bmi @chkl
 ora vx
 beq @done
 WX 13
 jsr @wall
 beq @done
 lda t0                 ; 壁の左端に合わせる
 and #$F0
 sec
 sbc #13
 sta px+1
 lda t1
 sbc #0
 sta px+2
 jmp @stop
@chkl:
 WX 2
 jsr @wall
 beq @done
 lda t0
 and #$F0
 clc
 adc #14
 sta px+1
 lda t1
 adc #0
 sta px+2
@stop: lda #0
 sta vx
 sta vx+1
 sta px
@done: rts
@wall:
 WY 7
 jsr probe
 and #FL::SOLID
 bne @w
 WY 17
 jsr probey
 and #FL::SOLID
 bne @w
 WY 27
 jsr probey
 and #FL::SOLID
@w: rts

; ---- 上下に動かす
movey:
 lda #0
 sta ground
 ldy #0
 lda vy+1
 bpl @p
 dey
@p: clc
 lda vy
 adc py
 sta py
 lda vy+1
 adc py+1
 sta py+1
 tya
 adc py+2
 sta py+2
 lda vy+1
 bmi @up
 WX 4
 WY 28
 jsr @foot
 bne @land
 WX 11
 jsr @foot
 beq @done
@land:
 lda t2
 and #$F0
 sec
 sbc #28
 sta py+1
 lda t3
 sbc #0
 sta py+2
 lda #0
 sta vy
 sta vy+1
 sta py
 lda #1
 sta ground
@done: rts
@up: WX 4
 WY 5
 jsr probe
 and #FL::SOLID
 bne @bonk
 WX 11
 jsr probe
 and #FL::SOLID
 beq @done
@bonk:
 lda t2
 and #$F0
 clc
 adc #11
 sta py+1
 lda t3
 adc #0
 sta py+2
 lda #0
 sta vy
 sta vy+1
 rts
@foot:                  ; 固い か，上から乗れる板・はしごの上端
 jsr probe
 tax
 and #FL::SOLID
 bne @f1
 txa
 and #FL::PLAT|FL::CLIMB
 beq @f1
 lda pad                ; 下を押していれば すり抜け
 and #P_D
 bne @f0
 lda t2                 ; 足がマスの上のほうにあるときだけ
 and #15
 cmp #5
 bcs @f0
 ldy cy                 ; 上のマスも はしご なら乗らない
 dec cy
 jsr getcell
 inc cy
 lda kflag,x
 and #FL::CLIMB
 bne @f0
 lda #1
@f1: rts
@f0: lda #0
 rts

; ---------------------------------------------------------------- 掘る
digging:
 lda digt
 bne @run
 lda pad
 and #P_B
 beq @x
 lda inv
 cmp #70
 bcs @x
 ; 向き 0 横 1 下 2 上
 ldx #0
 lda pad
 and #P_D
 beq @a
 ldx #1
@a: lda pad
 and #P_U
 beq @b
 ldx #2
@b: stx digdir
 lda #0
 sta struck
 lda combo
 cmp #8
 bcc @c
 lda #7
@c: eor #$FF
 sec
 adc #17                ; 17-combo
 sta digt
 sta swing
@x: rts
@run:
 dec digt
 ; 下を掘るときは穴の真ん中へ寄る
 lda digdir
 cmp #1
 bne @nc
 lda ground
 beq @nc
 lda px+1
 and #15
 beq @nc
 cmp #8
 bcc @ml
 inc px+1
 bne @nc
 inc px+2
 bne @nc
@ml: dec px+1
@nc:
 lda struck
 bne @x
 lda swing
 lsr
 cmp digt
 bcc @x
 inc struck
 jmp strike
strike:
 lda #0
 sta t6                 ; 結果
 lda digdir
 beq @side
 cmp #1
 beq @down
 WX 8
 WY -6
 jsr probe
 jsr dighit
 jmp @res
@down:
 WX 8
 WY 32
 jsr probe
 jsr dighit
 jmp @res
@side:
 lda face
 bne @l
 WX 20
 jmp @s
@l: WX -5
@s: WY 24
 jsr probe
 jsr dighit
 lda savecx
 pha
 lda face
 bne @l2
 WX 20
 jmp @s2
@l2: WX -5
@s2: WY 8
 jsr probe
 jsr dighit
 pla
 ora savecx
 sta savecx
@res:
 jsr hitfoes
 lda savecx
 bne @y
 lda #SFX_SWISH
 jmp sfx
@y: lsr                 ; bit0 壊れた bit1 ひび bit2 かたい岩
 bcc @n1
 lda combo
 cmp #12
 bcs @m
 inc combo
@m: lda #44
 sta combot
 lda combo
 cmp #8
 bcc @m2
 lda #7
@m2: clc
 adc #SFX_DIG0
 jsr sfx
 lda hitstop
 bne @ret
 lda #2
 sta hitstop
@ret: rts
@n1: lsr
 bcc @n2
 lda #3
 sta hitstop
 lda #2
 sta shake
 lda #SFX_CRACK
 jmp sfx
@n2:
 lda #4
 sta hitstop
 lda #0
 sta combo
 lda face
 bne @l3
 WX 15
 jmp @s3
@l3: WX -4
@s3: WY 14
 lda digdir
 beq @sp
 cmp #1
 beq @sd
 WY -2
 jmp @sp
@sd: WY 26
@sp: jsr sparks
 lda digdir
 bne @nb
 ldx #>$C0              ; 岩にはじかれて少し下がる
 lda #$C0
 ldy face
 bne @bk
 ldx #>-$C0
 lda #<-$C0
@bk: sta vx
 stx vx+1
@nb: lda #SFX_CLANG
 jmp sfx

; cx,cy をひと打ち（X=種類 A=性質）→ savecx に結果
dighit:
 stx kind
 ldy #0
 sty savecx
 tay
 and #FL::DIG
 bne @d
 cpx #K_SWOFF
 beq @sw
 cpx #K_MUSH
 beq @mu
 tya
 and #FL::SOLID
 beq @r
 lda #4
 sta savecx
@r: rts
@sw: jmp hitswitch
@mu: jmp hitmush
@d:
 tya
 bmi @hard
 lda #1
 sta savecx
 jmp breakcell
@hard:                  ; 1 打目でひび，2 打目で壊れる
 lda #2
 sta savecx
 jsr crumbs
 lda #K_HCRK
 jsr setcell1
 jmp evpush
; cx,cy を壊す（kind=元の種類）
breakcell:
 lda cx
 sta lmx
 lda cy
 sta lmy
 lda #K_AIR
 jsr setcell
 jsr evpush
 jsr freed
 lda lmx
 sta cx
 lda lmy
 sta cy
 jsr crumbs
 lda kind
 cmp #K_SOFTT
 bne @g
 jmp gettreasure
@g: cmp #K_SOFTG
 bne @b
 jmp getgem
@b: cmp #K_SOFTB
 bne @h
 jmp getbat
@h: cmp #K_SOFTH
 bne @w
 jmp getheart
@w: cmp #K_WSAC
 bne @x
 jmp getwater
@x: rts

; ---- マスが空いた：上の岩・砂を起こす
freed:
 lda cy
 pha
 dec cy
 jsr getcell
 cpx #K_BOULDER
 bne @s
 jsr loosen
 jmp @e
@s: cpx #K_SAND
 bne @e
 jsr sandadd
@e: pla
 sta cy
 rts

sandadd:                ; cx,cy を崩れる列へ
 ldy #NS-1
@l: lda s_y,y
 bmi @f
 cmp cy
 bne @n
 lda s_x,y
 cmp cx
 beq @x
@n: dey
 bpl @l
@x: rts
@f: lda cx
 sta s_x,y
 lda cy
 sta s_y,y
 rts
; 1 コマに 5 つずつ見る（1 つの砂は 4 コマに 1 マス落ちる）
sandtick:
 lda #5
 sta t2
@l:
 ldx s_idx
 inx
 cpx #NS
 bcc @a
 ldx #0
@a: stx s_idx
 lda s_y,x
 bmi @n
 jsr sandone
@n: dec t2
 bne @l
 rts
sandone:
 sta cy
 lda s_x,x
 sta cx
 lda t2
 pha
 jsr getcell
 cpx #K_SAND
 beq @s
@del: ldx s_idx
 lda #$FF
 sta s_y,x
 jsr qcell9
 pla
 sta t2
 rts
@s:
 ldy #129
 lda (p0),y
 jsr @open
 beq @fall
 ; 山になる：左右の斜め下へ
 lda s_idx
 lsr
 bcs @rt
 ldy #64
 lda (p0),y
 jsr @open
 bne @del
 ldy #128
 lda (p0),y
 jsr @open
 bne @del
 ldy #<-1
 bne @mv
@rt: ldy #66
 lda (p0),y
 jsr @open
 bne @del
 ldy #130
 lda (p0),y
 jsr @open
 bne @del
 ldy #1
 bne @mv
@fall: ldy #0
@mv: sty t4
 lda #K_AIR
 jsr setcell1
 jsr evpush
 lda cy
 pha
 lda cx
 pha
 dec cy                 ; 上の砂も続く
 jsr getcell
 cpx #K_SAND
 bne @u
 jsr sandadd
 jmp @u2
@u: cpx #K_BOULDER
 bne @u2
 jsr loosen
@u2:
 pla
 clc
 adc t4
 sta cx
 pla
 clc
 adc #1
 sta cy
 lda #K_SAND
 jsr setcell1
 jsr evpush
 ldx s_idx
 lda cx
 sta s_x,x
 lda cy
 sta s_y,x
 lda frame
 and #15
 bne @q
 lda #SFX_SAND
 jsr sfx
@q: pla
 sta t2
 rts
@open:                  ; A=種類 → Z=1 なら入れる（空気・飾り・はしご）
 tay
 lda kflag,y
 and #FL::SOLID|FL::USE
 rts

; ---- 落石の予兆：cx,cy の岩をぐらつかせる
loosen:
 jsr efree
 bcs @x
 lda #ET_BOULDER
 sta e_type,y
 lda cx
 sty t5
 jsr mul16
 ldy t5
 sta e_xl,y
 txa
 sta e_xh,y
 lda cy
 jsr mul16
 ldy t5
 sta e_yl,y
 txa
 sta e_yh,y
 lda #0
 sta e_st,y
 sta e_vx,y
 sta e_vy,y
 sta e_ys,y
 lda #$FF
 sta e_src,y
 lda #46
 sta e_t,y
 lda #K_BWOB
 jsr setcell1
 lda #SFX_RUMBLE
 jsr sfx
@x: rts
efree:                  ; 空いている枠 → Y, C=0
 ldy #NE-1
@l: lda e_type,y
 beq @f
 dey
 bpl @l
 sec
 rts
@f: clc
 rts

; ---------------------------------------------------------------- 触れたもの
touch:
 WX 8
 WY 20
 jsr probe
 jsr @one
 WX 8
 WY 10
 jsr probe
 jsr @one
 ; 固い物にはまっていたら押し上げる（岩・砂に埋まったとき）
 WX 8
 WY 16
 jsr probe
 and #FL::SOLID
 beq @ok
 lda cx                 ; 埋まった所は崩す
 pha
 stx kind
 txa
 cmp #K_SAND
 bne @k
 lda #K_AIR
 jsr setcell1
@k: pla
 jsr hurt
@ok:
 ; 息
 lda liqk_lava
 bne @lv
 WY 8
 lda t2
 ldx t3
 jsr y8
 cmp liq
 bcc @dry
 inc airt
 lda airt
 and #7
 bne @ax
 lda st_air
 beq @drown
 dec st_air
 lda airt
 and #63
 bne @ax
 jmp bubble
@drown: jmp hurt
@dry: lda st_air
 cmp #100
 bcs @ax
 inc st_air
@ax: rts
@lv: WY 27
 lda t2
 ldx t3
 jsr y8
 cmp liq
 bcc @ax
 jmp hurt
@one:
 cpx #K_TORCH
 bne @o1
 jmp campfire
@o1: tay
 and #FL::HURT
 beq @p
 jmp hurt
@p: tya
 and #FL::PICK
 beq @ax
 jmp pickup

campfire:              ; ともしびの台・たいまつ：やり直しの場所になり，いのちが 1 戻る
 lda cx
 cmp startx
 bne @n
 ldy cy
 dey
 cpy starty
 beq @x
@n: lda cx
 sta startx
 ldy cy
 dey
 sty starty
 lda hp
 cmp st_hpmax
 bcs @f
 inc hp
@f: jsr cellpos
 lda #<-10
 sta t5
 lda #0
 sta t4
 sta t6
 lda #26
 sta t7
 lda #SP_GLINT
 ldx #3
 jsr fx
 lda #SFX_GLOW
 jsr sfx
 lda #MSG_CHECK
 jmp say
@x: rts

hurt:
 lda inv
 bne @x
 lda scene
 cmp #SC::PLAY
 bne @x
 lda #100
 sta inv
 VSET vy,-$240
 lda #1
 sta pst
 lda face
 beq @a
 VSET vx,$160
 jmp @b
@a: VSET vx,-$160
@b: lda #0
 sta digt
 sta combo
 lda #5
 sta hitstop
 lda #6
 sta shake
 lda #SFX_HURT
 jsr sfx
 dec hp
 bne @x
 lda #SC::OVER
 sta scene
 lda #0
 sta stimer
@x: rts

splash:
 lda inv
 pha
 WX 4
 WY 10
 lda #2
 sta t6
 lda #20
 sta t7
 lda #<-14
 sta t4
 lda #<-34
 sta t5
 lda #SP_DROP
 ldx #3
 jsr fx
 lda #14
 sta t4
 lda #SP_DROP
 ldx #3
 jsr fx
 lda #3
 sta t4
 lda #<-50
 sta t5
 lda #SP_DROP
 ldx #3
 jsr fx
 pla
 lda #SFX_SPLASH
 jmp sfx
bubble:
 WX 8
 WY 2
 lda #0
 sta t6
 sta t4
 lda #<-12
 sta t5
 lda #40
 sta t7
 lda #SP_BUBBLE
 ldx #3
 jmp fx

; ---------------------------------------------------------------- 動きの絵
.segment "CODE"
heroanim:
 lda landt
 beq @l
 dec landt
@l:
 lda inv
 cmp #80
 bcc @nh
 lda #AN_HURT
 jmp @set
@nh:
 lda digt
 beq @nd
 lda digdir
 asl
 adc #AN_WIND
 ldx struck
 jeq @set
 adc #1
 jne @set
@nd:
 lda pst
 cmp #2
 bne @nc
 lda py+1
 and #8
 beq @c1
 lda #AN_CL2
 jne @set
@c1: lda #AN_CL1
 bne @set
@nc:
 lda ground
 bne @gr
 lda inwater
 bne @swim
 lda vy+1
 bmi @up
 cmp #2
 bcs @fall
@up: lda #AN_JUMP
 bne @set
@fall: lda #AN_FALL
 bne @set
@swim: lda frame
 and #16
 beq @up
 lda #AN_W1+2
 bne @set
@gr:
 lda landt
 beq @wk
 lda vx+1
 ora vx
 bne @wk
 lda #AN_LAND
 bne @set
@wk:
 lda vx
 ora vx+1
 beq @st
 lda #0
 sta idlet
 lda px+1
 lsr
 lsr
 lsr
 and #3
 pha
 ldx panim
 clc
 adc #AN_W1
 sta panim
 cpx panim
 beq @ns
 lsr
 bcs @ns
 lda #SFX_STEP
 jsr sfx
@ns: pla
 rts
@st:
 inc idlet
 lda idlet
 cmp #200
 bcs @bk
 and #63
 cmp #32
 lda #AN_STAND
 bcc @set
 lda #AN_BREATH
 bne @set
@bk: cmp #208
 lda #AN_BLINK
 bcc @set
 lda #0
 sta idlet
 lda #AN_STAND
@set: sta panim
 rts
