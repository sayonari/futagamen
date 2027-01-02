;==============================================================================
; サウンドドライバ（NMI/IRQ 文脈で動く．メインスレッドからは依頼配列 ks_req/ks_off のみ）
;  声 0: 2A03 パルス1（きらきら）  声 1: 2A03 パルス2・声 2: MMC5 パルスA（キー音2声と，そのこだま）  声 3: MMC5 パルスB（和音．キー音が3つ重なるときだけ貸す）
;  三角=ベース  ノイズ=伴奏ハット/スネア＋キー音スクラッチ（キー音優先）  DMC=伴奏ドラム＋キー音ドラム（後着優先）
;==============================================================================
snd_init:
	lda #$0F
	sta $4015
	lda #3
	sta $5015
	lda #$40
	sta $4017
	sta $4011
	lda #$30
	sta $4000
	sta $4004
	sta $400C
	sta $5000
	sta $5004
	lda #$08
	sta $4001
	sta $4005
	lda #$80
	sta $4008
	lda #0
	sta $5010
	ldx #3
.l:	lda #$FF
	sta v_lasthi,x
	sta v_lane,x
	lda #0
	sta v_state,x
	dex
	bpl .l
	rts

; 曲を止めて全チャンネル消音
snd_stop:
	lda #0
	sta <song_on
	ldx #4
.t:	sta tr_on,x
	dex
	bpl .t
	ldx #7
.r:	sta ks_req,x
	sta ks_off,x
	sta lane_voice,x
	dex
	bpl .r
	sta nz_on
	sta nz_key
	sta nz_hold
	sta nz_mode
	sta tri_gate
	sta tri_base
	sta own3
	sta pd_gate
	sta tri_on
	sta tri_dhi
	sta tri_snd
	ldx #3
.v:	lda #0
	sta v_state,x
	sta v_soft,x
	sta ec_on,x
	sta v_vol,x
	sta v_vph,x
	lda #$FF
	sta v_lane,x
	sta v_step,x
	dex
	bpl .v
	lda #$30
	sta $4000
	sta $4004
	sta $400C
	sta $5000
	sta $5004
	lda #$80
	sta $4008
	lda #$0F
	sta $4015
	rts

; 曲開始: ptr = 5トラックのポインタ表
snd_start:
	ldy #0
	ldx #0
.l:	lda [ptr],y
	sta tr_lo,x
	iny
	lda [ptr],y
	sta tr_hi,x
	iny
	lda #0
	sta tr_wait,x
	lda #1
	sta tr_on,x
	inx
	cpx #5
	bne .l
	lda #0
	sta <song_f
	sta <song_f+1
	sta tr_inst		; 音色は各トラックの先頭で必ず指定される
	sta tr_inst+1
	sta tri_inst
	sta tri_on
	sta tri_dhi
	lda #1
	sta <song_on
	rts

;------------------------------------------------------------------------------
snd_tick:
	lda <song_on
	beq .req
	ldx #4
.trk:	lda tr_on,x
	beq .nx
	inc tr_wait,x
	lda tr_lo,x
	sta <trp
	lda tr_hi,x
	sta <trp+1
.ev:	ldy #0
	lda [trp],y
	cmp tr_wait,x
	bne .sv
	lda #0
	sta tr_wait,x
	iny
	lda [trp],y
	sta <i0
	cpx #3
	bcs .drum
	iny
	lda [trp],y
	sta <i1
	jsr seq_tonal
	lda #3
	bne .adv
.drum:	jsr seq_drum
	lda #2
.adv:	clc
	adc <trp
	sta <trp
	bcc .a2
	inc <trp+1
.a2:	lda tr_on,x
	bne .ev
.sv:	lda <trp
	sta tr_lo,x
	lda <trp+1
	sta tr_hi,x
.nx:	dex
	bpl .trk
.req:	; --- メインスレッドからの依頼
	ldx #7
.rq:	lda ks_off,x
	beq .r2
	lda #0
	sta ks_off,x
	jsr ks_release
.r2:	lda ks_req,x
	beq .r3
	sec
	sbc #1
	sta <kt_snd
	lda #0
	sta ks_req,x
	sta <kt_imm
	sta <kt_dir
	lda ks_req_len,x
	sta <kt_len
	lda ks_req_hold,x
	sta <kt_hold
	jsr ks_trigger
