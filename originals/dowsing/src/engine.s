; ---------------------------------------------------------------- エンジン
.segment "BSS"
vq: .res 96
cj_hi: .res 8
cj_lo: .res 8
cj_t0: .res 8
cj_t1: .res 8
cj_t2: .res 8
cj_t3: .res 8
cj_ah: .res 8
cj_al: .res 8
cj_av: .res 8
cj_dup: .res 8
seg_n: .res 6
seg_hi: .res 6
seg_lo: .res 6
seg_src: .res 6
segc: .res 1
sslot: .res 1           ; 帯の行/列の置き場所
loadtop: .res 1
loadleft: .res 1
cqh: .res 1
cqt: .res 1
pal: .res 32            ; もとの色
palbuf: .res 32         ; 暗さを掛けた後
bgfade: .res 1
spfade: .res 1
lagc: .res 2
ovrc: .res 1
shake: .res 1
keepirq: .res 1
split_t: .res 1
.segment "WRAM"
mapguard: .res 64
map: .res 64*48
mapguard2: .res 64
kt0: .res 64
kt1: .res 64
kt2: .res 64
kt3: .res 64
kpal: .res 64
kflag: .res 64
kdraw: .res 64
kcls: .res 64
kconE: .res 64
kconR: .res 64
kcons: .res 64
attrs: .res 128
rowbuf: .res 80
colbuf: .res 64
cqx: .res 64
cqy: .res 64
lmap: .res 768
.segment "CODE"
rowlo: .repeat 50,i
 .byte <(map-65+i*64)
.endrep
rowhi: .repeat 50,i
 .byte >(map-65+i*64)
.endrep
mod15: .repeat 64,i
 .byte i .mod 15
.endrep
shl4: .repeat 16,i
 .byte i*16
.endrep
slotlo: .repeat 15,i
 .byte <($2000+i*64)
.endrep
slothi: .repeat 15,i
 .byte >($2000+i*64)
.endrep
amask: .byte $FC,$F3,$CF,$3F
apal: .byte 0,0,0,0, 1,4,16,64, 2,8,32,128, 3,12,48,192
var8b: .byte 3,2,1,4,3,2,1,0
edgeofs: .byte 0,0,4,8,12

setbanks:               ; bank8, banka を反映
 lda #$80|6
 sta bsel
 sta $8000
 lda bank8
 sta $8001
 lda #$80|7
 sta bsel
 sta $8000
 lda banka
 sta $8001
 rts

reset:
 sei
 cld
 ldx #$40
 stx $4017
 ldx #$FF
 txs
 inx
 stx $2000
 stx $2001
 stx $4010
 stx $E000
 lda #$80
 sta $A001              ; WRAM 有効
@w1: bit $2002
 bpl @w1
 txa
@clr: sta $00,x
 sta $0300,x
 sta $0400,x
 sta $0500,x
 sta $0600,x
 sta $0700,x
 inx
 bne @clr
 lda #$FF
@oc: sta $0200,x
 inx
 bne @oc
@w2: bit $2002
 bpl @w2
 lda #$0F
 sta $4015
 lda #1
 sta $A000
 lda #BANK_SCEN
 sta banka
 jsr setbanks
 lda #$5A
 sta seed
 lda #$C3
 sta seed+1
 jmp main

; ---- 画面を消して／点けて
scroff:
 lda #0
 sta mask
 sta splitmode
 sta strip
 sta ncell
 sta vqn
 sta cqh
 sta cqt
 lda #1
 sta vready
 jsr waitv
 lda #0
 sta $2000
 sta $2001
 sta $E000
 rts
scron:
 cli
 lda #$1E
 sta mask
 bit $2002
 lda #$A0
 sta $2000
 rts
waitv:                  ; 次の NMI まで待つ
 lda $2000
 lda #$A0
 sta $2000
 lda vcount
@a: cmp vcount
 beq @a
 rts

; ---- NMI
nmi:
 pha
 txa
 pha
 tya
 pha
 inc vcount
 lda vready
 bne @go
 lda mask
 beq @j
 inc lagc
 bne @j
 inc lagc+1
