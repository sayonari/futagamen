; ---------------------------------------------------------------- 仕掛け・敵・計器盤・せりふ
ET_BOULDER=1
ET_WALK=2
ET_BAT=3
ET_FISH=4
ET_FLOAT=5
ET_JUMP=6
ET_GUARD=7
ET_ARROW=8
.segment "PLAY"
; ---- 下画面へ「マスが変わった」と知らせる（cx,cy）
evpush:
 lda evh
 and #3
 tay
 lda cx
 sta evx,y
 lda cy
 sta evy,y
 tya
 pha
 jsr getcell
 pla
 tay
 lda kcls,x
 sta evc,y
 inc evh
 rts
; ---- 上キーで使う物
usecheck:
 WX 8
 WY 20
 jsr probe
 and #FL::USE
 bne @u
 clc
 rts
@u:
 lda padp
 and #P_U
 beq @c
 cpx #K_VALVE
 beq @valve
 cpx #K_VALVEON
 beq @valve
 cpx #K_RELIC
 beq @relic
 cpx #K_EXIT0
 beq @exit
 cpx #K_EXIT0+1
 beq @exit
 cpx #K_SIGN
 bne @c
 lda layer              ; 立て札は 1 層に 1 つ
 clc
 adc #MSG_SIGN
 jsr say
@c: sec
 rts
@valve:
 jsr findvalve
 jsr valve
 sec
 rts
@relic:
 jsr getrelic
 sec
 rts
@exit:
 ldx layer
 lda st_relic
 and bit6,x
 bne @go
 lda #MSG_NEED
 jsr say
 sec
 rts
@go: lda #SC::TRANS
 sta scene
 lda #0
 sta stimer
 lda #SFX_LIFT
 jsr sfx
 sec
 rts
bit6: .byte 1,2,4,8,16,32,64,128
.segment "BSS"
ovx: .res 1
ovy: .res 1
doork: .res 1
.segment "PLAY"
; ---- 水門 0..2 （cx,cy から番号を引く）
findvalve:
 ldy #2
@l: lda valx,y
 cmp cx
 bne @n
 lda valy,y
 cmp cy
 beq @x
@n: dey
 bne @l
@x: tya
 rts
valve:                  ; A=番号
 tay
 cpy nvalve
 bcs @x
 lda st_valve
 eor bit6,y
 sta st_valve
 lda valx,y
 sta cx
 lda valy,y
 sta cy
 jsr getcell
 txa
 eor #K_VALVE^K_VALVEON
 jsr setcell1
 jsr evpush
 lda #SFX_VALVE
 jsr sfx
 ldx st_valve
 lda vlevel,x
 sta liqt
 lda #1
 sta shake
@x: rts
; ---- スイッチ（つるはしで叩く／もぐらが押す）
hitswitch:
 lda #2
 sta savecx
 lda #K_SWON
 jsr setcell1
 jsr evpush
 lda #SFX_SWITCH
 jsr sfx
 ; 何番のとびらか
 ldy #3
@l: lda swx,y
 cmp cx
 bne @n
 lda swy,y
 cmp cy
 beq @f
@n: dey
 bne @l
@f:
 lda st_goal
 ora bit6,y
 sta st_goal
 ; そのとびらのマスを全部消す
opendoor:               ; Y=番号
 tya
 clc
 adc #K_DOOR0
 sta doork
 ldy #0
@d: lda doorx,y
 bmi @e
 sta cx
 lda doory,y
 sta cy
 tya
 pha
 jsr getcell
 txa
 cmp doork
 bne @s
 lda #K_AIR
 jsr setcell
 jsr evpush
 tya
 jsr cellpos
 lda #<-6
 sta t5
 lda #0
 sta t4
 jsr dust
@s: pla
 tay
 iny
 cpy #16
 bne @d
@e: lda #14
 sta shake
 lda #SFX_DOOR
 jmp sfx
; ---- 光るキノコ
hitmush:
 lda #2
 sta savecx
 lda #K_MUSHON
 jsr setcell1
 jsr evpush
 lda #SFX_GLOW
 jsr sfx
 lda dark
 beq @x
 ; 光の控えに丸を書く
 lda cx
 sta lqx
 lda cy
 sta lqy
 jsr lampmark
 lda #6
 sta lqr
 lda #1
 sta lqi
