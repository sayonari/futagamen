; 表示，文字の板，客席
.segment "CODE"
shout:                 ; A=掛け声（X,Y を壊さない）
  sta sh_q
  cmp #SH_LAUGH
  bne :+
  inc io_laf
  lda #70
  sta audt
  lda #SE_LAUGH
  jmp sfx
: cmp #SH_SHIN
  beq :+
  lda #50
  sta audt
  lda #SE_KAKE
  jmp sfx
: rts
; 客席：掛け声の札（面 1 の 24-25 行）と，人の動き
audience:
  lda audt
  beq :+
  dec audt
: ldx io_lv
  lda frame
  and audm,x
  bne @sh
  lda audt
  beq @calm
  lda aud
  cmp #2
  beq :+
  lda #2
  bne @st
: lda #3
  bne @st
@calm:
  lda io_lv
  beq @st
  cmp #3
  beq @hot
  lda aud
  eor #1
  and #1
  bpl @st
@hot:
  ldx aud
  lda hotn,x
@st: sta aud
@sh:
  lda sh_t
  beq @new
  dec sh_t
  bne @r
  lda vlen
  cmp #40
  bcc :+
  inc sh_t
  rts
: ldx sh_id            ; 札を片づけて，客の絵に戻す
  jmp shout_draw0
@new:
  lda sh_q
  beq @r
  lda vlen
  cmp #40
  bcs @r
  lda st_n
  bne @r
  lda sh_q
  sta sh_id
  lda #0
  sta sh_q
  lda #56
  sta sh_t
  inc io_shs
  lda sh_id
  sta io_shid
  ; 札の絵：12x2，1 枚 24 種（続き番号）
  lda #0
  sta t5
: jsr shadr
  lda #12
  jsr vhead
  ldy sh_id
  lda shtile-1,y
  ldy t5
  beq :+
  clc
  adc #12
: ldy #12
: sta vbuf,x
  inx
  clc
  adc #1
  dey
  bne :-
  inc t5
  lda t5
  cmp #2
  bne :---
@r: rts
audm: .byte 31, 31, 15, 7
hotn: .byte 1, 2, 3, 2
shpos: .byte 6, 18, 12, 8, 17, 14, 10
shadr:
  ldx sh_id
  lda shpos,x
  sta t2
  lda t5
  beq :+
  lda #$20
: clc
  adc t2
  sta t2
  lda #$27
  sta t3
  rts
shout_draw0:
  lda #0
  sta t5
: jsr shadr
  lda #12
  jsr vhead
  lda t2
  and #31
  ldy t5
  beq :+
  ora #32
: tay
  lda #12
  sta t4
: lda aud_nt,y
  sta vbuf,x
  inx
  iny
  dec t4
  bne :-
  inc t5
  lda t5
  cmp #2
  bne :---
  rts

hud_run:
  lda vlen
  cmp #44
  bcs @r
  lda st_n
  bne @r
  inc hudi
  lda hudi
  and #7
  tax
  lda hudl,x
  sta ptr
  lda hudh,x
  sta ptr+1
  jmp (ptr)
@r: rts
hudl: .lobytes h_hp, h_ki, h_sc, h_cap, h_heat, h_ki, h_boss, h_cap
hudh: .hibytes h_hp, h_ki, h_sc, h_cap, h_heat, h_ki, h_boss, h_cap
h_hp:
  lda hp
  cmp hud
  beq @r
  sta hud
  lda #$41
  sta t2
  lda #$23
  sta t3
  lda #7
  jsr vhead
  ldy #0
@a: lda #T_LAN1
  cpy hp
  bcc :+
  lda #T_LAN0
  cpy io_hpm
  bcc :+
  lda #1
: sta vbuf,x
  inx
  iny
  cpy #7
  bne @a
  lda #$61
  sta t2
  lda #7
  jsr vhead
  ldy #0
