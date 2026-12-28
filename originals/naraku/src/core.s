; 土台：起動，NMI，走査線割り込み，色，流しこみ
.segment "CODE"
reset:
  sei
  cld
  ldx #$40
  stx $4017
  ldx #$ff
  txs
  inx
  stx $2000
  stx $2001
  stx $4010
  stx $E000
: bit $2002
  bpl :-
  txa
: sta $00,x
  sta $0100,x
  sta $0300,x
  sta $0400,x
  sta $0500,x
  sta $0600,x
  sta $0700,x
  lda #$f8
  sta $0200,x
  lda #0
  inx
  bne :-
: bit $2002
  bpl :-
  sta $A000            ; 左右 2 画面
  lda #$80
  sta $A001
  lda #$5a
  sta rnd
  sta rnd+1
  lda #$0f
  sta $4015
  ldx #3
: lda sigb,x
  sta io,x
  dex
  bpl :-
  BANK8 #BK_PLAY
  BANKA #BK_MUS
  lda #$ff
  sta songid
  jmp game
sigb: .byte "NRK1"

; 1 コマ終える
waitf:
  jsr palette
  jsr bandcalc
.ifdef BURN
  ldy #BURN
  ldx #0
: dex
  bne :-
  dey
  bne :-
.endif
  ldx vlen             ; 終わりの印
  lda #0
  sta vbuf,x
  lda #1
  sta ready
: lda ready
  bne :-
  sta vlen
  inc io_clk
readpad:
  lda pad
  sta padp
@again:
  jsr rdp
  lda t0
  pha
  jsr rdp
  pla
  cmp t0
  bne @again
  sta pad
  eor padp
  and pad
  sta padn
rand:
  lda rnd
  asl
  rol rnd+1
  bcc :+
  eor #$2d
: sta rnd
  eor rnd+1
  rts
rdp:
  ldx #1
  stx $4016
  dex
  stx $4016
  ldx #8
: lda $4016
  lsr
  rol t0
  dex
  bne :-
  rts

nmi:
  pha
  txa
  pha
  tya
  pha
  inc frame
  lda ppuon
  bne :+
  jmp @snd0
: lda ready
  bne :+
  inc io_lag
  jmp @scroll
: lda #0
  sta $2003
  lda #2
  sta $4014
  lda paldirty
  bne :+
  jmp @nopal
:
  lda #$3f
  sta $2006
  ldx #0
  stx $2006
  stx paldirty
.repeat 32,I
  lda palbuf+I
  sta $2007
.endrepeat
@nopal:
  tsx
  stx ssave
  ldx #$ff
  txs
@e:
  pla
  beq @vend
  ldy #$a0
  asl
  bcc :+
  ldy #$a4
: sty $2000
  lsr
  sta $2006
  pla
  sta $2006
  pla
  tax
: pla
  sta $2007
  dex
  bne :-
  beq @e
@vend:
  ldx ssave
  txs
  ldx #2
  ldy rs2
  stx $8000
  sty $8001
  inx
  ldy rs3
  stx $8000
  sty $8001
  inx
  ldy rs4
  stx $8000
  sty $8001
  inx
  ldy rs5
  stx $8000
  sty $8001
.repeat NB,I
  lda n_hi+I
  sta b_hi+I
  lda n_y+I
  sta b_y+I
  lda n_x+I
  sta b_x+I
  lda n_lo+I
  sta b_lo+I
  lda n_r0+I
  sta b_r0+I
  lda n_r1+I
  sta b_r1+I
.endrepeat
@scroll:
  lda #0
  sta $8000
  lda b_r0
  sta $8001
  lda #1
  sta $8000
  lda b_r1
  sta $8001
  lda bsel
  sta $8000
  lda #$a0
  sta $2000
  bit $2002
  lda b_hi
  sta $2006
  lda b_y
  sta $2005
  lda b_x
  sta $2005
  lda b_lo
  sta $2006
  lda #$1e
  sta $2001
  lda blat
  sta $C000
  sta $C001
  sta $E000
  sta $E001
  lda #0
  sta bandi
  sta ready
@snd:
  cli
