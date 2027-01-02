;==============================================================================
; UI: タイトル・選曲・リザルト（バンク0, $8000）
;==============================================================================
wave_tab:	.db 4,5,6,7,7,7,6,5,4,2,1,0,0,0,1,2

menu_music:
	lda <song_on
	beq .start
	lda <song_f+1
	cmp #HIGH(menu_loop)
	bcc .ret
	bne .start
	lda <song_f
	cmp #LOW(menu_loop)
	bcc .ret
.start:	jsr snd_stop_safe
	lda #LOW(menu_hdr)
	sta <ptr
	lda #HIGH(menu_hdr)
	sta <ptr+1
	lda #$37		; 題名の曲は1本の旋律なので，和音とこだまは鳴らさない
	sta <snd_part
	jsr snd_start
	lda #150		; 助走を飛ばす
	sta <song_f
	ldx #4
.w:	sta tr_wait,x
	dex
	bpl .w
	lda #0
	sta <snd_lock
.ret:	rts

snd_stop_safe:			; NMI のサウンド処理を止めてから状態を書き換える（snd_lock は呼び出し側が戻す）
	lda #1
	sta <snd_lock
	jmp snd_stop

; 直接描画（表示OFF中）: ptr2 → [上位, 下位, 長さ, 文字...]
puts_d:	ldy #0
	lda [ptr2],y
	sta PPUADDR
	iny
	lda [ptr2],y
	sta PPUADDR
	iny
	lda [ptr2],y
	tax
	iny
.l:	lda [ptr2],y
	sta PPUDATA
	iny
	dex
	bne .l
	rts

;------------------------------------------------------------------------------
title_enter:
	jsr ppu_off
	lda #0
	sta io_scene
	lda #LOW(scr_title)
	sta <ptr
	lda #HIGH(scr_title)
	sta <ptr+1
	jsr load_nt
	jsr load_pal
	jsr menu_music
	; ラスターリスト: ロゴ帯（4ラインごとに横ゆれ）→ 文字帯 → 床（行ごとに速度の違う横流れ）
	ldx #0
	lda #7
.r1:	sta ras_line,x
	clc
	adc #4
	pha
	lda #PG_TITLE
	sta ras_pg,x
	pla
	inx
	cpx #24
	bne .r1
	lda #103
	sta ras_line,x
	lda #PG_FONT
	sta ras_pg,x
	lda #0
	sta ras_x,x
	inx
	lda #166
.r2:	sta ras_line,x
	clc
	adc #8
	pha
	lda #PG_FONT
	sta ras_pg,x
	pla
	inx
	cpx #32
	bne .r2
	lda #222		; 床の下は横流れを戻す
	sta ras_line,x
	lda #PG_FONT
	sta ras_pg,x
	lda #0
	sta ras_x,x
	inx
	stx <ras_n
	lda #PG_TITLE
	sta <ras_page0
	jsr ppu_on
.loop:	jsr menu_music
	; ゆれ
	ldx #23
.w:	txa
	clc
	adc <frame_cnt
	lsr a
	and #15
	tay
	lda wave_tab,y
	sta ras_x,x
	dex
	bpl .w
	; 床
	ldx #0
	lda #0
	sta <t0
.f:	clc
	lda <t0
	adc <frame_cnt
	sta <t0
	lsr a
	sta ras_x+25,x
	inx
	cpx #7
	bne .f
	lda <sys_trig
	and #$10
	ora tk_act
	bne .go
	lda #0
	sta <sys_trig
	jsr frame_end
	jmp .loop
.go:	jmp select_enter

;------------------------------------------------------------------------------
select_enter:
	jsr ppu_off
	lda #1
	sta io_scene
	lda #LOW(scr_select)
	sta <ptr
	lda #HIGH(scr_select)
	sta <ptr+1
	jsr load_nt
	jsr load_pal
	jsr menu_music
	; 曲名一覧（行 6,7,8,... 列 8．12 曲まで）
	ldx #0
	stx <t0
	lda #$C8
	sta <t1
	lda #$20
	sta <t2
.sl:	lda <t2
	sta PPUADDR
	lda <t1
	sta PPUADDR
	ldy #15