.r3:	dex
	bpl .rq
	; --- こだま（自分の弾いた音が，少し遅れて小さく返る）
	ldx #3
.ec:	lda ec_on,x
	beq .en
	lda <song_f
	cmp ec_t,x
	bne .en
	lda #0
	sta ec_on,x
	lda <snd_part
	and #$40
	beq .en
	ldy #2			; いま弾いている音が使っていない声で
	lda v_state,y
	cmp #1
	bne .eg
	dey
	lda v_state,y
	cmp #1
	beq .en
.eg:	lda #1
	sta v_soft,y
	sta v_state,y
	lda ec_note,x
	sta v_note,y
	lda ec_inst,x
	sta v_inst,y
	lda #0
	sta v_step,y
	sta v_time,y
	sta v_vph,y
	lda #10
	sta v_gate,y
	lda #$FF
	sta v_lane,y
	ldy #6
	jsr part_hit
.en:	dex
	bpl .ec
	; --- 和音の声：貸している間も控えを進め，キー音が鳴り終わったら続きを鳴らす
	lda pd_gate
	beq .pg
	dec pd_gate
.pg:	lda own3
	beq .pz
	lda v_state+3
	bne .pz
	sta own3
	lda #$FF
	sta v_lane+3
	lda pd_gate
	beq .pz
	sta v_gate+3
	lda pd_inst
	sta v_inst+3
	lda pd_note
	sta v_note+3
	lda #0
	sta v_step+3
	sta v_time+3
	sta v_vph+3
	lda #1
	sta v_state+3
.pz:	; --- 各声の更新
	ldx #3
.vu:	jsr voice_upd
	dex
	bpl .vu
	jsr tri_upd
	jmp noise_upd

; パート Y が鳴らしてよければ，回数を数えて A≠0．消えていれば A=0（Z）．X は保存
part_hit:
	lda part_bit,y
	and <snd_part
	beq .r
	lda io_pcnt,y
	clc
	adc #1
	sta io_pcnt,y
	lda #1
.r:	rts
part_bit:	.db $01,$02,$04,$08,$10,$20,$40
tr_voice:	.db 3,0			; トラック → 声
tr_part:	.db 3,5			; トラック → パート

; 伴奏（和音，きらきら，三角）: X=トラック i0=音 i1=引数
seq_tonal:
	lda <i0
	cmp #$FF
	bne .n1
	lda #0
	sta tr_on,x
	rts
.n1:	cmp #$FD
	beq .ret
	cmp #$FE
	bne .note
	cpx #2
	beq .ti
	lda <i1
	sta tr_inst,x
.ret:	rts
.ti:	lda <i1
	sta tri_inst
	rts
.note:	cpx #2
	beq .tri
	; 星が消えていても進めておき，音量だけを voice_upd で消す → 途中でともしても，すぐ加わる
	cpx #0
	bne .nv
	lda tr_inst
	sta pd_inst
	lda <i0
	sta pd_note
	lda <i1
	sta pd_gate
	lda own3		; 貸している間は控えるだけ
	beq .nv
	ldy #3
	jmp part_hit
.nv:	ldy tr_voice,x
	lda tr_inst,x
	sta v_inst,y
	lda <i0
	sta v_note,y
	lda <i1
	sta v_gate,y
	lda #0
	sta v_step,y
	sta v_time,y
	sta v_vph,y
	lda #1
	sta v_state,y
	ldy tr_part,x
	jmp part_hit
.tri:	lda <i0			; 三角波: ここでは状態だけ入れる（レジスタは tri_upd が毎フレーム書く）
	asl a			; bit7 = 土台の音
	lda #0
	rol a
	sta tri_base
	lda <i0
	and #$7F
	sta tri_note
	ldy #0
	jsr part_hit
	lda <i1
	sta tri_gate
	lda #0
	sta tri_time
	sta tri_vph
	lda #1
	sta tri_on
	rts

seq_drum:
	lda <i0
	cmp #$FF
	bne .n1
	lda #0
	sta tr_on,x
	rts
.n1:	cmp #$FD
	beq .x
	cpx #4
	bne .nd
	tay
	lda dmc_part,y
	tay
	jsr part_hit
	beq .x
	lda <i0
	jmp dmc_play