@x: rts

; ---------------------------------------------------------------- 明かり
.segment "BSS"
lqx: .res 1
lqy: .res 1
lqr: .res 1             ; 半径
lqi: .res 1             ; 0=なし，1.. 段
hcx: .res 1
hcy: .res 1
nvalve: .res 1
valx: .res 3
valy: .res 3
vlevel: .res 8
swx: .res 4
swy: .res 4
doorx: .res 16
doory: .res 16
liqk_lava: .res 1
lrow: .res 2
theme: .res 1
param_song: .res 1
.segment "CODE"
; cx,cy の明るさ → A 0 明るい 1 うす暗い 2 真っ暗
lightat:
 lda cx
 sec
 sbc hcx
 bcs @a
 eor #$FF
 adc #1
@a: cmp #8
 bcs @map
 sta t6
 lda cy
 sec
 sbc hcy
 bcs @b
 eor #$FF
 adc #1
@b: cmp #8
 bcs @map
 asl
 asl
 asl
 ora t6
 ldx lampr
 beq @l0
 dex
 beq @l1
 tax
 lda ltab2,x
 jmp @c
@l0: tax
 lda ltab0,x
 jmp @c
@l1: tax
 lda ltab1,x
@c: beq @r
 sta t6
 bne @m
@map: lda #2
 sta t6
@m:                     ; 光るキノコの控え（2 ビット：0 暗 1 薄 2 明）
 jsr lmaddr
 jsr lmget
 eor #3                 ; 0→3 1→2 2→1
 sec
 sbc #1
 cmp #3
 bcc @o
 lda #2
@o: cmp t6
 bcc @r
 lda t6
@r: rts
; 控えの番地：n = cy*16 + cx/4 → p2, 位置 x=cx&3
lmaddr:
 lda cy
 lsr
 lsr
 lsr
 lsr
 clc
 adc #>lmap
 sta p2+1
 lda cy
 asl
 asl
 asl
 asl
 sta p2
 lda cx
 lsr
 lsr
 clc
 adc p2
 adc #<lmap
 sta p2
 bcc @a
 inc p2+1
@a: lda cx
 and #3
 tax
 rts
lmget:
 ldy #0
 lda (p2),y
 cpx #0
 beq @z
@l: lsr
 lsr
 dex
 bne @l
@z: and #3
 rts
; lqx,lqy を中心に明かりの控えを書く
lampmark:
 lda #<-3
 sta t2
@y:
 lda #<-3
 sta t3
@x:
 lda lqx
 clc
 adc t3
 cmp #64
 bcs @n
 sta cx
 lda lqy
 clc
 adc t2
 cmp #48
 bcs @n
 sta cy
 lda t2
 bpl @a
 eor #$FF
 clc
 adc #1
@a: asl
 asl
 sta t6
 lda t3
 bpl @b
 eor #$FF
 clc
 adc #1
@b: ora t6
 tax
 lda mlt,x
 beq @n
 sta t6
 jsr lmaddr
 stx t7
 jsr lmget
 cmp t6
 bcs @n
 ldx t7
 lda amask,x
 and (p2),y
 sta (p2),y
 ldx t7
 lda t6
@s: cpx #0
 beq @w
 asl
 asl
 dex
 bpl @s
@w: ora (p2),y
 sta (p2),y
@n: inc t3
 lda t3
 cmp #4
 bne @x
 inc t2
 lda t2
 cmp #4
 bne @y
 rts
mlt: .byte 2,2,2,1, 2,2,2,1, 2,2,1,0, 1,1,0,0
ltab0: ; 小さなランプ
 .byte 0,0,1,2,2,2,2,2, 0,0,1,2,2,2,2,2, 1,1,2,2,2,2,2,2
 .res 40,2
ltab1:
 .byte 0,0,0,0,1,1,2,2, 0,0,0,0,1,1,2,2, 0,0,0,0,1,2,2,2, 0,0,0,1,1,2,2,2, 1,1,1,1,2,2,2,2, 1,1,2,2,2,2,2,2
 .res 16,2
