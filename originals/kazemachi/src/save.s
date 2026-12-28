; 電池の RAM：設定と面ごとの記録を 2 か所へ交互に書く
; 形：0 'K'（最後に書く） 1 'Z' 2 通し番号 3 版 4 言葉 5 難しさ 6 次の空 7 0 8-39 記録 40 和 41 まぜた値
; 書いている途中で電源が切れても，もう片方の正しい記録が残る
.segment "CODE"
SAVLEN = 40
savhi: .byte $7E,$7F
load_game:            ; 新しいほうの正しい記録を読む．無ければ初めの設定
  lda #1
  sta io_diff
  sta savcur
  lda #$80
  sta $A001
  ldx #0
  jsr savchk
  lda #0
  rol
  sta t4              ; 場所 0 が正しいか
  lda $7E02
  sta t5
  ldx #1
  jsr savchk
  bcc @no1
  ldx #1
  lda t4
  beq @use
  lda $7F02           ; 両方正しければ新しいほう（一周しても比べられる）
  sec
  sbc t5
  bpl @use
  ldx #0
  beq @use
@no1:
  ldx #0
  lda t4
  beq @done
@use:
  stx savcur
  lda savhi,x
  sta ptr+1
  lda #0
  sta ptr
  ldy #2
  lda (ptr),y
  sta savseq
  ldy #4
  lda (ptr),y
  and #1
  sta io_lang
  iny
  lda (ptr),y
  cmp #3
  bcc :+
  lda #1
: sta io_diff
  iny
  lda (ptr),y
  and #7
  sta sv_sky
  ldy #8
: lda (ptr),y
  sta io_rec-8,y
  iny
  cpy #SAVLEN
  bne :-
  lda #1
  sta io_saved
@done:
  lda #$C0            ; 読めるが書けない
  sta $A001
  rts

savchk:               ; 場所 X が正しいか → C
  lda savhi,x
  sta ptr+1
  ldy #0
  sty ptr
  lda (ptr),y
  cmp #'K'
  bne @bad
  iny
  lda (ptr),y
  cmp #'Z'
  bne @bad
  ldy #3
  lda (ptr),y
  cmp #1
  bne @bad
  jsr savsum
  ldy #SAVLEN
  lda (ptr),y
  cmp t2
  bne @bad
  iny
  lda (ptr),y
  cmp t3
  bne @bad
  sec
  rts
@bad:
  clc
  rts
savsum:               ; 2〜39 の和とまぜた値 → t2,t3
  lda #$5A
  sta t2
  sta t3
  ldy #2
: lda (ptr),y
  clc
  adc t2
  sta t2
  lda t3
  asl
  adc #0
  eor (ptr),y
  sta t3
  iny
  cpy #SAVLEN
  bne :-
  rts

save_game:
  lda #1
  sta io_saved
  lda #$80
  sta $A001
  lda savcur
  eor #1
  tax
  lda savhi,x
  sta ptr+1
  ldy #0
  sty ptr
  tya
  sta (ptr),y         ; まず無効に
  stx t4
  inc savseq
  iny
  lda #'Z'
  sta (ptr),y
  iny
  lda savseq
  sta (ptr),y
  iny
  lda #1
  sta (ptr),y
  iny
  lda io_lang
  sta (ptr),y
  iny
  lda io_diff
  sta (ptr),y
  iny
  lda sv_sky
  sta (ptr),y
  iny
  lda #0
  sta (ptr),y
  iny
: lda io_rec-8,y
  sta (ptr),y
  iny
  cpy #SAVLEN
  bne :-
  jsr savsum
  lda t2
  sta (ptr),y
  iny
  lda t3
  sta (ptr),y
  ldy #0
  lda #'K'            ; 最後に有効にする
  sta (ptr),y
  lda t4
  sta savcur
  lda #$C0
  sta $A001
  rts