.nd:	and #$7F
	cmp #$40
	bcs .tdrum		; $40 以上 = 三角波の打楽器
	tay
	lda nz_part,y
	tay
	jsr part_hit
	beq .tick
	lda <i0
	and #$7F
.nz:	ldy nz_key
	bne .x			; キー音のノイズが鳴っている間は伴奏ノイズを出さない
	jmp noise_start
.tick:	lda <i0			; 消えているパートでも，拍の頭（bit7）だけは小さく刻む
	bpl .x
	lda #0
	beq .nz
.tdrum:	and #$3F
	sta <i1
	tay
	lda tk_part,y
	tay
	jsr part_hit
	beq .x
	ldy <i1
	lda tdrum_lo,y
	sta tri_dlo
	lda tdrum_hi,y
	sta tri_dhi
	lda #0
	sta tri_dpos
.x:	rts
noise_start:			; A=効果番号 Y=キー音フラグ
	sty nz_key
	cmp #6
	bcs .ext
	tay
	lda nzfx_lo,y
	sta nz_lo
	lda nzfx_hi,y
	sta nz_hi
	lda #0
	beq .go
.ext:	sbc #6			; 6 以上 = 音色集のノイズ（build/inst.asm の nzx_*）
	tay
	lda nzx_lo,y
	sta nz_lo
	lda nzx_hi,y
	sta nz_hi
	lda nzx_mode,y
.go:	sta nz_mode
	lda #0
	sta nz_pos
	lda #1
	sta nz_on
	lda #$F8
	sta $400F
	rts

dmc_play:			; A=サンプル番号（0-3 = キット1，4-7 = キット2，8-12 = キット3）
	and #15
	tay
	lda #$0F
	sta $4015
	sta $4010
	lda dmc_addr,y
	sta $4012
	lda dmc_len,y
	sta $4013
	lda #$1F
	sta $4015
	rts

noise_upd:
	lda nz_on
	beq .ret
	lda nz_lo
	sta <iptr
	lda nz_hi
	sta <iptr+1
.rd:	ldy nz_pos
	lda [iptr],y
	cmp #$FE
	bcc .out
	bne .end
	lda nz_hold		; $FE: 押している間は直前4コマを繰り返す
	beq .end
	tya
	sec
	sbc #4
	sta nz_pos
	jmp .rd
.end:	lda #0
	sta nz_on
	sta nz_key
	lda #$30
	sta $400C
.ret:	rts
.out:	inc nz_pos
	pha
	lsr a
	lsr a
	lsr a
	lsr a
	ora #$30
	sta $400C
	pla
	and #$0F
	ora nz_mode
	sta $400E
	rts

; ノイズ効果: 上位4bit=音量 下位4bit=周期．$FF=終わり $FE=保持ループ
nzfx_lo:	.db LOW(nz0),LOW(nz1),LOW(nz2),LOW(nz3),LOW(nz4),LOW(nz5)
nzfx_hi:	.db HIGH(nz0),HIGH(nz1),HIGH(nz2),HIGH(nz3),HIGH(nz4),HIGH(nz5)
nz0:	.db $62,$32,$12,$FF				; ハット閉
nz1:	.db $62,$52,$42,$42,$32,$32,$22,$22,$12,$12,$FF	; ハット開
nz2:	.db $A6,$87,$66,$57,$46,$37,$26,$16,$FF		; スネアの響き
nz3:	.db $B4,$A3,$94,$83,$74,$73,$64,$63,$54,$53
	.db $44,$43,$34,$33,$24,$23,$14,$13,$FF	; クラッシュ
nz4:	.db $DD,$DB,$D9,$D7,$C5,$B4,$93,$73,$86,$88,$8A,$88,$FE,$FF	; 円盤↑（音が上がる）＋回し続け
nz5:	.db $D3,$D4,$D5,$D7,$C9,$BB,$9D,$7D,$8A,$88,$86,$88,$FE,$FF	; 円盤↓（音が下がる）＋回し続け

;------------------------------------------------------------------------------
; キー音の発音．X=レーン（保存），kt_snd/kt_len/kt_hold/kt_dir/kt_imm
;------------------------------------------------------------------------------
ks_trigger:
	ldy <kt_snd
	lda [ksval_ptr],y
	sta <i1
	lda [kskind_ptr],y
	bmi .noise
	cmp #$40
	bcc .pulse
	stx <i3
	lda <i1
	jsr dmc_play
	ldx <i3
	rts