@j: jmp @noupd
@go:
 lda #0
 sta $2003
 lda #2
 sta $4014
 lda paldirty
 beq @nopal
 jsr nmi_pal
 jmp @done
@nopal:                 ; 重い転送は同じコマに重ねない（残りは次のコマへ）
 lda vqn
 beq @novq
 jsr nmi_vq
 lda strip
 bne @done
 lda ncell
 beq @done
 cmp #3
 bcs @done
 bcc @cells
@novq:
 lda strip
 beq @c0
 jsr nmi_strip
 lda ncell
 cmp #2
 bcs @done
@c0: lda ncell
 beq @done
@cells:
 jsr nmi_cells
@done:
 ldx #5
@cc: lda n_chr,x
 sta c_chr,x
 dex
 bpl @cc
 lda n_sx
 sta c_sx
 lda n_sy
 sta c_sy
 lda n_nt
 sta c_nt
 lda #0
 sta vready
@noupd:
 jsr nmi_chr
 bit $2002
 bmi @intime
 lda mask               ; 帰線の時間を超えた（試験で数える）
 beq @intime
 inc ovrc
@intime:
 lda mask
 sta $2001
 lda c_sx
 sta $2005
 lda c_sy
 sta $2005
 lda c_nt
 ora #$A0
 sta $2000
 ; 分割
 lda #0
 sta irqn
 sta $E000
 lda splitmode
 beq @noirq
 cmp #2
 beq @ti
 lda #PF_H-1
 bne @set
@ti: lda #TITLE_L1
@set:
 sta $C000
 sta $C001
 sta $E001
@noirq:
 jsr snd_tick
 lda bsel
 sta $8000
 inc frame
 pla
 tay
 pla
 tax
 pla
 rti
nmi_chr:
 ldx #0
@l: txa
 ora #$80
 sta $8000
 lda c_chr,x
 sta $8001
 inx
 cpx #6
 bne @l
 rts
nmi_pal:
 lda #$3F
 sta $2006
 lda #0
 sta $2006
 sta paldirty
 tax
@l: lda palbuf,x
 sta $2007
 lda palbuf+1,x
 sta $2007
 inx
 inx
 cpx #32
 bne @l
 rts
nmi_vq:
 ldx #0
@n: lda vq,x
 beq @e
 sta $2006
 lda vq+1,x
 sta $2006
 ldy vq+2,x
@c: lda vq+3,x
 sta $2007
 inx
 dey
 bne @c
 inx
 inx
 inx
 bne @n
@e: stx n1
 lda #0
 sta vqn
 sta vq
 rts
nmi_strip:
 lda strip
 cmp #5
 beq @rattr
 cmp #3
 jcs @col
 ldx #0                 ; 横の帯
 stx n1
 cmp #1
 beq @rs
 lda #8
 sta n1
@rs:
 lda segc
 sta n2
@seg:
 ldy seg_src,x
 lda seg_hi,x
 ora n1
 sta $2006
 lda seg_lo,x
 sta $2006
 lda seg_n,x
 stx n0
 tax
@cp: lda rowbuf,y
 sta $2007
 lda rowbuf+1,y
 sta $2007
 iny
 iny
 dex
 bne @cp
 ldx n0
 inx
 cpx n2
 bne @seg
 inc strip              ; 1→2→5
 lda strip
 cmp #3
 beq @to5
 lda sslot
 cmp #13
 bcs @to5
 rts
@to5: lda #5
 sta strip
 rts
@rattr:                 ; 色の行（表と控えの面をまとめて）
 lda #0
 sta strip
 sta n1
 jsr @aone
 lda sslot
 cmp #13
 bcs @ax
 lda #8
 sta n1
 jmp @aone
