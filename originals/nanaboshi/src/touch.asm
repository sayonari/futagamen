;==============================================================================
; 下画面とのやりとり（$0100-$013F．スタックの底なので使われない）と，4ボタンの遊び方
;   下画面は「今の状態」だけを書く（何度書いても同じ結果になる）．押した回数は tk_cnt を 1 ずつ増やして知らせるので，
;   1コマより短い触り方や，同じコマの中の離して押し直しも取りこぼさない
;==============================================================================
; --- pad_poll から：4ボタンの遊び方（十字の左・右と B・A を，7つの鍵の「次に来る音」へ割り振る）
solo_calc:
	lda #0
	sta <so_edge
	ldx #3
.g:	lda <pad1
	and so_bit,x
	beq .off
	lda <so_prev
	and so_bit,x
	bne .n			; 押し続け: 押した瞬間の割り当てのまま
	lda <so_msk,x
	sta <so_lat,x
	ora <so_edge
	sta <so_edge
	jmp .n
.off:	sta <so_lat,x
.n:	dex
	bpl .g
	lda <pad1
	sta <so_prev
	and #$0C
	sta <i1
	lda <so_lat
	ora <so_lat+1
	ora <so_lat+2
	ora <so_lat+3
	sta <i0
	rts
so_bit:	.db $02,$01,$40,$80	; 左 右 B A

; --- pad_poll から：触った鍵を足す（i0=鍵 i1=円盤の向き）
touch_held:
	lda tk_held
	and #$FE
	ora <i0
	and #$FE
	sta <i0
	lda tk_dir
	and #$0C
	ora <i1
	sta <i1
	beq .n
	inc <i0
.n:	rts

; --- pad_poll から（NMI のときだけ）：触った回数の差を押下にする → tk_e（bit=レーン），i2・i3 に足す
touch_edge:
	lda #0
	sta <tk_e
	ldx #7
.l:	lda tk_cnt,x
	cmp tk_seen,x
	beq .n
	sta tk_seen,x
	lda tk_bit,x
	ora <tk_e
	sta <tk_e
.n:	dex
	bpl .l
	lda <tk_e
	beq .r
	and #$FE
	ora <i2
	sta <i2
	lda <tk_e
	lsr a
	bcc .r
	lda tk_tdir
	and #$0C
	ora <i3
	sta <i3
.r:	rts
tk_bit:	.db $01,$02,$04,$08,$10,$20,$40,$80

; --- pad_poll から：長押しの間，同じ手の別のボタンへ移っても帯が切れないように
solo_keep:
	lda <keymode
	beq .r
	lda <pad1
	and #$03
	beq .a
	lda <so_hold
	ora <lanes_now
	sta <lanes_now
.a:	lda <pad1
	and #$C0
	beq .r
	lda <so_hold+1
	ora <lanes_now
	sta <lanes_now
.r:	rts