ltab2: ; 音波のひらめき
 .byte 1,1,1,1,1,1,1,2, 1,1,1,1,1,1,1,2, 1,1,1,1,1,1,1,2, 1,1,1,1,1,1,2,2, 1,1,1,1,1,1,2,2, 1,1,1,1,1,2,2,2, 1,1,1,1,2,2,2,2, 2,2,2,2,2,2,2,2
lighttick:
 lda dark
 bne @go
 rts
@go:
 ldy #$0C               ; 下のほうは縁も見えない まっくらやみ
 lda py+1
 cmp #<(26*16)
 lda py+2
 sbc #>(26*16)
 bcc @dk
 lda st_ping
 bne @dk
 ldy #$0F
@dk: cpy pal+11
 beq @same
 sty pal+11
 lda bgfade
 bne @same
 jmp fadepal
@same:
 lda strip              ; 帯を送るコマは休む
 ora vqn
 ora ncell
 beq @ok
 rts
@ok:
 lda lqi
 bne @run
 ; 主人公のマスが変わった？
 WX 8
 WY 16
 jsr probe
 lda cx
 cmp hcx
 bne @mv
 lda cy
 cmp hcy
 bne @mv
 rts
@mv: ldx lampr
 lda lrad,x
 ldy hcx                ; 音波の後始末は広く塗り直す
 cpy #255
 bne @m1
 lda #8
@m1: sta lqr
 lda cx
 sta hcx
 sta lqx
 lda cy
 sta hcy
 sta lqy
 lda #1
 sta lqi
@run:                   ; 段 lqi : 0,-2,+2,-4,+4.. の 2 行ぶん
 ldx lqi
 dex
 lda lqy
 and #$FE
 clc
 adc lofs,x
 sta t2                 ; 上の行
 inx
 inx
 stx lqi
 lda lofs-1,x
 bpl @c
 eor #$FF
 clc
 adc #1
@c: cmp lqr
 bcc @more
 beq @more
 lda #0
 sta lqi
@more:
 lda t2
 cmp #48
 bcs @x
 sec
 sbc loadtop
 cmp #15
 bcc @do
 lda t2
 clc
 adc #1
 sec
 sbc loadtop
 cmp #15
 bcc @do
@x: rts
@do:
 lda t2
 sta cy
 jsr @row
 lda t2
 clc
 adc #1
 sta cy
 jsr @row
 ; 送る
 ldx cy
 lda mod15,x
 lsr
 sta t3
 lda #0
 jsr @send
 lda #4
 jsr @send
 lda cy                 ; 15 行の輪の切れ目では 2 行が別の段になる
 tax
 lda mod15,x
 bne @x
 lda #7
 sta t3
 lda #0
 jsr @send
 lda #4
@send:                  ; A=面(0/4)  t3=段
 sta t4
 ora #$23
 sta t0
 lda t3
 asl
 asl
 asl
 ora #$C0
 sta t1
 jsr @pk
 lda t3
 cmp #7
 beq @x
 lda t0
 ora #8
 sta t0
@pk:
 lda #8
 jsr vqopen
 lda t3
 asl
 asl
 asl
 asl
 ldy t4
 beq @p0
 ora #8
@p0: tay
 lda t0
 and #8
 beq @n6
 lda t3
 cmp #6
 bne @n6
 lda #8
 sta t5
@l6: lda attrs,y
 and #$0F
 ora #$F0
 sta vq,x
 inx
 iny
 dec t5
 bne @l6
 jmp vqclose
@n6: lda #8
 sta t5
@l: lda attrs,y
 sta vq,x
 inx
 iny
 dec t5
 bne @l
 jmp vqclose
@row:
 lda cy
 sec
 sbc loadtop
 cmp #15
 bcs @rx
 lda lqx
 sec
 sbc lqr
 sec
 sbc #1
 bcs @r1
 lda #0
@r1: sta cx
 lda lqr
 asl
 clc
 adc #3
 sta t3
@rl:
 lda cx
 sec
 sbc loadleft
 cmp #19
 bcs @rn
 jsr getcell
 lda kpal,x
 cmp #3
 beq @rn
 jsr lightat
 sta mpal
 lda cx
 and #31
 sta t4
 ldx cy
 lda mod15,x
 sta t5
 jsr setattr
@rn: inc cx
 lda cx
 cmp #64
 bcs @rx
 dec t3
 bne @rl