@ax: rts
@aone:
 lda sslot
 lsr
 tay                    ; 0..7
 sty n0+1
 asl
 asl
 asl
 sta n0
 ora #$C0
 tax                    ; 下位
 lda #$23
 ora n1
 sta $2006
 stx $2006
 lda n0
 asl
 tay
 jsr @a8
 lda #$27
 ora n1
 sta $2006
 stx $2006
 jmp @a8
@a8:
 lda n1
 beq @a8n
 lda n0+1
 cmp #6
 bne @a8n
 lda #8
 sta n2
@a6: lda attrs,y
 and #$0F
 ora #$F0
 sta $2007
 iny
 dec n2
 bne @a6
 rts
@a8n:
 .repeat 8
 lda attrs,y
 sta $2007
 iny
 .endrep
 rts
@col:
 ldx #0                 ; 縦の帯
 stx n1
 cmp #3
 beq @c1
 lda #8
 sta n1
@c1:
 lda #$A4
 sta $2000
 lda sslot              ; 0..31
 and #16
 beq @c2
 lda #4
@c2: ora n1
 sta n2                 ; NT の上位の足し分
 ora #$20
 sta $2006
 lda sslot
 and #15
 asl
 sta n0
 sta $2006
 ldx #0
 ldy #15
 lda n1
 beq @c3
 ldy #13
@c3:
 sty n0+1
@c4: lda colbuf,x
 sta $2007
 lda colbuf+1,x
 sta $2007
 inx
 inx
 dey
 bne @c4
 lda n2
 ora #$20
 sta $2006
 ldx n0
 inx
 stx $2006
 ldx #0
 ldy n0+1
@c5: lda colbuf+30,x
 sta $2007
 lda colbuf+31,x
 sta $2007
 inx
 inx
 dey
 bne @c5
 ; 色
 lda #$A0
 sta $2000
 lda n0
 lsr
 lsr
 ora #$C0
 tax                    ; 下位
 lda sslot
 lsr
 tay
 lda n2
 ora #$23
 sta n2
 lda n1
 jne @dup
 .repeat 8,i
 lda n2
 sta $2006
 stx $2006
 lda attrs+i*16,y
 sta $2007
 .if i<7
 txa
 clc
 adc #8
 tax
 .endif
 .endrep
 inc strip
 rts
@dup:
 .repeat 7,i
 lda n2
 sta $2006
 stx $2006
 lda attrs+i*16,y
 .if i=6
 and #$0F
 ora #$F0
 .endif
 sta $2007
 .if i<6
 txa
 clc
 adc #8
 tax
 .endif
 .endrep
 lda #0
 sta strip
 rts
nmi_cells:
 ldx #0
@l:
 lda cj_hi,x
 sta $2006
 lda cj_lo,x
 sta $2006
 lda cj_t0,x
 sta $2007
 lda cj_t1,x
 sta $2007
 lda cj_hi,x
 sta $2006
 lda cj_lo,x
 ora #$20
 sta $2006
 lda cj_t2,x
 sta $2007
 lda cj_t3,x
 sta $2007
 lda cj_ah,x
 sta $2006
 lda cj_al,x
 sta $2006
 lda cj_av,x
 sta $2007
 lda cj_dup,x
 beq @s
 lda cj_hi,x
 ora #8
 sta $2006
 lda cj_lo,x
 sta $2006
 lda cj_t0,x
 sta $2007
 lda cj_t1,x
 sta $2007
 lda cj_hi,x
 ora #8
 sta $2006
 lda cj_lo,x
 ora #$20
 sta $2006
 lda cj_t2,x
 sta $2007
 lda cj_t3,x
 sta $2007
 lda cj_ah,x
 ora #8
 sta $2006
 lda cj_al,x
 sta $2006
 lda cj_av,x
 cmp #0
 ldy cj_dup,x
 cpy #2
 bne @nd
 and #$0F
 ora #$F0
@nd: sta $2007
@s: inx
 cpx ncell
 jne @l
 ldx #0
 stx ncell
 rts

