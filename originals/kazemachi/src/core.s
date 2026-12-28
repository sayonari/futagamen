; 土台：起動，NMI，走査線割り込み，画面書きかえ，色，乱数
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
  lda #0
  tax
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
  lda #$80
  sta $A001
  lda #0
  sta $A000           ; 左右 2 画面
  lda #$5a
  sta rnd
  sta rnd+1
  lda #$0f
  sta $4015
  ldx #3
: lda sigb,x
  sta io_sig,x
  dex
  bpl :-
  BANK8 #BK_ENEMY
  BANKA #BK_MUS
  lda #$ff
  sta songid
  cli
  jsr load_game
  lda #M_TITLE
  jsr go_mode
main:
  lda ready
  bne main
  lda frame
  sta t7
  jsr readpad
  jsr rand
  lda io_mode
  asl
  tax
  lda modetab,x
  sta ptr
  lda modetab+1,x
  sta ptr+1
  jsr jptr
  jsr palette
  jsr bandcalc
.ifdef BURN           ; 余裕を測るときだけ：BURN×約 1280 サイクルを空回し
  ldy #BURN
  ldx #0
: dex
  bne :-
  dey
  bne :-
.endif
  lda #1
  sta ready
  jmp main
jptr: jmp (ptr)
modetab: .word md_title, md_story, md_play, md_result, md_over, md_end, md_menu
sigb: .byte "KZM2"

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
rand:
  lda rnd
  asl
  rol rnd+1
  bcc :+
  eor #$2d
: sta rnd
  eor rnd+1
  rts

nmi:
  pha
  txa
  pha
  tya
  pha
  inc frame
  inc io_clock
  lda ppumask
  bne @on
  jmp @nodraw
@on:
  lda ready
  bne @rdy
  inc io_lag
  jmp @scroll
@rdy: lda #0
  sta $2003
  lda #2
  sta $4014
  lda paldirty
  bne @dopal
  jmp @nopal
@dopal:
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
  ldx #0
  ldy vlen
  beq @nov
@vl:
  ldy vbuf,x
  beq @vend
  lda vbuf+1,x
  sta $2006
  lda vbuf+2,x
  sta $2006
@vc:
  lda vbuf+3,x
  sta $2007
  inx
  dey
  bne @vc
  inx
  inx
  inx
  bne @vl
@vend:
  lda #0
  sta vlen
@nov:
  ldx nband
  dex
: lda n_hi,x
  sta b_hi,x
  lda n_y,x
  sta b_y,x
  lda n_x,x
  sta b_x,x
  lda n_lo,x
  sta b_lo,x
  dex
  bpl :-
  ldx #2
  lda rs2
  jsr setchr
  ldx #3
  lda rs3
  jsr setchr
  ldx #4
  lda rs4
  jsr setchr
  ldx #5
  lda rs5
  jsr setchr
@scroll:
  ldx #0
  lda b_r0
  jsr setchr
  ldx #1
  lda b_r1
  jsr setchr
  lda bsel
  sta $8000
  lda #$a0            ; 8x16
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
  lda b_msk
  sta $2001
  lda nband
  cmp #2
  bcc @noirq
  lda b_lat
  sta $C000
  sta $C001
  sta $E000
  sta $E001
  lda #0
  sta bandi
  beq @snd
@noirq:
  sta $E000
@snd:
  lda #0
  sta ready
@nodraw:
  lda curA
  pha
  lda #7
  sta $8000
  lda #BK_MUS
  sta $8001
  lda bsel
  sta $8000
  cli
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
setchr:
  stx $8000
  sta $8001
  rts

; 帯の切りかえ．IRQ は行 L の右端で来る．次の行の右端で切りかえる
irq:
  sta ia
  stx ix
  sty iy
  ldx bandi
  lda b_lat+1,x
  sta $C000
  sta $E000
  sta $E001
  inx
  stx bandi
  lda b_msk,x
  sta $2001
  lda b_hi,x
  sta $2006
  lda b_y,x
  sta $2005
  lda #1              ; 右半分の表（動く絵）を先に切りかえる
  sta $8000
  lda b_lo,x
  sta ilo
  cpx #1              ; 時刻合わせ：上の表示から空への境だけ 2 サイクル遅く
  bne :+
  bit ilo
: bit ilo
  lda b_x,x
  ldy b_r0,x
  pha
  lda b_r1,x
  tax
  pla
  sta $2005
  lda ilo
  sta $2006
  stx $8001
  lda #0
  sta $8000
  sty $8001
  lda bsel
  sta $8000
  inx                 ; 最後の帯なら止める
  lda bandi
  clc
  adc #1
  cmp nband
  bcc :+
  sta $E000
: ldy iy
  ldx ix
  lda ia
  rti

; 帯の位置を計算．s_sp: 0=固定 1..4=層 5=ボス
bandcalc:
  ldx #3
@acc:
  lda io_wind
  sta t1
  lda #0
  sta t0
  ; 風×16 を層ごとに右へずらす → 24 ビットで足す
  lda t1
  cmp #$80
  ror t1
  ror t0
  txa
  tay
  beq @z
: lda t1
  cmp #$80
  ror t1
  ror t0
  dey
  bne :-