@rx: rts
lrad: .byte 4,6,8
lofs: .byte 0,<-2,2,<-4,4,<-6,6,<-8,8,<-10,10

; ---------------------------------------------------------------- 水面
.segment "PLAY"
liqtick:
 lda liq
 cmp liqt
 beq @x
 lda lrow
 and lrow+1
 cmp #$FF
 bne @x
 inc liqrow
 lda liqrow
 cmp liqspd
 bcc @x
 lda #0
 sta liqrow
 lda liq
 lsr
 sta lrow
 lda liq
 cmp liqt
 bcc @dn
 dec liq
 lda liq
 lsr
 sta lrow+1
 jmp @s
@dn: inc liq
 lda liq
 lsr
 sta lrow+1
@s: cmp lrow
 bne @x
 lda #$FF
 sta lrow
@x: rts
liqdraw:                ; 帯の仕事が空いていれば 1 行描き直す
 lda strip
 bne @x
 ldx #1
@l: lda lrow,x
 bmi @n
 tay
 lda #$FF
 sta lrow,x
 tya
 sec
 sbc loadtop
 cmp #15
 bcs @n
 tya
 tax
 jmp preprow
@n: dex
 bpl @l
@x: rts

; ---------------------------------------------------------------- 拾い物
getgem:
 lda #10
 jsr addval
 lda #SFX_GEM
 jsr sfx
 lda #SP_GEM
popup:                  ; A=絵．マスから飛び出す
 pha
 jsr cellpos
 lda #0
 sta t4
 lda #3
 sta t6
 lda #<-46
 sta t5
 lda #30
 sta t7
 pla
 ldx #3
 jmp fx
getbat:
 lda st_bat
 clc
 adc #30
 cmp #100
 bcc @a
 lda #100
@a: sta st_bat
 lda #SFX_BAT
 jsr sfx
 lda #SP_BAT
 bne popup
getheart:
 lda hp
 cmp st_hpmax
 bcs @a
 inc hp
@a: lda #SFX_HEART
 jsr sfx
 lda #SP_HEART
 bne popup
getwater:               ; 水ぶくろ：熱が下がる
 lda #0
 sta st_heat
 lda #SFX_SPLASH
 jsr sfx
 jsr cellpos
 lda #2
 sta t6
 lda #26
 sta t7
 ldy #3
@l: tya
 pha
 lda crvx,y
 sta t4
 lda crvy,y
 sta t5
 lda #SP_DROP
 ldx #3
 jsr fx
 pla
 tay
 dey
 bpl @l
 rts
pickup: rts
addval:
 clc
 adc st_val
 sta st_val
 bcc @x
 inc st_val+1
@x: rts

; ---- 宝：cx,cy から番号を引いて 発見の場面へ
gettreasure:
 ldy #5
@l: lda trx,y
 cmp cx
 bne @n
 lda try,y
 cmp cy
 beq @f
@n: dey
 bne @l
@f:
 lda st_got
 ora bit6,y
 sta st_got
 lda layer
 asl
 sta t0
 asl
 clc
 adc t0
 sty t0
 adc t0
 sta st_last
 tax
 lda cat,x
 bne @a
 lda #1
 sta cat,x
 inc st_total
@a: lda #50
 jsr addval
 lda #14
 sta hitstop
found_go:
 lda #SC::FOUND
 sta scene
 lda #0
 sta stimer
 sta digt
 lda #1
 sta st_fst
 rts
getrelic:
 lda #K_PEDEST
 jsr setcell1
 jsr evpush
 ldx layer
 lda st_relic
 ora bit6,x
 sta st_relic
 txa
 clc
 adc #36
 sta st_last
 jsr relic_event
 jmp found_go

; ---------------------------------------------------------------- 敵
; つるはしの先に当たったか
hitfoes:
 WX 0
 WY 6
 lda digdir
 beq @s
 cmp #1
 beq @d
 WY -8
 jmp @c
@d: WY 22
 jmp @c
@s: lda face
 bne @l
 WX 13
 jmp @c
@l: WX -13
@c:
 lda #16
 sta ovx
 lda #20
 sta ovy
 ldx #NE-1
@n: lda e_type,x
 cmp #2
 bcc @x
 cmp #ET_ARROW          ; 飛んでいる矢は たたき落とせる
 bne @ov
 lda e_st,x
 beq @x