; ---- IRQ：計器盤への切り替え
.segment "CODE"
.align 256
irq:
 pha
 sta $E000
 txa
 pha
 lda splitmode
 cmp #2
 bne hudsplit
 ; 題名の絵：使っていない側の絵を差し替える
 ldx irqn
 cpx #2
 bcs @last
 lda tsplit_r,x
 sta $8000
 lda tsplit_b,x
 sta $8001
 lda tsplit_r2,x
 sta $8000
 lda tsplit_b2,x
 sta $8001
 lda tsplit_n,x
 sta $C000
 sta $C001
 sta $E001
 inc irqn
 lda bsel
 sta $8000
 pla
 tax
 pla
 rti
@last:
hudsplit:
 ldx #8
@w0: dex                ; 行の終わりまで
 bne @w0
 lda #0
 sta $2001
 .repeat 4,i
 lda #$82+i
 sta $8000
 lda #HUDCHR+i
 sta $8001
 .endrep
 bit $2002
 lda hudnt
 sta $2006
 lda #26*8
 sta $2005
 lda #0
 sta $2005
 lda #$40
 sta $2006
 ldx #12
@w1: dex
 bne @w1
 nop
 lda mask
 and #$0A
 sta $2001
 lda bsel
 sta $8000
 pla
 tax
 pla
 rti

; ---- 乱数
rand:
 lda seed
 asl
 rol seed+1
 bcc @a
 eor #$2D
@a: sta seed
 eor seed+1
 adc vcount
 rts

; ---------------------------------------------------------------- マスの絵
; 入：cx, cy   出：m0..m3, mpal
cellcalc:
 ldx cy
 lda rowlo,x
 clc
 adc cx
 sta p0
 lda rowhi,x
 adc #0
 sta p0+1
 ldy #65
 lda (p0),y
 sta kind
 tax
 lda kdraw,x
 beq cair
 cmp #4
 bcc @auto
 lda kt0,x
 sta m0
 lda kt1,x
 sta m1
 lda kt2,x
 sta m2
 lda kt3,x
 sta m3
 lda kpal,x
 sta mpal
 lda kdraw,x
 cmp #5                 ; 5＝空気と同じ下地に飾り（水中なら水）
 beq cdeco
 jmp cdark
@auto: jmp cauto
cdeco:
 lda cy
 sec
 rol
 cmp liq
 bcs cair
;                      ; 上（または下）半分を背景で埋める印（$FF）
 lda m0
 cmp #$FF
 bne @y
 lda #T_BLANK
 sta m0
 sta m1
@y: lda m2
 cmp #$FF
 bne @x
 lda #T_BLANK
 sta m2
 sta m3
@x: jmp cdark
cair:
 lda cy
 asl
 cmp liq
 bcs @under
 adc #1
 cmp liq
 bcs @half
@air:
 jsr bdbase
 sta m0
 tax
 inx
 stx m1
 clc
 adc #4
 sta m2
 tax
 inx
 stx m3
 lda #2
 sta mpal
 jmp cdark
@half:                  ; 下半分が水面
 jsr bdbase
 sta m0
 tax
 inx
 stx m1
 lda #T_LSURF
 sta m2
 lda #T_LSURF+1
 sta m3
 bne @lp
@under:
 beq @surf
 lda #T_LBODY
 sta m0
 lda #T_LBODY+1
 sta m1
 bne @lb
@surf: lda #T_LSURF
 sta m0
 lda #T_LSURF+1
 sta m1
@lb: lda #T_LBODY+2
 sta m2
 lda #T_LBODY+3
 sta m3
@lp: lda liqpal
 sta mpal
 jmp cdark
bdbase:                 ; 遠景の絵の番号
 lda cy
 and #7
 asl
 asl
 asl
 sta t7
 lda cx
 and #1
 asl
 ora t7
 rts
cauto:
 sta t7                 ; 1 土 2 固い土 3 岩
 cmp #3
 beq @r
 lda #<kconE
 ldx #>kconE
 bne @s
@r: lda #<kconR
 ldx #>kconR
