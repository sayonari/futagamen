;==============================================================================
; プレイ中に呼ぶ小さなもの（バンク30 の空き $D420-）：判定の知らせ，七つの星，長押しで戻る
;==============================================================================
; 判定を1つ下画面へ知らせる（8件の輪）．judge の頭から呼ぶ．X・Y・A は壊さない
io_push:
	pha
	txa
	pha
	lda io_seq
	and #7
	asl a
	tax
	lda <judge_kind
	asl a
	asl a
	asl a
	asl a
	ora <cur_lane
	sta io_ring,x
	lda <autoplay
	bne .z
	lda <judge_kind
	cmp #J_MISS
	beq .z
	lda <t1
	jmp .s
.z:	lda #0
.s:	sta io_ring+1,x
	inc io_seq
	pla
	tax
	pla
	rts

inc3:				; score+Y から3桁の数を +1（999 で止まる）
	lda score+2,y
	clc
	adc #1
	cmp #10
	bcc .s2
	lda score+1,y
	adc #0
	cmp #10
	bcc .s1
	lda score,y
	cmp #9
	bcs .ret
	adc #1
	sta score,y
	lda #0
.s1:	sta score+1,y
	lda #0
.s2:	sta score+2,y
.ret:	rts

score_add:			; A=加える数(1-9) Y=桁位置(0=10万の位 … 5=1の位)
.l:	clc
	adc score,y
	cmp #10
	bcc .st
	sbc #10
	sta score,y
	lda #1
	dey
	bpl .l
	rts
.st:	sta score,y
	rts

mode_name:	.db "YOU ","AUTO"

; 戻るボタンの長押し．A=ボタンのビット → QUIT_HOLD フレーム押し続けていれば C=1
; 画面に入ったときに押したままだったボタンは，いちど離すまで受けない（quit_t=$80）
quit_chk:
	and <pad1
	bne .on
	sta <quit_t
	clc
	rts
.on:	lda <quit_t
	bmi .no
	inc <quit_t
	cmp #QUIT_HOLD
	rts
.no:	clc
	rts

; 曲の七つの区切り（曲データの頭の表）の何番目か
star_chk:
	ldx <sec_i
	cpx #7
	bcs .st
	txa
	asl a
	tay
	lda <now+1
	cmp $8022,y
	bcc .st
	bne .t
	lda <now
	cmp $8021,y
	bcc .st
.t:	inc <sec_i
	lda <sec_i
	sta io_sect
	; 七つの星：NORI が 9 たまるごとに1つともる．5 減るまでは消えない（1つのミスでちらつかないように）．1コマに1つずつ
.st:	ldx <nstar
	cpx #7
	bcs .dn
	lda <gauge
	cmp star_on,x
	bcc .dn
	inx
	bne .set
.dn:	cpx #0
	beq .set
	lda <gauge
	cmp star_off-1,x
	bcs .set
	dex
.set:	stx <nstar
	lda star_mask,x
	sta io_star
	; 下画面で触った星：いまの逆にする
	lda tk_tog
	tax
	eor tk_tseen
	stx tk_tseen
	sta <t0			; 触った bit
	eor #$FF
	sta <t1
	and <f_on
	sta <f_on
	lda <t1
	and <f_off
	sta <f_off
	lda <snd_part
	and <t0
	ora <f_off
	and io_star		; 弾いてともった分と同じになった指定は忘れる
	sta <f_off
	lda <snd_part
	eor #$FF
	and <t0
	ora <f_on
	sta <f_on
	lda io_star
	eor #$FF
	and <f_on
	sta <f_on
	ora io_star
	sta <t0
	lda <f_off
	eor #$FF
	and <t0
	and #$7F
	tax
	lda <now+1		; 旋律が始まるまで（前奏）は，楽団の全員で弾く
	cmp $8037
	bcc .all
	bne .own
	lda <now
	cmp $8036
	bcs .own
.all:	ldx #$7F
.own:	stx <snd_part
	stx io_part
	; 上画面の星（ほかの転送が無いコマに）
	lda <hud_dirty
	bne .r
	lda io_star
	cmp <star_drawn
	beq .r
	sta <star_drawn
	sta <t0
	lda #$22
	ldx #$88		; 行20 列8-14
	ldy #7
	jsr vb_begin
	ldx #7
.d:	lda #P_STAR0
	lsr <t0
	bcc .d0
	lda #P_STAR1
.d0:	jsr vb_put
	dex
	bne .d
.r:	rts
star_on:	.db 9,18,27,36,45,54,63
star_off:	.db 4,13,22,31,40,49,58
star_mask:	.db $00,$01,$03,$07,$0F,$1F,$3F,$7F

; 下画面からの頼み（選曲・開始・戻る）を設定へ写す
tk_apply:
	lda tk_song
	cmp #NUM_SONGS
	bcs .r
	sta <sel_song
	lda tk_diff
	cmp #3
	bcs .r
	sta <sel_diff
	lda tk_speed
	cmp #3
	bcs .r
	sta <sel_speed
	lda tk_adj
	cmp #7
	bcs .r
	sta <sel_ofs
	lda tk_mode
	cmp #2
	bcs .r
	sta <sel_mode
.r:	rts

; スプライトの字と色の表（play.asm の sprites が使う）
light_pal:	.db $23,$20,$20,$21,$21
LT	.func SPR_LETTER0+(\1-'A')*2
words:
word_shine:	.db LT('S'),LT('H'),LT('I'),LT('N'),LT('E'),0
word_good:	.db LT('G'),LT('O'),LT('O'),LT('D'),0
word_ok:	.db LT('O'),LT('K'),0
word_miss:	.db LT('M'),LT('I'),LT('S'),LT('S'),0
word_jam:	.db LT('J'),LT('A'),LT('M'),SPR_LETTER0+36*2,0
word_ofs:	.db 0, word_good-words, word_ok-words, word_miss-words
word_x:		.db 73,77,86,77	; 左の絵の側，線の近く（列の上に出すと，まん中の円盤の音が隠れる）
word_pal:	.db 1,2,0,3