.noise:	stx <i3
	lda <kt_hold
	sta nz_hold
	lda <kt_dir
	and #$04		; 下向きなら効果5，それ以外は効果4
	lsr a
	lsr a
	clc
	adc #4
	ldy #1
	jsr noise_start
	lda <kt_imm
	beq .nr
	jsr noise_upd
	lda #0
	sta nz_pos
.nr:	ldx <i3
	rts
.pulse:	sta <i0			; 音色
	stx <i3
	lda <i1
	sta io_note
	lda <snd_part		; こだまを予約
	and #$40
	beq .noec
	ldx ec_w
	lda <i1
	sta ec_note,x
	lda <i0
	sta ec_inst,x
	clc
	lda <song_f
	adc <ec_dly
	sta ec_t,x
	lda #1
	sta ec_on,x
	inx
	txa
	and #3
	sta ec_w
	ldx <i3
.noec:
	; 同じレーンが鳴らしている声があれば使い回す
	ldy lane_voice,x
	beq .pick
	txa
	cmp v_lane,y
	beq .got
.pick:	; 声 1・2 から：空き → こだま → 古いほう（押しっぱなしと，今のフレームの音は，なるべく奪わない）
	ldy #2
.f1:	lda v_state,y
	beq .got
	lda v_soft,y
	bne .got
	dey
	bne .f1
	; 2つとも押さえられている → 和音の声を借りる（ジャムの連打では借りない）
	lda <jam_on
	bne .old
	lda v_state+1
	cmp #1
	bne .old
	lda v_state+2
	cmp #1
	bne .old
	ldy #3
	lda own3
	beq .brw
	lda v_state+3
	cmp #1
	beq .old
.brw:	lda #1
	sta own3
	bne .got
.old:	ldy #1
	lda v_time+1
	cmp v_time+2
	bcs .g1			; Y=古いほう
	iny
.g1:	lda v_time,y
	beq .g2
	lda v_gate,y
	bne .got
	lda v_state,y
	cmp #1
	bne .got
.g2:	tya			; もう片方へ．ただし，それが今のフレームの音なら戻る
	eor #3
	tay
	lda v_time,y
	bne .got
	tya
	eor #3
	tay
.got:	ldx <i3
	lda #0
	sta v_soft,y
	txa
	sta v_lane,y
	tya
	sta lane_voice,x
	lda <i0
	sta v_inst,y
	lda <i1
	sta v_note,y
	lda #0
	sta v_step,y
	sta v_time,y
	sta v_vph,y
	lda #1
	sta v_state,y
	sta v_vol,y		; 同じフレームの和音が同じ声を取らないよう，仮の音量を入れておく
	lda <kt_hold
	beq .fin
	lda #0			; 押している間は鳴り続ける
	beq .gs
.fin:	lda <kt_len
	bne .gs
	lda #1
.gs:	sta v_gate,y
	lda <kt_imm
	beq .ret
	tya
	tax
	jsr voice_upd		; その場でレジスタへ（次の NMI を待たない）
	lda #0			; エンベロープは進めない（最初の1コマを次の NMI からやり直す）
	sta v_step,x
	sta v_time,x
	sta v_vph,x
	lda v_gate,x
	beq .g0
	inc v_gate,x
.g0:	ldx <i3
.ret:	rts

; キー音を止める（リリースへ）．X=レーン
ks_release:
	cpx #0
	bne .k
	lda #0
	sta nz_hold
.k:	ldy lane_voice,x
	beq .ret
	txa
	cmp v_lane,y
	bne .ret
	lda v_state,y
	cmp #1
	bne .ret
	lda #2
	sta v_state,y
	lda #1
	sta v_relc,y
.ret:	rts

;------------------------------------------------------------------------------
; 声の更新（1フレーム分のエンベロープを進めてレジスタへ）．X=声（保存）
;------------------------------------------------------------------------------
voice_upd:
	lda v_state,x
	bne .act
	rts
.act:	ldy v_inst,x
	lda inst_env_lo,y
	sta <iptr
	lda inst_env_hi,y
	sta <iptr+1
	ldy v_step,x
	lda [iptr],y
	cmp #$FE
	bcc .adv
	beq .loop
	dey			; $FF: 最後の値を保持
	lda [iptr],y
	jmp .have