@ov: jsr overlap
 bcs @x
 lda e_type,x
 cmp #ET_GUARD
 beq @clang
 cmp #ET_ARROW
 beq @arw
 jsr killfoe
 lda savecx
 ora #2
 sta savecx
@x: dex
 bpl @n
 rts
@arw: lda #60           ; 次のコマで口へ戻る
 sta e_t,x
@clang: lda #4
 sta savecx
 bne @x
; t0..t3 の 16x16 と敵 X が重なるか → C=0 重なる
overlap:                ; ovx=横の幅 ovy=縦の幅
 lda e_xl,x
 sec
 sbc t0
 tay
 lda e_xh,x
 sbc t1
 beq @xp
 cmp #$FF
 bne @no
 tya
 clc
 adc ovx
 bcs @y
 bcc @no
@xp: cpy ovx
 bcs @no
@y: lda e_yl,x
 sec
 sbc t2
 tay
 lda e_yh,x
 sbc t3
 beq @yp
 cmp #$FF
 bne @no
 tya
 clc
 adc #14
 bcc @no
 clc
 rts
@yp: cpy ovy
 rts
@no: sec
 rts
epos:                   ; 敵 X の位置を t0..t3
 lda e_xl,x
 sta t0
 lda e_xh,x
 sta t1
 lda e_yl,x
 sta t2
 lda e_yh,x
 sta t3
 rts
killfoe:
 stx savecy
 jsr epos
 lda #0
 sta e_type,x
 lda e_src,x
 bmi @n
 tay
 lda #$80
 sta elist+3,y
@n:
 lda t0
 clc
 adc #4
 sta t0
 lda #3
 sta t6
 lda #24
 sta t7
 ldy #3
@l: tya
 pha
 lda crvx,y
 sta t4
 lda crvy,y
 sta t5
 lda #SP_STAR
 ldx #3
 jsr fx
 pla
 tay
 dey
 bpl @l
 lda #5
 jsr addval
 lda #SFX_KILL
 jsr sfx
 lda #4
 sta hitstop
 ldx savecy
 rts

; 1 コマに 2 つ，置き場所の表を見て 近い敵を出す
spawn:
 jsr @one
@one:
 lda eptr
 clc
 adc #4
 and #127
 sta eptr
 tay
 lda elist,y
 beq @x
 lda elist+3,y
 bne @x
 lda elist+1,y
 sec
 sbc loadleft
 cmp #19
 bcs @x
 lda elist+2,y
 sec
 sbc loadtop
 cmp #15
 bcs @x
 sty t5
 jsr efree
 bcs @x
 sty t4
 ldx t5
 lda #1
 sta elist+3,x
 lda elist,x
 sta e_type,y
 txa
 sta e_src,y
 lda elist+1,x
 jsr mul16
 ldy t4
 sta e_xl,y
 txa
 sta e_xh,y
 ldx t5
 lda elist+2,x
 jsr mul16
 ldy t4
 sta e_yl,y
 txa
 sta e_yh,y
 lda #0
 sta e_st,y
 sta e_t,y
 sta e_vy,y
 sta e_xs,y
 sta e_ys,y
 sta e_fl,y
 lda #<-7
 sta e_vx,y
@x: rts

emove:                  ; 敵 X を速さぶん動かす
 lda e_vx,x
 jsr s16
 clc
 lda e_xs,x
 adc t0
 sta e_xs,x
 lda e_xl,x
 adc t1
 sta e_xl,x
 lda e_xh,x
 adc t2
 sta e_xh,x
 lda e_vy,x
 jsr s16
 clc
 lda e_ys,x
 adc t0
 sta e_ys,x
 lda e_yl,x
 adc t1
 sta e_yl,x
 lda e_yh,x
 adc t2
 sta e_yh,x
 rts
; 敵 X の (A,Y) ずれた点の性質
eprobe:
 stx savecy
 clc
 adc e_xl,x
 sta t0
 lda e_xh,x
 adc #0
 sta t1
 tya
 clc
 adc e_yl,x
 sta t2
 lda e_yh,x
 adc #0
 sta t3
 jsr probe
 stx t4
 ldx savecy
 tay
 and #FL::SOLID
 rts

entities:
 ldx #NE-1
