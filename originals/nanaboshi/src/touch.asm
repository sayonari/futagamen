;==============================================================================
; 下画面とのやりとり（$0100-$013F．スタックの底なので使われない）
;   下画面は「今の状態」だけを書く（何度書いても同じ結果になる）．押した回数は tk_cnt を 1 ずつ増やして知らせるので，
;   1コマより短い触り方や，同じコマの中の離して押し直しも取りこぼさない
;==============================================================================
; --- pad_poll から：触っている鍵を足す（i0=レーン）
touch_held:
	lda tk_held
	and #$1E
	ora <i0
	sta <i0
	lda tk_dir
	beq .n
	lda <i0
	ora #1
	sta <i0
.n:	rts

; --- pad_poll から（NMI のときだけ）：触った回数の差を押下にする → tk_e（bit=レーン），i2 に足す
touch_edge:
	ldx #4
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
	ora <i2
	sta <i2
	rts
tk_bit:	.db $01,$02,$04,$08,$10