.loop:	iny			; $FE n: n 番目へ戻る
	lda [iptr],y
	tay
	sta v_step,x
	lda [iptr],y
.adv:	inc v_step,x
.have:	sta v_env,x
	; --- 音量
	and #$0F
	sta <i4
	lda v_state,x
	cmp #2
	beq .rel
	lda <i4
	sta v_vol,x
	lda v_gate,x
	beq .pit
	dec v_gate,x
	bne .pit
	lda #2
	sta v_state,x
	ldy v_inst,x
	lda inst_rel,y
	sta v_relc,x
	bne .pit
	beq .off		; リリース 0 = 即消音
.rel:	lda <i4
	cmp v_vol,x
	bcs .r1
	sta v_vol,x		; リリース中も元のエンベロープより大きくはしない
.r1:	dec v_relc,x
	bne .pit
	ldy v_inst,x
	lda inst_rel,y
	sta v_relc,x
	lda v_vol,x
	cmp #2
	bcc .off
	dec v_vol,x
	bne .pit
.off:	lda #0
	sta v_state,x
	sta v_vol,x
	; --- 音程: 音 + アルペジオ（音色ごとの4要素表）+ ピッチ列（1/4 半音）
.pit:	lda v_env,x
	asl a
	rol a
	rol a
	and #3
	sta <i1
	lda v_inst,x
	asl a
	asl a
	ora <i1
	tay
	lda inst_arp,y
	clc
	adc v_note,x
	sta <i1
	ldy v_inst,x
	lda inst_pit_lo,y
	sta <trp
	lda inst_pit_hi,y
	sta <trp+1
	ldy v_time,x
	jsr pitch_calc
	; --- 遅れビブラート
	ldy v_inst,x
	lda inst_vdep,y
	beq .nov
	sta <i0
	lda v_time,x
	cmp inst_vdel,y
	bcc .nov
	lda v_vph,x
	clc
	adc inst_vrate,y
	sta v_vph,x
	jsr vib_apply
.nov:	inc v_time,x
	bne .t1
	dec v_time,x
.t1:	lda v_vol,x
	cpx #0
	beq .p5
	cpx #3
	beq .p3
	ldy v_soft,x
	beq .vok
	lsr a
	jmp .vok
.p5:	lda <snd_part		; きらきらの星
	and #$20
	beq .vok
	lda v_vol
	jmp .vok
.p3:	lda own3
	bne .p3k		; 貸しているときはキー音：星に関係なく鳴らす
	lda <snd_part		; 和音の星
	and #$08
	beq .vok
.p3k:	lda v_vol+3
.vok:	sta <i4
	lda v_env,x
	and #$30
	asl a
	asl a
	ora #$30
	ora <i4
	sta <i4			; レジスタ0: デューティ・音量
	cpx #1
	beq .w1
	bcc .w0
	cpx #2
	beq .w2
	; 声3: MMC5 パルスB
	lda <i4
	sta $5004
	lda <i5
	sta $5006
	lda <i2
	cmp v_lasthi+3
	beq .r
	sta v_lasthi+3
	ora #$F8
	sta $5007
.r:	rts
.w0:	lda <i4
	sta $4000
	lda <i5
	sta $4002
	lda <i2
	cmp v_lasthi
	beq .r
	sta v_lasthi
	ora #$F8
	sta $4003
	rts
.w1:	lda <i4
	sta $4004
	lda <i5
	sta $4006
	lda <i2
	cmp v_lasthi+1
	beq .r
	sta v_lasthi+1
	ora #$F8
	sta $4007
	rts
.w2:	lda <i4
	sta $5000
	lda <i5
	sta $5002
	lda <i2
	cmp v_lasthi+2
	beq .r
	sta v_lasthi+2
	ora #$F8
	sta $5003
	rts
;------------------------------------------------------------------------------
; 音程の計算．i1=周期表の番号 trp=ピッチ列（上位 0 = なし．16 個） Y=発音からのフレーム数
; 出力 i5=周期下位 i2=周期上位．i0, i4 を壊す．X は保存
; 音の高さ → 周期の計算
;------------------------------------------------------------------------------
pitch_calc:
	lda #0
	sta <i0			; 端数（1/4 半音 0-3）
	lda <trp+1
	beq .np
	cpy #16
	bcc .p1
	ldy #15