@l: stx savecx
 lda e_type,x
 beq @n
 jsr @do
 ldx savecx
 lda e_type,x
 beq @n
 cmp #ET_BOULDER
 beq @n
 ; 遠くへ行ったら消す
 lda e_xl,x
 sec
 sbc camx
 lda e_xh,x
 sbc camx+1
 clc
 adc #1
 cmp #3
 bcs @far
 lda e_yl,x
 sec
 sbc camy
 lda e_yh,x
 sbc camy+1
 clc
 adc #1
 cmp #3
 bcs @far
 ; 主人公に触れたか
 lda e_type,x
 cmp #ET_GUARD
 bne @aw
 lda e_t,x              ; 眠っている番人は ただの石
 beq @n
 bne @aw2
@aw: cmp #ET_ARROW
 bne @aw2
 lda e_st,x             ; 飛んでいない矢（壁の口）は痛くない
 beq @n
@aw2: lda #10
 sta ovx
 lda #17
 sta ovy
 lda px+1
 sta t0
 lda px+2
 sta t1
 WY 8
 jsr overlap
 bcs @n
 jsr hurt
@n: ldx savecx
 dex
 bpl @l
 rts
@far:
 ldy e_src,x
 bmi @f2
 lda #0
 sta elist+3,y
@f2: lda #0
 sta e_type,x
 beq @n
@do:
 asl
 tay
 lda etab-2,y
 sta pc
 lda etab-1,y
 sta pc+1
 jmp (pc)
etab: .word boulder,walk,bat,fish,float,jumper,guard,arrow

boulder:
 lda e_t,x
 beq @fall
 dec e_t,x
 bne @w
 ; 落ち始め：マスを空ける
 jsr @cell
 lda #K_AIR
 jsr setcell1
 jsr evpush
 jsr freed
 lda #SFX_FALL
 jmp sfx
@w: lda frame
 and #7
 bne @x
 jsr epos
 lda t0
 clc
 adc #4
 sta t0
 lda t2
 clc
 adc #10
 sta t2
 bcc @w2
 inc t3
@w2: jsr rand
 and #15
 sbc #8
 sta t4
 jmp dust
@x: rts
@cell:
 jsr epos
 lda t0
 clc
 adc #8
 sta t0
 lda t2
 clc
 adc #8
 sta t2
 bcc @c1
 inc t3
@c1: jsr probe
 rts
@fall:
 lda e_vy,x
 cmp #64
 bcs @m
 adc #3
 sta e_vy,x
@m: lda #0
 sta e_vx,x
 jsr emove
 ; 主人公に当たる
 lda #12
 sta ovx
 lda #17
 sta ovy
 lda px+1
 sta t0
 lda px+2
 sta t1
 WY 4
 jsr overlap
 bcs @nh
 jsr hurt
 ldx savecx
@nh:
 lda #8
 ldy #16
 jsr eprobe
 beq @x
 ; 着地：マスに戻る
 lda t2
 and #$F0
 sec
 sbc #16
 sta e_yl,x
 lda t3
 sbc #0
 sta e_yh,x
 lda e_vy,x
 pha
 jsr @cell
 ldx savecx
 lda #0
 sta e_type,x
 pla
 cmp #58
 bcs @smash
 lda #K_BOULDER
 jsr setcell1
 jsr evpush
 jmp @th
@smash: jsr crumbs
@th: lda #10
 sta shake
 lda #SFX_THUD
 jmp sfx

walk:                   ; 地面を歩き，壁と崖で向きを変える
 lda e_vy,x             ; 落ちる
 bne @f
 jsr emove
 ldx savecx
 lda e_vx,x
 bmi @l
 lda #15
 bne @c
@l: lda #0
@c: ldy #8
 jsr eprobe
 bne @turn
 lda e_vx,x
 bmi @l2
 lda #12
 bne @c2
@l2: lda #4
@c2: ldy #17
 jsr eprobe
 bne @x
 lda #8
 ldy #17
 jsr eprobe
 bne @turn
 lda #16
 sta e_vy,x
@x: rts
@turn: lda e_vx,x
 eor #$FF
 clc
 adc #1
 sta e_vx,x
 rts
@f: lda e_vy,x
 cmp #56
 bcs @f1
 adc #3
 sta e_vy,x