.sc:	lda song_titles,x
	sta PPUDATA
	inx
	dey
	bne .sc
	clc
	lda <t1
	adc #32
	sta <t1
	bcc .s2
	inc <t2
.s2:	inc <t0
	lda <t0
	cmp #NUM_SONGS
	bne .sl
	lda #PG_FONT
	sta <ras_page0
	lda #$80
	sta <quit_t
	jsr ppu_on
	jsr sel_draw
	jsr frame_end
.loop:	jsr menu_music
	lda tk_act
	beq .pd
	pha
	jsr tk_apply
	lda #0
	sta tk_act
	pla
	cmp #2
	bne .t3
	jmp play_enter
.t3:	cmp #3
	beq .t4
	jmp .i7
.t4:	jmp title_enter
.pd:	lda #$20		; SELECT は演奏中の円盤なので，題名へ戻るのは長押しだけ
	jsr quit_chk
	bcc .nq
	jmp title_enter
.nq:	lda <sys_trig
	bne .some
	jmp .idle
.some:	and #$08
	beq .i1
	dec <sel_song
	bpl .i1
	lda #NUM_SONGS-1
	sta <sel_song
.i1:	lda <sys_trig
	and #$04
	beq .i2
	inc <sel_song
	lda <sel_song
	cmp #NUM_SONGS
	bcc .i2
	lda #0
	sta <sel_song
.i2:	lda <sys_trig
	and #$02
	beq .i3
	inc <sel_diff
	lda <sel_diff
	cmp #3
	bcc .i3
	lda #0
	sta <sel_diff
.i3:	lda <sys_trig
	and #$40
	beq .i4
	inc <sel_speed
	lda <sel_speed
	cmp #3
	bcc .i4
	lda #0
	sta <sel_speed
.i4:	lda <sys_trig
	and #$80
	beq .i5
	inc <sel_ofs
	lda <sel_ofs
	cmp #7
	bcc .i5
	lda #0
	sta <sel_ofs
.i5:	lda <sys_trig
	and #$01
	beq .i6
	inc <sel_mode
	lda <sel_mode
	cmp #2
	bcc .i6
	lda #0
	sta <sel_mode
.i6:	lda <sys_trig
	and #$10
	beq .i7
	jmp play_enter
.i7:	lda #0
	sta <sys_trig
	jsr sel_draw
.idle:	jsr frame_end
	jmp .loop

sel_draw:
	; カーソル
	lda #0
	sta <t0
	lda #$C6
	sta <t1
	lda #$20
	sta <t2
.c:	lda <t2
	ldx <t1
	ldy #1
	jsr vb_begin
	lda #' '
	ldx <t0
	cpx <sel_song
	bne .c1
	lda #'>'
.c1:	jsr vb_put
	clc
	lda <t1
	adc #32
	sta <t1
	bcc .c2
	inc <t2
.c2:	inc <t0
	lda <t0
	cmp #NUM_SONGS
	bne .c
	; 難易度（行20 列10）とレベル
	lda #$22
	ldx #$8A
	ldy #10
	jsr vb_begin
	lda <sel_diff
	asl a
	sta <t0
	asl a
	adc <t0
	tax
	lda #6
	sta <t0
.d:	lda diff_name,x
	jsr vb_put
	inx
	dec <t0
	bne .d
	lda #' '
	jsr vb_put
	lda #'L'
	jsr vb_put
	lda #'V'
	jsr vb_put
	lda <sel_song
	asl a
	adc <sel_song
	adc <sel_diff
	tax
	lda song_levels,x
	ora #$30
	jsr vb_put
	; 速度（行21 列10）
	lda #$22
	ldx #$CA
	ldy #4
	jsr vb_begin
	lda <sel_speed
	asl a
	asl a
	tax
	lda #4
	sta <t0
.s:	lda speed_name,x
	jsr vb_put
	inx
	dec <t0
	bne .s
	; 判定のずらし（行22 列24）
	lda #$22
	ldx #$D8
	ldy #2
	jsr vb_begin
	sec
	lda <sel_ofs
	sbc #3
	bcs .op
	eor #$FF
	adc #1
	pha
	lda #'-'
	bne .o2
.op:	pha
	lda #'+'