@b: lda #T_LAN1+1
  cpy hp
  bcc :+
  lda #T_LAN0+1
  cpy io_hpm
  bcc :+
  lda #1
: sta vbuf,x
  inx
  iny
  cpy #7
  bne @b
@r: rts
; A=値, Y=枚数 → 目もり（1 枚 4 つ）
gauge:
  sta t4
gauge2:
: lda t4
  cmp #4
  bcc :+
  lda #4
: pha
  clc
  adc #T_GAUGE
  sta vbuf,x
  inx
  pla
  sta t0
  lda t4
  sec
  sbc t0
  sta t4
  dey
  bne :--
  rts
h_ki:
  lda ki
  cmp kimax
  bne :+
  lda frame            ; たまったら顔が光る
  and #8
  ora #$80
: cmp hud+1
  beq @r
  sta hud+1
  lda #$6a
  sta t2
  lda #$23
  sta t3
  lda #4
  jsr vhead
  lda ki
  ldy #4
  jsr gauge
  lda #$48
  sta t2
  lda #2
  jsr vhead
  lda hud+1
  cmp #$88
  lda #T_FACE
  bcc :+
  lda #T_FACE2
: sta vbuf,x
  clc
  adc #1
  sta vbuf+1,x
@r: rts
h_heat:
  lda heat
  lsr
  lsr
  cmp hud+2
  beq @r
  sta hud+2
  lda #$72
  sta t2
  lda #$23
  sta t3
  lda #6
  jsr vhead
  lda hud+2
  ldy #6
  jsr gauge
@r: rts
h_sc:
  ldx #5
: lda sc,x
  cmp hud+4,x
  bne @d
  dex
  bpl :-
  rts
@d:
  lda #$79
  sta t2
  lda #$23
  sta t3
  lda #6
  jsr vhead
  ldy #0
: lda sc,y
  sta hud+4,y
  clc
  adc #T_DIG
  sta vbuf,x
  inx
  iny
  cpy #6
  bne :-
  rts
h_boss:
  lda bs_on
  beq :+
  lda io_bhp
  ora #$80
: cmp hud+3
  beq @r
  sta hud+3
  lda io_bhp           ; 相手の体力 0〜48：扇の絵の左右に 6 枚ずつ
  sta t4
  lda #$4a
  jsr @six
  lda #$52
@six:
  sta t2
  lda #$23
  sta t3
  lda #6
  jsr vhead
  ldy #6
  lda bs_on
  beq :+
  jmp gauge2
:
  lda #1
: sta vbuf,x
  inx
  dey
  bne :-
@r: rts
; 下の文字の板（28 字）
h_cap:
  lda capq
  beq @old
  cmp #$ff
  beq @clr
  sta capid
  sta io_cap
  lda #0
  sta capq
  lda #190
  sta capt
@w:
  lda #$22
  sta t2
  lda #$23
  sta t3
  lda #28
  jsr vhead
  lda curA
  pha
  BANKA #BK_SCR
  stx t7
  jsr capadr
  ldx t7
  ldy #0
: lda (ptr),y
  sta vbuf,x
  inx
  iny
  cpy #28
  bne :-
  pla
  tax
  stx t6
  BANKA t6
  rts
@old:
  lda capt
  beq @r
  sec
  sbc #4
  bcs :+
  lda #0
: sta capt
  bne @r
@clr:
  lda #0
  sta capid
  sta io_cap
  sta capq
  beq @w
@r: rts
capadr:                ; ptr = 文の表 + 番号×28（言葉ごと）
  lda #<text_ja
  sta ptr
  lda #>text_ja
  sta ptr+1
  lda lang
  beq :+
  stx t7
  BANKA #BK_BASE       ; 英語の文は別の棚
  ldx t7
  lda #<text_en
  sta ptr
  lda #>text_en
  sta ptr+1
: ldx capid
  beq @r
: lda ptr
  clc
  adc #28
  sta ptr
  bcc :+
  inc ptr+1
: dex
  bne :--
@r: rts