@snd0:
  lda curA
  pha
  lda #7
  sta $8000
  lda #BK_MUS
  sta $8001
  lda bsel
  sta $8000
  jsr sound
  sei
  pla
  tax
  lda #7
  sta $8000
  stx $8001
  lda bsel
  sta $8000
  pla
  tay
  pla
  tax
  pla
  rti
blat: .byte 23, 103, 47, 15, 200, 200

; 帯の切りかえ．行の右端で来て，次の行の右端で新しい位置と絵の表へ
irq:
  sta ia
  stx ix
  sty iy
  ldx bandi
  lda blat+1,x
  sta $C000
  sta $E000
  sta $E001
  inx
  stx bandi
  cpx #NB-1
  bcc :+
  sta $E000
: lda b_hi,x
  sta $2006
  lda b_y,x
  sta $2005
  lda #1
  sta $8000
  lda b_lo,x
  sta ilo
  lda b_r1,x
  sta ir1
  ldy #IRQDLY
: dey
  bne :-
  lda b_x,x
  ldy b_r0,x
  ldx ir1
  sta $2005
  lda ilo
  sta $2006
  stx $8001
  lda #0
  sta $8000
  sty $8001
  lda bsel
  sta $8000
  ldy iy
  ldx ix
  lda ia
  rti

; 帯ごとの位置．面 0/1，縦 y（画素），横 x
setband:               ; X=帯, A=横, Y=縦, t0=面
  sta n_x,x
  tya
  sta n_y,x
  and #$f8
  asl
  asl
  sta t1
  lda n_x,x
  lsr
  lsr
  lsr
  ora t1
  sta n_lo,x
  lda t0
  and #1
  asl
  asl
  sta n_hi,x
  rts
bandcalc:
  ldx #0
  stx t0
  txa
  ldy #208             ; 表示：面 0 の 26 行目
  jsr setband
  lda shake
  beq :+
  dec shake
  lsr
  lsr
  clc
  adc #1
  tax
  lda frame
  and #2
  beq :+
  txa
: sta t5               ; ゆれ
  ; 遠見
  lda side
  sta t0
  lda bs_on
  beq @nb
  lda bs_x             ; ボスが右へ動く＝画面は左へずらす
  eor #$ff
  clc
  adc #1
  sta t2
  bpl :+
  inc t0
: jmp @b1
@nb:
  lda hfly
  beq :+
  lda fs_hi            ; 遠い空は半分の速さ
  lsr
  sta t0
  lda fs_lo
  ror
  sta t2
  jmp @b1
: lda rev_p
  beq :+
  lsr                  ; 回るとき，遠見を少し先に動かして奥行きを出す
  lsr
  lsr
  tax
  lda rev_p
  clc
  adc revsin,x
  bcc :+
  inc t0
: sta t2
@b1:
  lda b1nt
  beq :+
  lda side             ; 一枚絵は裏の面に描いてある
  eor #1
  sta t0
  lda #0
  sta t2
: lda #32
  sec
  sbc bs_y
  sbc bs_bob
  clc
  adc t5
  tay
  lda t2
  ldx #1
  jsr setband
  ; 前場
  lda side
  sta t0
  lda rev_p
  ldx hfly
  beq :++
  lda stop
  bne :+
  inc fs_lo
  bne :+
  inc fs_hi
: lda fs_hi
  sta t0
  lda fs_lo
:
  ldy #144
  ldx #2
  jsr setband
  ldx #0
  stx t0
  txa
  ldy #192
  ldx #3
  jsr setband
  lda #1
  sta t0
  ldx aud
  lda audy,x
  ldy io_lv
  cpy #2
  bcs :+
  lda #0
: clc
  adc #192
  tay
  lda #0
  ldx #4
  jsr setband
  ; 絵の表
  lda #CHR_FONT
  sta n_r0
  sta n_r0+3
  lda #CHR_HOUSE
  sta n_r1
  sta n_r1+3
  lda #CHR_AUDB
  sta n_r1+4
  ldx aud
  lda audpg,x
  sta n_r0+4
  lda curt
  beq :+
  lda #CHR_FONT
  sta n_r0+1
  sta n_r0+2
  lda #CHR_HOUSE
  sta n_r1+1
  sta n_r1+2
  rts
: lda s_r0
  sta n_r0+1
  lda s_r1
  sta n_r1+1
  lda b1nt
  beq :+
  lda #CHR_FACE
  sta n_r0+1
  lda #CHR_FACE+2
  sta n_r1+1