.o2:	jsr vb_put
	pla
	ora #$30
	jsr vb_put
	; AUTO / YOU（行24 列10）
	lda #$23
	ldx #$0A
	ldy #4
	jsr vb_begin
	lda <sel_mode
	asl a
	asl a
	tax
	lda #4
	sta <t0
.a2:	lda mode_name,x
	jsr vb_put
	inx
	dec <t0
	bne .a2
	rts

;------------------------------------------------------------------------------
result_enter:
	jsr ppu_off
	lda #3
	sta io_scene
	lda #0
	sta tk_act
	lda #LOW(scr_result)
	sta <ptr
	lda #HIGH(scr_result)
	sta <ptr+1
	jsr load_nt
	jsr load_pal
	; 判定数（行 8,10,12,14 列 20）・最大コンボ（行16）
	ldx #0
.n:	stx <t0
	lda res_hi,x
	sta PPUADDR
	lda res_lo,x
	sta PPUADDR
	lda res_ofs,x
	tax
	ldy #3
.n2:	lda score,x
	ora #$30
	sta PPUDATA
	inx
	dey
	bne .n2
	ldx <t0
	inx
	cpx #5
	bne .n
	lda #$22
	sta PPUADDR
	lda #$54
	sta PPUADDR
	ldx #0
.sc:	lda score,x
	ora #$30
	sta PPUDATA
	inx
	cpx #6
	bne .sc
	; ランク: 満点（4点×ノート数）の 15/16 以上=S, 13/16=A, 11/16=B, 8/16=C, それ未満=D
	lda <total_notes+1
	lsr a
	sta <t1
	lda <total_notes
	ror a
	lsr <t1
	ror a
	sta <t0			; u = ノート数/4 = 満点/16
	ldx #0
.rk:	lda #0
	sta <t2
	sta <t3
	ldy rank_k,x
.mul:	clc
	lda <t2
	adc <t0
	sta <t2
	lda <t3
	adc <t1
	sta <t3
	dey
	bne .mul
	lda <pts+1
	cmp <t3
	bcc .lo
	bne .hit
	lda <pts
	cmp <t2
	bcs .hit
.lo:	inx
	cpx #4
	bne .rk
.hit:	lda #$22
	sta PPUADDR
	lda #$D4
	sta PPUADDR
	lda rank_ch,x
	sta PPUDATA
	; 星が4つ以上ともっていれば CLEAR
	lda #LOW(txt_clear)
	ldx #HIGH(txt_clear)
	ldy <nstar
	cpy #4
	bcs .cl
	lda #LOW(txt_fail)
	ldx #HIGH(txt_fail)
.cl:	sta <ptr2
	stx <ptr2+1
	jsr puts_d
	lda <autoplay
	beq .na
	lda #LOW(txt_autoplay)
	sta <ptr2
	lda #HIGH(txt_autoplay)
	sta <ptr2+1
	jsr puts_d
.na:	lda #$22		; 七つの星（行20 列20）
	sta PPUADDR
	lda #$94
	sta PPUADDR
	lda io_star
	sta <t0
	ldx #7
.st:	lda #P_STAR0
	lsr <t0
	bcc .st0
	lda #P_STAR1
.st0:	sta PPUDATA
	dex
	bne .st
	lda #PG_FONT
	sta <ras_page0
	jsr menu_music
	jsr ppu_on
.loop:	jsr menu_music
	lda <sys_trig
	and #$10
	ora tk_act
	bne .go
	jsr frame_end
	jmp .loop
.go:	lda tk_act		; 「もう一度」は選曲の画面を通ってすぐ始まる
	cmp #2
	beq .again
	lda #0
	sta tk_act
.again:	jmp select_enter
res_hi:		.db $21,$21,$21,$21,$22
res_lo:		.db $14,$54,$94,$D4,$14
res_ofs:	.db cnt_shine-score, cnt_good-score, cnt_ok-score, cnt_miss-score, max_combo-score
rank_k:		.db 15,13,11,8
rank_ch:	.db "SABCD"
txt_clear:	.db $23,$0B,10,"* CLEAR! *"
txt_fail:	.db $23,$0C,8,"FAILED.."
txt_autoplay:	.db $20,$AB,10,"(AUTOPLAY)"