@s: sta pc
 stx pc+1
 .repeat 8,i
 ldy #.lobyte((i=0)*0+(i=1)*1+(i=2)*2+(i=3)*64+(i=4)*66+(i=5)*128+(i=6)*129+(i=7)*130)
 lda (p0),y
 tay
 lda (pc),y
 sta nb+i
 .endrep
 and nb
 and nb+1
 and nb+2
 and nb+3
 and nb+4
 and nb+5
 and nb+6
 bpl @edges
 jsr cinner
 jmp @pal
@edges:
 jsr cinner
 .macro QUAD hh,vv,dd,mm,qq
 lda nb+hh
 and #1
 sta t6
 lda nb+vv
 and #2
 ora t6
 sta t6
 lda nb+dd
 and #4
 ora t6
 tax
 lda var8b,x
 beq :+
 tax
 lda edgeofs,x
 ldx t7
 clc
 adc edgebase-1,x
 .if qq>0
 adc #qq
 .endif
 sta mm
:
 .endmacro
 QUAD 3,1,0,m0,0
 QUAD 4,1,2,m1,1
 QUAD 3,6,5,m2,2
 QUAD 4,6,7,m3,3
@pal:
 ldx kind
 lda kpal,x
 sta mpal
 jmp cdark
edgebase: .byte T_SOFTE,T_HARDE,T_ROCKE
cinner:
 lda t7
 cmp #2
 beq @h
 bcs @r
 lda cy                 ; 土 64x32 の大きな模様
 and #1
 asl
 asl
 asl
 asl
 sta t6
 lda cx
 and #3
 asl
 ora t6
 clc
 adc #T_SOFT
 sta m0
 adc #1
 sta m1
 adc #7
 sta m2
 adc #1
 sta m3
 rts
@h: lda #T_HARD
 bne @v
@r: lda #T_ROCK
@v: sta t6
 lda cx
 eor cy
 and #1
 asl
 asl
 adc t6
 sta m0
 adc #1
 sta m1
 adc #1
 sta m2
 adc #1
 sta m3
 rts
cdark:
 lda dark
 bne @d
 rts
@d: lda mpal
 cmp #3
 beq @x
 jsr lightat
 sta mpal
@x: rts

; 色の控えに書く  sx=t4(0..31) sy=t5(0..14)  mpal → 控えの位置 y
setattr:
 lda t5
 and #$0E
 asl
 asl
 asl
 sta t6
 lda t4
 lsr
 ora t6
 tay
 lda t5
 and #1
 asl
 sta t6
 lda t4
 and #1
 ora t6
 tax                    ; 0..3
 lda attrs,y
 and amask,x
 sta t6
 lda mpal
 asl
 asl
 stx t7
 ora t7
 tax
 lda apal,x
 ora t6
 sta attrs,y
 rts

; ---- 横の帯（cy の行）を用意
preprow:
 stx cy
 lda mod15,x
 sta sslot
 sta t5
 lda #0
 sta t3
 lda loadleft
 sta cx
@l:
 jsr cellcalc
 ldx t3
 lda m0
 sta rowbuf,x
 lda m1
 sta rowbuf+1,x
 lda m2
 sta rowbuf+38,x
 lda m3
 sta rowbuf+39,x
 inx
 inx
 stx t3
 lda cx
 and #31
 sta t4
 jsr setattr
 inc cx
 lda t3
 cmp #38
 bne @l
 ; 書き込みの区切り
 ldx #0
 lda #0
 sta t3                 ; 元の位置
 lda loadleft
 and #31
 sta t4
 lda #19
 sta t6                 ; 残り
@s:
 lda t4
 and #15
 eor #15
 clc
 adc #1                 ; この面の残り
 cmp t6
 bcc @k
 lda t6