: lda s_z0
  sta n_r0+2
  lda frame
  and #16
  beq :+
  lda s_z1b
  bne :++
: lda s_z1
: sta n_r1+2
  rts
audpg: .byte CHR_AUD0, CHR_AUD0, CHR_AUD2, CHR_AUD0
audy: .byte 0, 1, 3, 2

; 色：palsrc に暗さと光りを加えて palbuf へ
palette:
  lda dark
  asl
  asl
  asl
  asl
  sta t0
  lda fadeall
  asl
  asl
  asl
  asl
  sta t1
  lda flash
  beq :+
  dec flash
: lda flash
  asl
  asl
  asl
  asl
  asl
  eor dark
  eor fadeall
  cmp palkey
  bne :+
  lda palch
  bne :+
  rts
: lda flash
  asl
  asl
  asl
  asl
  asl
  eor dark
  eor fadeall
  sta palkey
  lda #0
  sta palch
  ldx #31
@l:
  lda palsrc,x
  cpx #1
  bcc @st
  cpx #4               ; 0 組（客席）は，暗くなったら一段だけ落とす
  bcs :+
  ldy dark
  cpy #2
  bcc @all
  cpy #4               ; 暗転：客席も灯を消す
  bcs @bk
  sec
  sbc #$10
  bcs @all
@bk:
  lda #$0f
  bne @all
:
  cpx #16
  bcs @all
@st:
  sec
  sbc t0
  bcs @all
  lda #$0f
@all:
  sec
  sbc t1
  bcs :+
  lda #$0f
: ldy flash
  beq :+
  cpx #16
  bcs :+
  cpx #4
  bcc :+
  cmp #$0f
  beq :+
  lda #$20
: sta palbuf,x
  dex
  bpl @l
  lda palbuf
  sta palbuf+16
  inc paldirty
  rts
.segment "BSS"
palkey: .res 1
palch: .res 1
.segment "CODE"

; ---- 画面書きかえの列へ積む ----
; vhead: A=長さ, t2/t3=番地(lo/hi)．X=続きの書きこみ位置を返す
vhead:
  ldx vlen
  pha
  lda t3
  sta vbuf,x
  lda t2
  sta vbuf+1,x
  pla
  sta vbuf+2,x
  clc
  adc #3
  adc vlen
  sta vlen
  inx
  inx
  inx
  rts

; ---- 流しこみ：表の絵を 1 コマ 64 バイトずつ（st_n=11 から．最後の 1 回は色の組 40 バイト） ----
stream:
  lda st_n
  bne :+
@no: rts
: lda vlen
  cmp #20
  bcs @no
  lda st_dst
  sta t2
  lda st_dst+1
  sta t3
  ldy #64
  dec st_n
  bne :+
  ldy #40              ; 色の組：面の先頭＋$3C8
  lda #$c8
  sta t2
  lda t3
  and #$24
  ora #$03
  sta t3
: sty t4
  tya
  jsr vhead
  lda curA
  sta t6
  BANKA st_bk
  lda st_src
  sta ptr
  lda st_src+1
  sta ptr+1
  ldy #0
: lda (ptr),y
  sta vbuf,x
  inx
  iny
  cpy t4
  bne :-
  BANKA t6
  lda st_src
  clc
  adc #64
  sta st_src
  bcc :+
  inc st_src+1
: lda st_dst
  clc
  adc #64
  sta st_dst
  bcc :+
  inc st_dst+1
: rts
; A=面(0/1), ptr2=元, X=表の番号 → 流しこみを始める
stream_to:
  asl
  asl
  ora #$20
  sta st_dst+1
  lda #$80             ; 4 行目
  sta st_dst
  stx st_bk
  lda ptr2
  sta st_src
  lda ptr2+1
  sta st_src+1
  lda #11
  sta st_n
  rts

screen_off:
  lda #0
  sta $2001
  sta ppuon
  sta $E000
  rts
hide:
  ldx #0
hiderest:              ; X から後ろの動く絵を消す
  lda #$f8
: sta $0200,x
  inx
  inx
  inx
  inx
  bne :-
  rts
.segment "VEC"
  .word nmi, reset, irq