@f1: lda e_vx,x
 pha
 lda #0
 sta e_vx,x
 jsr emove
 pla
 ldx savecx
 sta e_vx,x
 lda #8
 ldy #16
 jsr eprobe
 beq @x
 lda t2
 and #$F0
 sec
 sbc #16
 sta e_yl,x
 lda t3
 sbc #0
 sta e_yh,x
 lda #0
 sta e_vy,x
 rts

herodx:                 ; |主人公-敵| の横（255 で頭打ち），向き t5=1 なら主人公は左
 lda #0
 sta t5
 lda px+1
 sec
 sbc e_xl,x
 sta t4
 lda px+2
 sbc e_xh,x
 bpl @a
 inc t5
 lda #0
 sec
 sbc t4
 sta t4
 lda e_xl,x
 sec
 sbc px+1
 lda e_xh,x
 sbc px+2
@a: beq @b
 lda #255
 rts
@b: lda t4
 rts
bat:
 lda e_st,x
 bne @fly
 jsr herodx
 cmp #60
 bcs @x
 lda #1
 sta e_st,x
 lda #22
 sta e_vy,x
 lda t5
 beq @r
 lda #<-14
 bne @s
@r: lda #14
@s: sta e_vx,x
 lda #SFX_BATF
 jmp sfx
@fly:
 inc e_t,x
 lda e_vy,x
 sec
 sbc #1
 cmp #<-20
 bne @a
 lda #20
@a: ldy e_t,x
 cpy #1
 beq @b
 sta e_vy,x
@b: jsr emove
 ldx savecx
 lda e_vx,x
 bmi @l
 lda #15
 bne @c
@l: lda #0
@c: ldy #8
 jsr eprobe
 beq @v
 lda e_vx,x
 eor #$FF
 clc
 adc #1
 sta e_vx,x
@v: lda #8
 ldy #2
 jsr eprobe
 beq @w
 lda #14
 sta e_vy,x
 rts
@w: lda #8
 ldy #15
 jsr eprobe
 beq @x
 lda #<-18
 sta e_vy,x
@x: rts

fish:                   ; 水の中を行き来．水がなければ跳ねる
 lda e_yl,x
 sta t2
 lda e_yh,x
 lsr
 ror t2
 lsr
 ror t2
 lsr
 ror t2
 lda t2
 cmp liq
 bcs @in
 lda e_vy,x             ; 水の外：落ちる
 clc
 adc #2
 cmp #48
 bcs @o
 sta e_vy,x
@o: lda #8
 ldy #16
 jsr eprobe
 beq @mv
 lda #<-20
 sta e_vy,x
@mv: jsr emove
 rts
@in: lda frame
 and #31
 cmp #16
 lda #3
 bcc @u
 lda #<-3
@u: sta e_vy,x
 jsr emove
 ldx savecx
 lda e_vx,x
 bmi @l
 lda #17
 bne @c
@l: lda #0
@c: ldy #8
 jsr eprobe
 beq @x
 lda e_vx,x
 eor #$FF
 clc
 adc #1
 sta e_vx,x
@x: rts

float:                  ; ゆっくり追ってくる胞子
 lda frame
 and #15
 bne @m
 jsr herodx
 lda t5
 beq @r
 dec e_vx,x
 dec e_vx,x
@r: inc e_vx,x
 lda e_vx,x
 cmp #8
 bne @k
 dec e_vx,x
@k: cmp #<-8
 bne @k2
 inc e_vx,x
@k2:
 lda py+1
 sec
 sbc e_yl,x
 lda py+2
 sbc e_yh,x
 bmi @up
 inc e_vy,x
 inc e_vy,x
@up: dec e_vy,x
 lda e_vy,x
 cmp #7
 bne @j
 dec e_vy,x
@j: cmp #<-7
 bne @m
 inc e_vy,x
@m: jsr emove
 rts

jumper:                 ; 溶岩から跳び上がる火の玉
 lda e_st,x
 bne @fly
 inc e_t,x
 lda e_t,x
 cmp #70
 bcc @x
 lda #0
 sta e_t,x
 lda e_yl,x
 sta e_fl,x
 inc e_st,x
 lda #<-62
 sta e_vy,x
 lda #0
 sta e_vx,x
 lda #SFX_FIRE
 jmp sfx
