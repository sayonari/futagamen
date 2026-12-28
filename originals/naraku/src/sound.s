; 音：4 声の曲＋効果音 2 系統（矩形波 2 と雑音を借りる）
; 列：00-5F 音，60-9F 長さ(n+1)，A0-AF 音色，B0 休み，B1 のばす，B2 くり返し(番地)，B3 終わり
; 音色＝［音量と幅の列，0 で終わり（最後を保つ）］＋［半音の動きの列，$80 で終わり］
.segment "CODE"
play_song:             ; A=曲（$FF=止める）
  cmp songid
  bne :+
  rts
: sta songid
  ldx #0
  stx mus_on
  cmp #$ff
  beq silence
  pha
  lda curA
  sta sfy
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
  lda #$b0
  sta mc_note,x
  lda #0
  sta mc_ins,x
  sta mc_env,x
  dex
  bpl :-
  stx p1hi
  stx p2hi
  lda #0
  sta mtick
  ldx sfy
  stx t6
  BANKA t6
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
sfx:                   ; A=効果音．X,Y を壊さない
  sty sfy
  stx sfxx
  tax
  lda sfxp_hi,x
  beq :+
  lda sfx_pri,x
  cmp sfpp
  bcc :+
  sta sfpp
  lda sfxp_lo,x
  sta sfp
  lda sfxp_hi,x
  sta sfp+1
: lda sfxn_hi,x
  beq :+
  lda sfx_pri,x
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
  bne :+
  jsr fetch
: dex
  bpl @ch
@env:
  ; 矩形波 1
  ldx #0
  jsr voice
  sta $4000
  cmp #$30
  beq @p2
  lda n1
  sta $4002
  lda n2
  cmp p1hi
  beq @p2
  sta p1hi
  sta $4003
@p2:
  ldx #1
  jsr voice
  ldy sfpp
  bne @tri
  sta $4004
  cmp #$30
  beq @tri
  lda n1
  sta $4006
  lda n2
  cmp p2hi
  beq @tri
  sta p2hi
  sta $4007
@tri:
  ldx #2
  jsr voice
  and #$0f
  beq @toff
  lda #$ff
  sta $4008
  lda n1
  sta $400a
  lda n2
  and #7
  sta $400b
  bpl @noi
@toff:
  lda #$80
  sta $4008
@noi:
  lda sfnp
  bne @sfx
  ldy mc_note+3
  cpy #$b0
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
  ldx io_lv            ; 客がわくほど鳴り物も大きく
  clc
  adc lvvol,x
  cmp #15
  bcc :+
  lda #15
: ora #$30
  sta $400c
  iny
  lda (nptr),y
  sta $400e
  lda #8
  sta $400f
  inc mc_env+3
  bne @sfx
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
lvvol: .byte 0, 1, 2, 4

; X=声 → A=音量の値（$30=無音），n1/n2=周期
voice:
  lda mc_note,x
  cmp #$b0
  bcc :+
  lda #$30
  rts
: sta n0
  ldy mc_ins,x
  lda arp_lo,y
  sta nptr
  lda arp_hi,y
  sta nptr+1
  ldy mc_env,x
  cpy #15
  bcc :+
  ldy #15              ; 半音の動きは 16 コマまで
: lda (nptr),y
  clc
  adc n0
  tay
  lda per_lo,y
  sta n1
  lda per_hi,y
  sta n2
  ; 長い音のゆれ
  lda mc_env,x
  cmp #20
  bcc :+
  ldy mc_ins,x
  lda ins_vib,y
  beq :+
  lda frame
  and #7
  cmp #4
  bcc :+
  inc n1
  lda n1
  cmp #$70
  bcc :+
  inc n1
: ldy mc_ins,x
  lda ins_lo,y
  sta nptr
  lda ins_hi,y
  sta nptr+1
  ldy mc_env,x
  lda (nptr),y
  bne :+
  dey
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
  ldy #0
@l:
  lda (nptr),y
  iny
  cmp #$60
  bcc @note
  cmp #$a0
  bcc @len
  cmp #$b0
  bcc @ins
  beq @note
  cmp #$b1
  beq @tie
  cmp #$b2
  beq @jmp
  dey                  ; 終わり
  lda #$b0
  bne @note
@len:
  sbc #$5e             ; （C=0 なので -$5F）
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
  sta mc_note,x
  lda #0
  sta mc_env,x
  cpx #0
  bne :+
  dec p1hi             ; 弾き直し（必ず書き直させる）
: cpx #1
  bne @tie
  lda sfpp
  bne @tie
  dec p2hi
@tie:
  sty n0
  lda mc_len,x
  sta mc_cnt,x
  txa
  asl
  tay
  lda nptr
  clc
  adc n0
  sta mptr,y
  lda nptr+1
  adc #0
  sta mptr+1,y
  rts
