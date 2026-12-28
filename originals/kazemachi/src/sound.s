; 音：4 声の曲＋効果音 2 系統．緊張 lvl で和音・打楽器が加わる
; 列：00-5C 音，5D 休み，5E のばす，60-7F 長さ(n+1)，80-8F 音色，E0 くり返し(番地)，E1 終わり
.segment "CODE"
play_song:            ; A=曲番号（$FF=止める）
  cmp songid
  bne :+
  rts
: sta songid
  ldx #0
  stx mus_on
  cmp #$ff
  beq silence
  pha
  BANKA #BK_MUS
  pla
  tay
  lda song_tempo,y
  sta mtempo
  tya
  asl
  asl
  asl
  tay
  ldx #0
: lda song_ptr,y
  sta mptr,x
  iny
  inx
  cpx #8
  bne :-
  ldx #3
: lda #1
  sta mc_len,x
  sta mc_cnt,x
  lda #$5d
  sta mc_note,x
  lda #0
  sta mc_ins,x
  sta mc_env,x
  sta mc_hold,x
  dex
  bpl :-
  lda #0
  sta mtick
  sta mtick+1
  lda #$ff
  sta p1hi
  sta p2hi
  BANKA #BK_STG
  lda #1
  sta mus_on
  rts
silence:
  lda #$30
  sta $4000
  sta $4004
  sta $400c
  lda #$80
  sta $4008
  rts
sfx:                  ; A=効果音番号．X,Y を壊さない
  sty sfy
  stx sfxx
  tax
  lda sfx_pri,x
  cmp sfpp
  bcc :+
  sta sfpp
  lda sfxp_lo,x
  sta sfp
  lda sfxp_hi,x
  sta sfp+1
: lda sfx_pri,x
  cmp sfnp
  bcc :+
  sta sfnp
  lda sfxn_lo,x
  sta sfn
  lda sfxn_hi,x
  sta sfn+1
: ldx sfxx
  ldy sfy
  rts
.segment "BSS"
sfy: .res 1
sfxx: .res 1
.segment "CODE"

sound:
  lda mus_on
  bne :+
  jmp @sfx
: lda mtick
  clc
  adc mtempo
  sta mtick
  bcc @env
  ldx #3
@ch:
  dec mc_cnt,x
  bne @nx
  jsr fetch
@nx:
  dex
  bpl @ch
@env:
  ; 矩形波1（旋律）
  ldx #0
  jsr envvol
  sta n0
  ldy mc_note
  cpy #$5d
  bcc :+
  lda #$30
  sta $4000
  jmp @p2
: jsr vib
  lda n0
  sta $4000
  lda n1
  sta $4002
  lda per_hi,y
  cmp p1hi
  beq @p2
  sta p1hi
  sta $4003
@p2:
  ldx #1
  jsr envvol
  sta n0
  lda sfpp
  bne @tri            ; 効果音が使用中
  lda lvl
  beq @p2off
  ldy mc_note+1
  cpy #$5d
  bcc :+
@p2off:
  lda #$30
  sta $4004
  bne @tri
: jsr vib
  lda n0
  sta $4004
  lda n1
  sta $4006
  lda per_hi,y
  cmp p2hi
  beq @tri
  sta p2hi
  sta $4007
@tri:
  ldy mc_note+2
  cpy #$5d
  bcc :+
  lda #$80
  sta $4008
  bne @noi
: lda mc_env+2
  cmp #$ff
  beq :+
  inc mc_env+2
: lda mc_ins+2        ; 三角波：1=短く切る
  beq :+
  lda mc_env+2
  cmp #9
  bcc :+
  lda #$80
  sta $4008
  bne @noi
: lda #$ff
  sta $4008
  lda per_lo,y
  sta $400a
  lda per_hi,y
  and #7
  sta $400b
@noi:
  lda sfnp
  bne @sfx
  lda lvl
  cmp #2
  bcc @noff
  ldy mc_note+3
  cpy #$5d
  bcs @noff
  lda drum_lo,y
  sta nptr
  lda drum_hi,y
  sta nptr+1
  lda mc_env+3
  asl
  tay
  lda (nptr),y
  beq @noff
  ora #$30
  sta $400c
  iny
  lda (nptr),y
  sta $400e
  lda #8
  sta $400f
  inc mc_env+3
  jmp @sfx
@noff:
  lda #$30
  sta $400c
@sfx:
  lda sfpp
  beq @s2
  ldy #0
  lda (sfp),y
  beq @pend
  sta $4004
  iny
  lda (sfp),y
  sta $4006
  iny
  lda (sfp),y
  cmp p2hi
  beq :+
  sta p2hi
  sta $4007
: lda sfp
  clc
  adc #3
  sta sfp
  bcc @s2
  inc sfp+1
  bne @s2
@pend:
  sta sfpp
  lda #$30
  sta $4004
  lda #$ff
  sta p2hi
@s2:
  lda sfnp
  beq @done
  ldy #0
  lda (sfn),y
  beq @nend
  sta $400c
  iny
  lda (sfn),y
  sta $400e
  lda #8
  sta $400f
  lda sfn
  clc
  adc #2
  sta sfn
  bcc @done
  inc sfn+1
  bne @done
@nend:
  sta sfnp
  lda #$30
  sta $400c
@done:
  rts

vib:                  ; Y=音 → n1=周期下位（長い音はゆらす）
  lda per_lo,y
  sta n1
  lda mc_env,x
  cmp #18
  bcc :+
  lda frame
  and #7
  cmp #4
  bcc :+
  inc n1
  lda per_lo,y
  cmp #$60
  bcc :+
  inc n1
: rts
envvol:               ; X=声 → A=$400x の値
  ldy mc_ins,x
  lda ins_lo,y
  sta nptr
  lda ins_hi,y
  sta nptr+1
  ldy mc_env,x
  lda (nptr),y
  bne :+
  dey                 ; 0 なら最後の値を保つ
  lda (nptr),y
  rts
: inc mc_env,x
  rts

fetch:
  txa
  asl
  tay
  lda mptr,y
  sta nptr
  lda mptr+1,y
  sta nptr+1
  sty n1
  ldy #0
@l:
  lda (nptr),y
  iny
  cmp #$5e
  bcc @note
  beq @tie
  cmp #$80
  bcc @len
  cmp #$90
  bcc @ins
  cmp #$e0
  beq @jmp
  dey                 ; E1：止まる
  lda #$5d
  bne @note2
@len:
  and #$1f
  clc
  adc #1
  sta mc_len,x
  bne @l
@ins:
  and #$0f
  sta mc_ins,x
  jmp @l
@jmp:
  lda (nptr),y
  pha
  iny
  lda (nptr),y
  sta nptr+1
  pla
  sta nptr
  ldy #0
  jmp @l
@note:
@note2:
  sta mc_note,x
  lda #0
  sta mc_env,x
  cpx #0
  bne :+
  lda #$ff
  sta p1hi
: cpx #1
  bne @tie
  lda sfpp
  bne @tie
  lda #$ff
  sta p2hi
@tie:
  lda mc_len,x
  sta mc_cnt,x
  tya
  ldy n1
  clc
  adc nptr
  sta mptr,y
  lda nptr+1
  adc #0
  sta mptr+1,y
  rts