@k: sta seg_n,x
 ldy sslot
 lda t4
 and #15
 asl
 ora slotlo,y
 sta seg_lo,x
 lda t4
 and #16
 lsr
 lsr
 ora slothi,y
 sta seg_hi,x
 lda t3
 sta seg_src,x
 ; 下の段
 lda seg_n,x
 sta seg_n+1,x
 lda seg_lo,x
 ora #$20
 sta seg_lo+1,x
 lda seg_hi,x
 sta seg_hi+1,x
 lda t3
 clc
 adc #38
 sta seg_src+1,x
 lda seg_n,x
 asl
 adc t3
 sta t3
 lda t4
 clc
 adc seg_n,x
 and #31
 sta t4
 lda t6
 sec
 sbc seg_n,x
 sta t6
 inx
 inx
 cmp #0
 bne @s
 stx segc
 lda #1
 sta strip
 rts
; ---- 縦の帯（cx の列）を用意
prepcol:
 stx cx
 txa
 and #31
 sta sslot
 sta t4
 lda loadtop
 sta cy
 lda #15
 sta t3
@l:
 jsr cellcalc
 ldy cy
 lda mod15,y
 sta t5
 asl
 tax
 lda m0
 sta colbuf,x
 lda m2
 sta colbuf+1,x
 lda m1
 sta colbuf+30,x
 lda m3
 sta colbuf+31,x
 jsr setattr
 inc cy
 dec t3
 bne @l
 lda #3
 sta strip
 rts

; ---- 足りない帯を 1 本だけ用意する
scrollstrips:
 lda strip
 beq @go
 rts
@go:
 ; 縦： (camy-10)>>4 > loadtop なら下を足す
 lda camy
 sec
 sbc #10
 jsr shy4
 bmi @up
 cmp #34
 bcc @a
 lda #33
@a: cmp loadtop
 beq @up
 bcc @up
 inc loadtop
 lda loadtop
 clc
 adc #14
 tax
 jmp preprow
@up:
 lda camy
 sec
 sbc #6
 jsr shy4
 bmi @z
 cmp loadtop
 bcs @hz
 bcc @doup
@z: lda loadtop
 beq @hz
@doup:
 dec loadtop
 ldx loadtop
 jmp preprow
@hz:
 lda camx
 sec
 sbc #28
 sta t0
 lda camx+1
 sbc #0
 bmi @lf
 jsr shr4
 cmp #46
 bcc @b
 lda #45
@b: cmp loadleft
 beq @lf
 bcc @lf
 inc loadleft
 lda loadleft
 clc
 adc #18
 tax
 jmp prepcol
@lf:
 lda camx
 sec
 sbc #4
 sta t0
 lda camx+1
 sbc #0
 bmi @lz
 jsr shr4
 cmp loadleft
 bcc @dol
 rts
@lz: lda loadleft
 beq @rt
@dol:
 dec loadleft
 ldx loadleft
 jmp prepcol
@rt: rts
shy4: sta t0
 lda camy+1
 sbc #0
 bmi shrt
shr4: tax                ; (A:t0)>>4
 lda t0
 lsr
 lsr
 lsr
 lsr
 ora shl4,x
shrt: rts

; ---- 画面全体を描く（画面を消している間）
drawall:
 lda camx
 sec
 sbc #16
 sta t0
 lda camx+1
 sbc #0
 bpl @p
 lda #0
 beq @p2
@p: jsr shr4
@p2: cmp #46
 bcc @p3
 lda #45
@p3: sta loadleft
 lda camy
 sec
 sbc #8
 sta t0
 lda camy+1
 sbc #0
 bpl @q
 lda #0
 beq @q2
@q: jsr shr4
@q2: cmp #34
 bcc @q3
 lda #33
@q3: sta loadtop
 lda #15
 sta t2
 ldx loadtop
@l:
 txa
 pha
 jsr preprow
@n: jsr nmi_strip
 lda strip
 bne @n
 pla
 tax
 inx
 dec t2
 bne @l
 rts

; ---- マスの描き直しの列
; cx,cy を積む
qcell:
 ldx cqh
 lda cx
 sta cqx,x
 lda cy
 sta cqy,x
 inx
 txa
 and #63
 cmp cqt
 beq @full
 sta cqh