@z:
  ; 層 x: 風/2^(x+1) … を 1/32 画素に
  lda t1
  cmp #$80
  ror t1
  ror t0
  lda t1
  cmp #$80
  ror t1
  ror t0
  lda t1
  cmp #$80
  ror t1
  ror t0
  ldy #0
  lda t1
  bpl :+
  dey
: lda scf,x
  clc
  adc t0
  sta scf,x
  lda scl,x
  adc t1
  sta scl,x
  tya
  adc sch,x
  sta sch,x
  dex
  bpl @acc
  lda shake
  beq :+
  dec shake
  lda frame
  and #2
: sta t2              ; ゆれ
  ldx nband
  dex
@b:
  ldy s_sp,x
  bne :+
  lda #0
  sta t0
  sta t1
  beq @have
: cpy #5
  beq @bs
  lda scl-1,y
  sta t0
  lda sch-1,y
  and #1
  sta t1
  jmp @have
@bs:
  lda #128
  sec
  sbc bs_x
  sta t0
  lda #0
  sbc #0
  and #1
  sta t1
@have:
  lda s_sp,x          ; 固定の帯は横にずらさない
  beq :+
  lda t0
  clc
  adc t2
  sta t0
  bcc :+
  lda t1
  eor #1
  sta t1
: lda s_y,x
  cpy #5
  bne :+
  sec
  sbc bs_y
: sta n_y,x
  and #$f8
  asl
  asl
  sta t3
  lda t0
  sta n_x,x
  lsr
  lsr
  lsr
  ora t3
  sta n_lo,x
  lda s_nt,x
  eor t1
  asl
  asl
  sta n_hi,x
  dex
  bpl @b
  rts

; 色：palsrc に暗さ・光りを加えて palbuf へ
palette:
  lda fade
  ora flash
  cmp palkey
  bne :+
  lda palch
  bne :+
  rts
: lda fade
  ora flash
  sta palkey
  lda #0
  sta palch
  lda fade
  asl
  asl
  asl
  asl
  sta t0
  ldx #31
@l:
  lda palsrc,x
  sec
  sbc t0
  bcs :+
  lda #$0f
: ldy flash
  beq :+
  cpx #12
  bcs :+
  ldy bs_on           ; ボスの面では体の色だけ光らせる
  beq @all
  cpx #8
  bcs :+
  pha
  txa
  and #2
  tay
  pla
  cpy #0
  beq :+
@all:
  cmp #$0f
  beq :+
  ora #$10
  cmp #$30
  bcs :+
  adc #$10
: sta palbuf,x
  dex
  bpl @l
  lda flash
  beq :+
  dec flash
: lda #1
  sta paldirty
  rts
.segment "BSS"
palkey: .res 1
palch: .res 1
.segment "CODE"

screen_off:
: lda ready
  bne :-
  sta $E000
  sta ppumask
  sta $2001
  sta nband
  sta vlen
  rts
; 画面の定義 A を読みこむ（表示は消えている前提）
load_screen:
  tax
  lda scr_lo,x
  sta ptr
  lda scr_hi,x
  sta ptr+1
  lda scr_bk,x
  sta t0
  BANKA t0
  ldy #0
  lda (ptr),y         ; nt0
  sta ptr2
  iny
  lda (ptr),y
  sta ptr2+1
  lda #$20
  jsr copynt
  ldy #2
  lda (ptr),y
  sta ptr2
  iny
  lda (ptr),y
  sta ptr2+1
  beq :+
  lda #$24
  jsr copynt
: ldy #4
  ldx #0
: lda (ptr),y
  sta palsrc,x
  iny
  inx
  cpx #32
  bne :-
  lda (ptr),y
  sta nband
  iny
  ldx #0
@b:
  lda (ptr),y
  sta b_lat,x
  iny
  lda (ptr),y
  sta s_nt,x
  iny
  lda (ptr),y
  sta s_y,x
  iny
  lda (ptr),y
  sta b_r0,x
  iny
  lda (ptr),y
  sta b_r1,x
  iny
  lda (ptr),y
  sta s_sp,x
  iny
  lda (ptr),y
  sta b_msk,x
  iny
  inx
  cpx nband
  bne @b
  lda #1
  sta palch
  BANKA #BK_STG
  rts
copynt:
  bit $2002
  sta $2006
  ldy #0
  sty $2006
  ldx #4
: lda (ptr2),y
  sta $2007
  iny
  bne :-
  inc ptr2+1
  dex
  bne :-
  rts
screen_on:
  jsr hide
  jsr palette
  jsr bandcalc
  lda #1
  sta ready
  lda #$a0
  sta $2000
  lda #$1e
  sta ppumask
  rts
hide:
  ldx #0
  stx oi
hiderest:
  ldx oi
  beq @all
  lda #$f8
: sta $0200,x
  inx
  inx
  inx
  inx
  bne :-
  rts
@all:
  lda #$f8
: sta $0200,x
  inx
  inx
  inx
  inx
  bne :-
  rts
; 1 コマ待つ（場面の中で使う）
waitf:
  jsr palette
  jsr bandcalc
  lda #1
  sta ready
: lda ready
  bne :-
  rts
fadeout:
  lda #0
  sta fade
@l:
  inc fade
  jsr waitf
  jsr waitf
  jsr waitf
  jsr waitf
  lda fade
  cmp #4
  bne @l
  rts
; X から始めて vbuf に 1 件積む補助：ptr2=番地, A=長さ → y に書き込み位置
.segment "VEC"
  .word nmi, reset, irq
