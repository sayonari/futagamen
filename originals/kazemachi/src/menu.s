; 支度の画面：難しさ・はじめる空・言葉．下画面が無くても，ここですべて選べる
.segment "CODE"
MR_DIFF = $2000+3*32+11
MR_NOTE = $2000+5*32+4
MR_SKY = $2000+7*32+11
MR_LANG = $2000+9*32+11
MW = 16
in_menu:
  lda #255
  sta s_fort
  jsr sprbanks
  lda #0
  sta io_boss
  sta io_sel
  LSCR SCR_MENU, SCR_MENU_E
  jsr load_screen
  ldx sv_sky
  jsr unlocked
  bcs :+
  ldx #0
: stx io_page
  lda #15             ; 表示が消えているうちに全部書く
  sta mdirty
: jsr menu_put
  jsr hud_flush
  lda mdirty
  bne :-
  lda #3
  sta lvl
  lda #6
  sta io_wind
  lda #SONG_TITLE
  jmp play_song

unlocked:             ; 空 X まで行けるか → C．X を壊さない
  cpx #1
  bcc @y
  txa
  asl
  asl
  tay
  lda io_rec-1,y      ; ひとつ前の空の記録
  asl
  rts
@y:
  sec
  rts

md_menu:
  inc sc_t
  jsr anim_title
  jsr parade
  jsr polldiff
  jsr polllang
  bcc :+
@re:
  lda #M_MENU
  jmp go_mode
: jsr pollsel
  bcs @go
  jsr menu_put
  lda padn
  and #BT_START|BT_A
  beq :+
@go:
  ldx io_page
  stx sv_sky
  jsr save_game
  jmp start_game
: lda padn
  and #BT_B
  beq :+
  jsr save_game
  lda #SFX_CURSOR
  jsr sfx
  lda #M_TITLE
  jmp go_mode
: lda padn
  and #BT_SEL
  bne @lang
  lda padn
  and #BT_DOWN
  beq :+
  ldx mrow
  inx
  cpx #3
  bcc @row
  ldx #0
  beq @row
: lda padn
  and #BT_UP
  beq @lr
  ldx mrow
  dex
  bpl @row
  ldx #2
@row:
  stx mrow
@tick:
  lda #SFX_CURSOR
  jmp sfx
@lr:
  lda padn
  and #BT_LEFT|BT_RIGHT
  beq @r
  ldx mrow
  beq @diff
  dex
  beq @sky
@lang:
  jsr fliplang
  jmp @re
@diff:
  ldx io_diff
  and #BT_LEFT
  bne :+
  inx
  cpx #3
  bcc @sd
  ldx #0
  beq @sd
: dex
  bpl @sd
  ldx #2
@sd:
  stx io_diff
  jsr diffdirty
  jmp @tick
@sky:
  ldx io_page
  and #BT_LEFT
  beq @up
: dex
  bpl :+
  ldx #7
: jsr unlocked
  bcc :--
  bcs @ss
@up:
  inx
  cpx #8
  bcs :+
  jsr unlocked
  bcs @ss
: ldx #0
@ss:
  stx io_page
  lda mdirty
  ora #12
  sta mdirty
  jmp @tick
@r:
  rts
diffdirty:
  lda mdirty
  ora #3
  sta mdirty
  rts

polldiff:             ; 下画面から：難しさ
  ldx io_odiff
  beq @r
  lda #0
  sta io_odiff
  dex
  cpx #3
  bcs @r
  cpx io_diff
  beq @r
  stx io_diff
  jsr diffdirty
  jsr save_game
  lda #SFX_CURSOR
  jmp sfx
@r:
  rts
polllang:             ; 下画面から：言葉 → 変わったら C=1
  lda io_olang
  beq @n
  ldx #0
  stx io_olang
  cmp #3
  bcs @n
  and #1
  cmp io_lang
  sta io_lang
  php
  jsr save_game
  plp
  beq @n
  sec
  rts
@n:
  clc
  rts
fliplang:
  lda io_lang
  eor #1
  sta io_lang
  lda #SFX_CURSOR
  jsr sfx
  jmp save_game

; いま指している行の頭に，光る花
menu_cursor:
  lda #12
  sta t0
  lda mrow
  asl
  asl
  asl
  asl
  adc #19
  sta t1
  lda sc_t
  and #16
  lsr
  lsr
  lsr
  lsr
  ora #2
  sta t2
  lda #SL_ORB*2+1
  jmp put

; 変わった行を 1 コマに 1 つ書く
menu_put:
  lda vlen
  bne @r
  lsr mdirty
  bcs @diff
  lsr mdirty
  bcs @note
  lsr mdirty
  bcs @sky
  lsr mdirty
  bcs @rank
@r:
  rts
@diff:
  asl mdirty
  lda io_diff
  ldx #<MR_DIFF
  ldy #MW
  bne mputs
@note:
  asl mdirty
  asl mdirty
  lda io_diff
  clc
  adc #3
  ldx #<MR_NOTE
  ldy #26
  bne mputs
@sky:
  asl mdirty
  asl mdirty
  asl mdirty
  lda io_page
  clc
  adc #6
  ldx #<MR_SKY
  ldy #MW
  bne mputs
@rank:
  lda #1
  sta vbuf
  lda #>(MR_SKY+18)
  sta vbuf+1
  lda #<(MR_SKY+18)
  sta vbuf+2
  lda io_page
  asl
  asl
  tay
  ldx #4
  lda io_rec+3,y
  bpl :+
  and #3
  tax
: lda rkt,x
  sta vbuf+3
  lda #0
  sta vbuf+4
  inc vlen
  rts
; 文 A を，番地の下位 X（$20xx），幅 Y に．上の行には濁点を書く
mputs:
  stx t0
  sty t1
  ldx io_lang
  beq :+
  clc
  adc #14
: tax
  lda mtx_lo,x
  sta ptr
  lda mtx_hi,x
  sta ptr+1
  lda t1
  sta vbuf
  tax
  sta vbuf+3,x        ; 2 件目（濁点の行）
  lda #$20
  sta vbuf+1
  sta vbuf+4,x
  lda t0
  sta vbuf+2
  sec
  sbc #32
  sta vbuf+5,x
  lda #3
  sta t2              ; 字の書き先
  txa
  clc
  adc #6
  sta t3              ; 濁点の書き先
  ldy #0
@c:
  lda (ptr),y
  cmp #$ff
  beq @pad
  ldx t2
  sta vbuf,x
  iny
  lda (ptr),y
  ldx t3
  sta vbuf,x
  iny
  bne @n
@pad:
  lda #T_SPACE
  ldx t2
  sta vbuf,x
  ldx t3
  sta vbuf,x
@n:
  inc t2
  inc t3
  dec t1
  bne @c
  ldx t3
  lda #0
  sta vbuf,x
  inc vlen
  rts