@full: rts
; cx,cy とまわり 8 つを積む（壊さない）
qcell9:
 dec cy
 jsr @r
 inc cy
 jsr @r
 inc cy
 jsr @r
 dec cy
 rts
@r: dec cx
 jsr qcell
 inc cx
 jsr qcell
 inc cx
 jsr qcell
 dec cx
 rts
; 積まれたものを絵にする．1 コマの枚数は帯があるとき 2，ないとき 6
runcells:
 lda ncell
 jne @x
 lda paldirty
 jne @x
 lda #5
 ldx vqn
 beq @a
 lda #2
 cpx #40
 jcs @x
@a: ldx strip
 beq @b
 cpx #3                 ; 横の帯のコマは余裕がない
 jcc @x
 lda #1
@b: sta t2
@l:
 ldx cqt
 cpx cqh
 jeq @x
 lda cqx,x
 sta cx
 lda cqy,x
 sta cy
 inx
 txa
 and #63
 sta cqt
 lda cy
 cmp #48
 bcs @l
 sec
 sbc loadtop
 cmp #15
 bcs @l
 lda cx
 cmp #64
 bcs @l
 sec
 sbc loadleft
 cmp #19
 bcs @l
 jsr cellcalc
 lda cx
 and #31
 sta t4
 ldy cy
 lda mod15,y
 sta t5
 jsr setattr            ; y＝控えの位置
 ldx ncell
 lda attrs,y
 sta cj_av,x
 tya                    ; 色の番地： 行 (y>>4)*8 + (y&7), 面 y&8
 and #$08
 lsr
 ora #$23
 sta cj_ah,x
 tya
 and #7
 sta t6
 tya
 lsr
 and #$38
 ora t6
 ora #$C0
 sta cj_al,x
 ldy t5
 lda t4
 and #15
 asl
 ora slotlo,y
 sta cj_lo,x
 lda t4
 and #16
 lsr
 lsr
 ora slothi,y
 sta cj_hi,x
 lda m0
 sta cj_t0,x
 lda m1
 sta cj_t1,x
 lda m2
 sta cj_t2,x
 lda m3
 sta cj_t3,x
 lda #1
 cpy #12
 bne @c
 lda #2
@c: cpy #13
 bcc @d
 lda #0
@d: sta cj_dup,x
 inc ncell
 dec t2
 jne @l
@x: rts

; ---- マスを読む・書く
; cx,cy → A=種類 X=種類, p0/Y=65
getcell:
 ldx cy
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
 rts
; A → cx,cy のマス．まわりごと描き直す
setcell:
 pha
 jsr getcell
 pla
 sta (p0),y
 jmp qcell9
setcell1:               ; そのマスだけ描き直す
 pha
 jsr getcell
 pla
 sta (p0),y
 jmp qcell

; ---- 色：暗さを掛けて送る
fadepal:
 ldx #31
@l: lda bgfade
 cpx #16
 bcc @b
 lda spfade
 jmp @c
@b: cpx #12             ; 色 3 組目（宝・計器）は bit7 のとき暗くしない
 bcc @c
 bit bgfade
 bpl @c
 lda #0
@c: and #$7F
 asl
 asl
 asl
 asl
 sta t0
 lda pal,x
 sec
 sbc t0
 bcs @o
 lda #$0F
@o: sta palbuf,x
 dex
 bpl @l
 lda #1
 sta paldirty
 rts

; ---- 汎用の書き込み：vq に積む．t0=上位 t1=下位 A=長さ 戻り X=書く位置
vqopen:
 ldx vqn
 pha
 lda t0
 sta vq,x
 lda t1
 sta vq+1,x
 pla
 sta vq+2,x
 inx
 inx
 inx
 rts
vqclose:                ; X=次の位置
 lda #0
 sta vq,x
 stx vqn
 rts

readpad:
 lda pad
 sta padold
 lda #1
 sta $4016
 sta t0
 lsr
 sta $4016
@l: lda $4016
 lsr
 rol t0
 bcc @l
 lda t0
 sta pad
 eor padold
 and pad
 sta padp
 rts
