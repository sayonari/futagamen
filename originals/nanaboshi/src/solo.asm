;==============================================================================
; プレイ中に毎フレーム呼ぶもの（バンク30 の空き $D420-）：4ボタンの割り振り，判定の知らせ，ボタンの字
;==============================================================================
; 各鍵の先頭の音までのフレーム数（+16，255=遠い・無い）→ ボタンごとの鍵
solo_assign:
	lda <keymode
	bne .go
	rts
.go:	ldx #7
.t:	lda #255
	sta <so_r,x
	lda q_cnt,x
	beq .tn
	txa
	asl a
	asl a
	asl a
	asl a
	ora q_head,x
	tay
	lda q_typ,y
	cmp #T_DEMO
	bcc .tk
	cmp #T_SLIDE
	bne .tn
.tk:	sec
	lda q_tlo,y
	sbc <now
	sta <t0
	lda q_thi,y
	sbc <now+1
	sta <t1
	clc
	lda <t0
	adc #16
	sta <t0
	lda <t1
	adc #0
	bne .tn
	lda <t0
	sta <so_r,x
.tn:	dex
	bne .t
	ldx #3
.g:	stx <t2
	ldy so_first,x
	lda #255
	sta <t0			; その手の鍵のうち一番近い音
.m:	lda so_r,y
	cmp <t0
	bcs .m2
	sta <t0
.m2:	iny
	tya
	cmp so_last,x
	bne .m
	lda <t0
	cmp #255
	bne .have
	lda so_def,x		; 近くに音が無い：決まった鍵を鳴らす
	bne .st
.have:	clc
	adc #3
	sta <t1
	lda #0
	sta <t3
	ldy so_first,x
.k:	lda so_r,y
	cmp <t1
	bcs .k2
	lda <t3
	ora lane_bit,y
	sta <t3
.k2:	iny
	tya
	cmp so_last,x
	bne .k
	cpx #2			; 左手の十字は左右を同時に押せないので，同じ時刻の和音はどちらか1つで両方鳴らす
	bcs .k9
	ldy so_first+0
	cpx #0
	bne .o
	ldy so_first+1
.o:	lda so_r,y
	jsr so_same
	iny
	lda so_r,y
	jsr so_same
.k9:	lda <t3
.st:	sta <so_msk,x
	dex
	bpl .g
	; 長押し中の鍵
	lda #0
	sta <so_hold
	sta <so_hold+1
	ldx #7
.h:	lda holding,x
	beq .hn
	ldy #0
	cpx #5
	bcc .hl
	iny
.hl:	lda lane_bit,x
	ora so_hold,y
	sta so_hold,y
.hn:	dex
	bne .h
	rts
so_same:			; A=その鍵の音まで．t0 と1フレーム以内なら足す
	cmp #255
	beq .r
	sec
	sbc <t0
	clc
	adc #1
	cmp #3
	bcs .r
	lda <t3
	ora lane_bit,y
	sta <t3
.r:	rts
so_first:	.db 1,3,5,6
so_last:	.db 3,5,6,8
so_def:		.db $04,$10,$20,$80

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

; 鍵の下にボタンの名前（4ボタンのとき．画面を消している間）
solo_label:
	lda <keymode
	beq .r
	lda #$23
	sta PPUADDR
	lda #$70
	sta PPUADDR
	ldx #0
.l:	lda so_txt,x
	sta PPUDATA
	inx
	cpx #16
	bne .l
.r:	rts
so_txt:	.db "\\`",' ','<',"<",' ',' ','>',">",' ',' ','B',' ','A','A',' '

mode_name:	.db "4BTN","7KEY","AUTO"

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
	cmp #3
	bcs .r
	sta <sel_mode
.r:	rts