.p1:	lda [trp],y		; 符号つき 1/4 半音
	pha
	and #3
	sta <i0
	pla
	cmp #$80
	ror a
	cmp #$80
	ror a			; 算術右シフト2回 = 半音の整数部
	clc
	adc <i1
	sta <i1
.np:	ldy <i1
	lda per_hi,y
	sta <i2
	lda per_lo,y
	sta <i5
	lda <i0
	beq .ret
	lda <i5			; 隣（半音上）との差の 1/4, 1/2, 3/4 を引く
	sec
	sbc per_lo+1,y
	lsr a
	sta <i4			; 差/2
	lsr a			; 差/4
	ldy <i0
	cpy #2
	bcc .sub
	beq .half
	clc
	adc <i4
	jmp .sub
.half:	lda <i4
.sub:	sta <i4
	lda <i5
	sec
	sbc <i4
	sta <i5
	bcs .ret
	dec <i2
.ret:	rts

; ビブラート．i0=深さ 1-4 A=位相（進めた後） i5/i2=周期（書き換える）．i4 を壊す
vib_apply:
	lsr a
	lsr a
	lsr a
	lsr a
	lsr a
	tay
	lda vib_kind,y
	beq .ret
	sta <sx0
	lda <i5			; d = 周期 >> (9 - 深さ)
	sta <i4
	lda <i2
	ldy <i0
.sh:	dey
	beq .sd
	asl <i4
	rol a
	jmp .sh
.sd:	sta <i4
	lda <sx0
	and #3
	cmp #2
	beq .full
	lda <i4			; 3/4
	asl a
	adc <i4
	lsr a
	lsr a
	sta <i4
.full:	lda <sx0
	bmi .neg
	lda <i5
	clc
	adc <i4
	sta <i5
	bcc .ret
	inc <i2
.ret:	rts
.neg:	lda <i5
	sec
	sbc <i4
	sta <i5
	bcs .ret
	dec <i2
	rts
vib_kind:	.db 0,1,2,1,0,$81,$82,$81	; 0=なし 1=+3/4 2=+1 $81=-3/4 $82=-1

;------------------------------------------------------------------------------
; 三角波の更新（毎フレーム）．音色（頭のオクターブ上げ・ピッチ列・ビブラート）と，割り込む打楽器
;------------------------------------------------------------------------------
tri_upd:
	lda #0
	sta <sx1		; このフレームに鳴らすか
	lda tri_on
	beq .drum
	ldx tri_inst
	lda tri_note
	ldy tri_time
	bne .n1
	clc
	adc tinst_arp0,x
.n1:	sta <i1
	lda tinst_pit_lo,x
	sta <trp
	lda tinst_pit_hi,x
	sta <trp+1
	jsr pitch_calc
	ldx tri_inst
	lda tinst_vdep,x
	beq .nv
	sta <i0
	lda tri_time
	cmp tinst_vdel,x
	bcc .nv
	lda tri_vph
	clc
	adc tinst_vrate,x
	sta tri_vph
	jsr vib_apply
.nv:	inc tri_time
	bne .g
	dec tri_time
.g:	lda <snd_part		; ベースの星．消えていても土台の音は鳴らす
	and #1
	ora tri_base
	beq .g0
	inc <sx1
.g0:	dec tri_gate
	bne .drum
	lda #0
	sta tri_on
.drum:	lda tri_dhi
	beq .out
	sta <trp+1
	lda tri_dlo
	sta <trp
	ldy tri_dpos
	lda [trp],y
	sta <i5
	iny
	lda [trp],y
	sta <i2
	iny
	sty tri_dpos
	iny
	lda [trp],y		; 次が終わりの印か
	cmp #$FF
	bne .d1
	lda #0
	sta tri_dhi
.d1:	inc <sx1
.out:	lda <sx1
	bne .play
	lda tri_snd
	beq .ret
	lda #$80		; リニアカウンタを 0 にして止める（周期 0 で止めるとプチ音が出る）
	sta $4008
	lda #0
	sta tri_snd
.ret:	rts
.play:	lda tri_snd
	bne .w
	lda #$FF
	sta $4008
	sta tri_snd
.w:	lda <i5
	sta $400A
	lda <i2
	ora #$F8
	sta $400B		; 三角波は書いても位相が戻らない
	rts