@fly:
 lda e_vy,x
 clc
 adc #1
 cmp #62
 beq @end
 sta e_vy,x
 jmp emove
@end: lda #0
 sta e_st,x
 sta e_vy,x
 lda e_fl,x
 sta e_yl,x
@x: rts

guard:                  ; 石の番人：主人公が掘っている間だけ動く
 lda digt
 bne @go
 lda e_t,x
 beq @x
 dec e_t,x
 jmp @mv
@go: lda #20
 sta e_t,x
 jsr herodx
 lda t5
 beq @r
 lda #<-12
 bne @s
@r: lda #12
@s: sta e_vx,x
@mv: lda e_vx,x
 bmi @l
 lda #15
 bne @c
@l: lda #0
@c: ldy #8
 jsr eprobe
 bne @x
 lda #8
 ldy #17
 jsr eprobe
 beq @x
 jsr emove
@x: rts

arrow:                  ; 壁の口から矢．主人公と高さが合うと，口が光ってから撃つ（e_t 0..95 休み 96 待ち 128..151 予告）
 lda e_st,x
 jne @fly
 lda e_t,x
 bmi @aim
 cmp #96
 bcs @look
 inc e_t,x
@x0: rts
@look:
 lda py+1
 sec
 sbc e_yl,x
 clc
 adc #24
 cmp #40
 bcs @x0
 jsr herodx
 cmp #140
 bcs @x0
 lda #128
 sta e_t,x
 lda #SFX_GLOW
 jmp sfx
@aim: inc e_t,x
 cmp #151
 bcs @fire
 and #7
 bne @x
 jsr epos
 lda t0
 clc
 adc #4
 sta t0
 lda #0
 sta t4
 sta t5
 sta t6
 lda #8
 sta t7
 lda #SP_GLINT
 ldx #3
 jmp fx
@fire:
 jsr herodx
 lda #0
 sta e_t,x
 lda e_xl,x
 sta e_fl,x
 inc e_st,x
 lda t5
 beq @r
 lda #<-38
 bne @s
@r: lda #38
@s: sta e_vx,x
 lda #SFX_ARROW
 jmp sfx
@fly: jsr emove
 ldx savecx
 inc e_t,x
 lda e_t,x
 cmp #6
 bcc @x
 lda #8
 ldy #8
 jsr eprobe
 bne @end
 lda e_t,x
 cmp #60
 bcc @x
@end: lda e_src,x        ; 元の口へ戻る
 tay
 lda elist+1,y
 jsr mul16
 stx t4
 ldx savecx
 sta e_xl,x
 lda t4
 sta e_xh,x
 lda #0
 sta e_st,x
 sta e_t,x
@x: rts

drawents:
 ldx #NE-1
@l: lda e_type,x
 beq @n
 stx savecy
 jsr epos
 lda e_type,x
 cmp #ET_BOULDER
 bne @e
 lda e_t,x
 beq @b0
 and #2
 beq @b0
 inc t0
@b0: lda #SP_BOULDER
 ldx #2
 jsr spr16
 jmp @m
@e:
 cmp #ET_ARROW
 bne @nr
 ldy e_st,x
 beq @m
@nr: cmp #ET_JUMP
 bne @n1
 ldy e_st,x
 beq @m
@n1:
 tay
 lda e_vx,x
 asl
 lda #0
 bcs @f
 lda #$40
@f: ora epl,y
 pha
 lda e_st,x             ; こうもりは止まっているとき別の絵
 cpy #ET_BAT
 bne @g
 cmp #0
 bne @g
 lda esp,y
 clc
 adc #4
 bne @d
@g: cpy #ET_GUARD       ; 眠っている番人は動かない絵
 bne @g1
 lda e_t,x
 beq @g2
@g1: lda frame
 lsr
 lsr
 lsr
 and #1
 asl
@g2: clc
 adc esp,y
@d: tay
 pla
 tax
 tya
 jsr spr16
@m: ldx savecy
@n: dex
 bpl @l
 rts
esp: .byte 0,0,SP_FOEA,SP_FOEB,SP_FOEB,SP_FOEA,SP_FOEB,SP_FOEA,SP_FOEB
epl: .byte 0,2,2,2,2,2,2,2,2
