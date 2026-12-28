;==============================================================================
; プレイ本体（固定バンク $C000）
;==============================================================================
SPEED_TAB:	.db 2,3,4
exrow_lo:	.db $10,$30,$50,$70,$90,$B0,$D0,$F0,$10,$30,$50,$70,$90,$B0,$D0,$F0
	.db $10,$30,$50,$70,$90,$B0,$D0,$F0,$10,$30,$50,$70,$90,$B0
exrow_hi:	.db $5C,$5C,$5C,$5C,$5C,$5C,$5C,$5C,$5D,$5D,$5D,$5D,$5D,$5D,$5D,$5D
	.db $5E,$5E,$5E,$5E,$5E,$5E,$5E,$5E,$5F,$5F,$5F,$5F,$5F,$5F
style_base:	.db T_STYLE0, T_STYLE0+STY_STRIDE, T_STYLE0+STY_STRIDE*2, T_STYLE0+STY_STRIDE*3
typ_style:	.db 0,1,2,3,0,0			; 種別 → 見た目（タップ/長押し/↑/↓/-/スライド）
lane_bit:	.db $01,$02,$04,$08,$10,$20,$40,$80
tint_base:	.db $0C,$07,$04
tint_beat:	.db $1C,$17,$14
diff_name:	.db "EASY  ","NORMAL","HARD  "
speed_name:	.db "X1.0","X1.5","X2.0"
exattr:		.db $22,$11,$11,$11

;------------------------------------------------------------------------------
play_enter:
	jsr ppu_off
	lda #2
	sta io_scene
	ldx #0
	stx <autoplay
	stx <keymode
	lda <sel_mode
	bne .km1
	inc <keymode
.km1:	cmp #2
	bne .km2
	inc <autoplay
.km2:	lda #1
	sta <snd_lock
	jsr snd_stop
	lda #LOW(scr_play)
	sta <ptr
	lda #HIGH(scr_play)
	sta <ptr+1
	jsr load_nt
	; 曲名（UI バンクにある）
	lda #$20
	sta PPUADDR
	lda #$21
	sta PPUADDR
	lda <sel_song
	asl a
	asl a
	asl a
	asl a
	sec
	sbc <sel_song
	tax
	ldy #15
.tl:	lda song_titles,x
	sta PPUDATA
	inx
	dey
	bne .tl
	; 難易度・速度・AUTO（行22）
	lda #$22
	sta PPUADDR
	lda #$C0
	sta PPUADDR
	lda <sel_diff
	asl a
	sta <t0
	asl a
	adc <t0
	tax
	ldy #6
.dl:	lda diff_name,x
	sta PPUDATA
	inx
	dey
	bne .dl
	lda #' '
	sta PPUDATA
	lda <sel_speed
	asl a
	asl a
	tax
	ldy #4
.sl:	lda speed_name,x
	sta PPUDATA
	inx
	dey
	bne .sl
	lda #' '
	sta PPUDATA
	lda <sel_mode
	asl a
	asl a
	tax
	ldy #4
.al2:	lda mode_name,x
	sta PPUDATA
	inx
	dey
	bne .al2
	jsr solo_label
	; --- 曲バンクへ切替
	lda <sel_song
	asl a
	clc
	adc #$80|BANK_SONG0
	sta $5114
	adc #1
	sta $5115
	lda $8010
	sta <kskind_ptr
	lda $8011
	sta <kskind_ptr+1
	lda $8012
	sta <ksval_ptr
	lda $8013
	sta <ksval_ptr+1
	lda $8014
	sta <jam_ptr
	lda $8015
	sta <jam_ptr+1
	lda $8016
	sta <end_f
	lda $8017
	sta <end_f+1
	lda $8018
	sta <beat_len
	lda $8019
	sta <beat_len+1
	lda $801A
	sta <stage_id
	lda <sel_diff
	asl a
	tax
	lda $800A,x
	sta <ch_ptr
	lda $800B,x
	sta <ch_ptr+1
	lda $801B,x
	sta <total_notes
	lda $801C,x
	sta <total_notes+1
	; ステージ
	ldx <stage_id
	lda stage_page,x
	sta <stage_base
	sta <stage_top
	sta <stage_bot
	lda stage_nfrm,x
	sta <stage_n
	lda stage_divt,x
	sta <stage_div
	jsr load_pal
	lda <stage_id
	asl a
	adc <stage_id
	tax
	lda stage_pal,x
	sta palbuf+13
	sta <tint+3
	lda stage_pal+1,x
	sta palbuf+14
	sta <tint+4
	lda stage_pal+2,x
	sta palbuf+15
	sta <tint+5
	; ステージの属性（NT 行4-19, 列0-15 → 属性行1-4, 列0-3）
	lda <stage_id
	asl a
	asl a
	asl a
	asl a
	tax
	lda #$C8
	sta <t0
	lda #4
	sta <t1
.ar:	lda #$23
	sta PPUADDR
	lda <t0
	sta PPUADDR
	ldy #4
.ac:	lda stage_attr,x
	sta PPUDATA
	inx
	dey
	bne .ac
	clc
	lda <t0
	adc #8
	sta <t0
	dec <t1
	bne .ar
	; --- 変数初期化
	ldx #0
	txa
.z1:	sta $0700,x		; プレイ用の配列をまとめて消す
	inx
	bne .z1
	ldx #25
.z2:	sta score-1,x
	dex
	bne .z2
	sta <song_f
	sta <song_f+1
	sta <scr_fine
	sta <scr_c
	sta <scr_c+1
	sta <nrow
	sta <row_h
	sta <row_h+1
	sta <chart_done
	sta <jam_draw
	sta <jam_on
	sta <combo_bin
	sta <combo_bin+1
	sta <judge_timer
	sta <pts
	sta <pts+1
	sta <stage_f
	sta <stage_cnt
	sta <beat_acc
	sta <beat_acc+1
	sta <beat_timer
	sta <hud_dirty
	sta <ev_H
	sta <ev_H+1
	sta <ev_T
	sta <ev_T+1
	sta <last_cells
	lda #7
	sta <scr_ring
	lda #29
	sta <draw_ring
	lda #24
	sta <gauge
	lda #1
	sta <snd_level
	ldx <sel_speed
	lda SPEED_TAB,x
	sta <scr_v
	sec
	lda <sel_ofs
	sbc #3
	sta <judge_ofs
	ldx #7
.aq:	txa
	asl a
	asl a
	asl a
	asl a
	sta armed_q,x
	dex
	bpl .aq
	ldx #2
.tn:	lda tint_base,x
	sta <tint,x
	dex
	bpl .tn
	; --- ExRAM: モード2（普通の RAM）で初期化してからモード0へ
	lda #2
	sta $5104
	lda #0
	tax
.e1:	sta $5C00,x
	sta $5D00,x
	sta $5E00,x
	sta $5F00,x
	inx
	bne .e1
	ldx #0
.e2:	txa
	and #7
	cmp #4
	bcc .e3
	tay
	lda exattr-4,y
	sta $5FC0,x
.e3:	inx
	cpx #64
	bne .e2
	jsr ev_first
.pre:	jsr draw_one_row
	lda <nrow
	cmp #27
	bcc .pre
	lda #0
	sta $5104
	; --- 開始
	lda #$00
	sta <ptr
	lda #$80
	sta <ptr+1
	jsr snd_start
	lda #0
	sta <snd_lock
	lda #1
	sta <scr_mode
	lda <autoplay
	eor #1
	sta <input_on
	jsr hud_gauge
	jsr ppu_on

;------------------------------------------------------------------------------
play_loop:
	lda <frame_cnt
	sta <ui_t
.sn:	lda <song_f+1		; 16bit の曲フレームを NMI と食い違わないよう写す
	ldx <song_f
	cmp <song_f+1
	bne .sn
	sta <now+1
	stx <now
	jsr judge_all
	jsr solo_assign
	jsr sustain_check
	jsr hud_update
	jsr stage_anim
	jsr sprites
	; 行の描き足し（ExRAM は描画中しか書けない → 最初の IRQ を過ぎるまで待つ）
.wi:	lda <inframe
	bne .dr
	lda <frame_cnt
	cmp <ui_t
	beq .wi
	bne .nd
.dr:	sec
	lda <nrow
	sbc <scr_c
	cmp #27
	bcs .nd
	jsr draw_one_row
.nd:	; 終了判定
	lda <now+1
	cmp <end_f+1
	bcc .cont
	bne .end
	lda <now
	cmp <end_f
	bcs .end
.cont:	lda tk_act
	cmp #3
	beq .abort
	lda <sys_trig
	and #$10
	bne .abort
	jsr frame_end
	jmp play_loop
.end:	jsr ppu_off
	lda #1
	sta <snd_lock
	jsr snd_stop
	jsr map_ui
	jmp result_enter
.abort:	lda #0
	sta tk_act
	jsr ppu_off
	lda #1
	sta <snd_lock
	jsr snd_stop
	jsr map_ui
	jmp select_enter

;------------------------------------------------------------------------------
; 譜面: 最初のイベントの時刻を読む / 次へ進める
;------------------------------------------------------------------------------
ev_first:
	ldy #0
	lda [ch_ptr],y
ev_add:				; A=差分フレーム → ev_T, ev_H を進める
	sta <t0
	clc
	adc <ev_T
	sta <ev_T
	bcc .a
	inc <ev_T+1
.a:	ldx <scr_v
.m:	clc
	lda <ev_H
	adc <t0
	sta <ev_H
	bcc .b
	inc <ev_H+1
.b:	dex
	bne .m
	rts

ev_next:
	clc
	lda <ch_ptr
	adc #4
	sta <ch_ptr
	bcc ev_first
	inc <ch_ptr+1
	bne ev_first

;------------------------------------------------------------------------------
; レーン1行（8px）を ExRAM へ描く．ノートは 3 セル（下A/本体B/上C）で表し，
; 微スクロールは CHR ページ（8通りの事前シフト）で行うので，行はタイル単位でしか動かない
;------------------------------------------------------------------------------
draw_one_row:
	ldy <draw_ring
	lda exrow_lo,y
	sta <ptr
	lda exrow_hi,y
	sta <ptr+1
	iny
	cpy #30
	bcc .p2
	ldy #0
.p2:	lda exrow_lo,y		; 1つ下の行（A セル用）
	sta <ptr2
	lda exrow_hi,y
	sta <ptr2+1
	; 1. 地
	ldx #15
.fill:	txa
	and #1
	ldy <jam_draw
	beq .f2
	ora #T_JAM
.f2:	sta rowbuf,x
	dex
	bpl .fill
	; 2. 長押しの帯と，前の行からの持ち越し（C セル）
	ldx #7
.cb:	txa
	asl a
	tay
	lda carry_t,x
	sta <t0
	lda #0
	sta carry_t,x
	lda body_rows,x
	beq .nb
	dec body_rows,x
	lda <t0
	bne .put		; 長押しの頭の上側（帯つき C セル）
	lda body_rows,x
	bne .bd
	lda #T_ENDA		; 帯の上端
	bne .put
.bd:	lda #T_BODY
	bne .put
.nb:	lda <t0
	beq .c3
.put:	sta rowbuf,y
	clc
	adc #1
	sta rowbuf+1,y
.c3:	dex
	bpl .cb
	; 3. この行に下端があるノート
.ev:	lda <chart_done
	bne .wr
	sec
	lda <ev_H
	sbc <row_h
	sta <t1			; o = 行内の高さ 0-7
	lda <ev_H+1
	sbc <row_h+1
	bne .wr
	lda <t1
	cmp #8
	bcs .wr
	ldy #1
	lda [ch_ptr],y
	pha
	and #$0F
	sta <t2			; レーン
	pla
	lsr a
	lsr a
	lsr a
	lsr a
	sta <t3			; 種別
	cmp #T_END
	bne .e1
	lda #1
	sta <chart_done
	bne .wr
.e1:	cmp #T_NOP
	beq .nx
	cmp #T_JAMON
	bne .e2
	lda #1
	sta <jam_draw
	bne .push
.e2:	cmp #T_JAMOFF
	bne .e3
	lda #0
	sta <jam_draw
	beq .push
.e3:	cmp #T_DEMO
	beq .push
	cmp #T_GHOST
	beq .push
	jsr draw_note
.push:	jsr q_push
.nx:	jsr ev_next
	jmp .ev
.wr:	ldy #15
.w:	lda rowbuf,y
	sta [ptr],y
	dey
	bpl .w
	dec <draw_ring
	bpl .r1
	lda #29
	sta <draw_ring
.r1:	clc
	lda <row_h
	adc #8
	sta <row_h
	bcc .r2
	inc <row_h+1
.r2:	inc <nrow
	rts

draw_note:			; t1=o t2=レーン t3=種別
	ldx <t3
	lda typ_style,x
	tax
	lda style_base,x
	sta <t4
	lda <t2
	asl a
	tax			; 列
	lda <t1
	asl a
	clc
	adc <t4
	sta <t5			; base + o*2
	adc #OFF_B
	sta rowbuf,x
	adc #1
	sta rowbuf+1,x
	lda <t1
	cmp #7
	bcs .noa
	txa
	tay
	lda <t5
	sta [ptr2],y
	iny
	adc #1
	sta [ptr2],y
.noa:	ldx <t2
	lda <t1
	cmp #4
	bcc .noc
	lda <t5
	clc
	adc #OFF_C-8
	sta carry_t,x
.noc:	lda <t3
	cmp #T_HOLD
	bne .ret
	; 帯の行数 = ceil((o + len*v)/8) - 1
	ldy #3
	lda [ch_ptr],y
	sta <t6
	lda <t1
	sta <t4
	lda #0
	sta <t5
	ldy <scr_v
.m:	clc
	lda <t4
	adc <t6
	sta <t4
	bcc .m2
	inc <t5
.m2:	dey
	bne .m
	clc
	lda <t4
	adc #7
	sta <t4
	bcc .m3
	inc <t5
.m3:	lsr <t5
	ror <t4
	lsr <t5
	ror <t4
	lsr <t5
	ror <t4
	ldy <t4
	dey
	tya
	sta body_rows,x
.ret:	rts

q_push:				; 現在の譜面イベントをレーン t2 の待ち行列へ
	ldx <t2
	lda q_cnt,x
	cmp #16
	bcs .full
	clc
	adc q_head,x
	and #15
	sta <t4
	txa
	asl a
	asl a
	asl a
	asl a
	ora <t4
	tax
	lda <ev_T
	sta q_tlo,x
	lda <ev_T+1
	sta q_thi,x
	lda <t3
	sta q_typ,x
	ldy #2
	lda [ch_ptr],y
	sta q_snd,x
	iny
	lda [ch_ptr],y
	sta q_len,x
	ldx <t2
	inc q_cnt,x
.full:	rts

;------------------------------------------------------------------------------
; 判定
;------------------------------------------------------------------------------
judge_all:
	ldx #7
.lane:	stx <cur_lane
	lda #0
	sta <pressed
	lda press_cnt,x
	cmp press_seen,x
	beq .np
	sta press_seen,x
	inc <pressed
.np:	jsr lane_hold
	jsr lane_head
	jsr lane_head
	lda <pressed		; 空打ち・ジャム中の打鍵
	beq .nx
	lda <jam_on
	beq .nx
	lda jam_hits
	cmp #48
	bcs .nx
	inc jam_hits
	lda #1
	ldy #4
	jsr score_add
	ldx <cur_lane
	lda #6
	sta flash,x
	lda #1
	sta flash_pal,x
.nx:	ldx <cur_lane
	dex
	bpl .lane
	rts

q_pop:
	ldx <cur_lane
	dec q_cnt,x
	lda q_head,x
	clc
	adc #1
	and #15
	sta q_head,x
	rts

lane_head:
	ldx <cur_lane
	lda q_cnt,x
	bne .has
	rts
.has:	txa
	asl a
	asl a
	asl a
	asl a
	ora q_head,x
	tay
	sec
	lda <now
	sbc q_tlo,y
	sta <t0
	lda <now+1
	sbc q_thi,y
	beq .pos
	cmp #$FF
	beq .neg
	bmi .far
	lda #127
	bne .sd
.far:	lda #$80
	bne .sd
.pos:	lda <t0
	bpl .sd
	lda #127
	bne .sd
.neg:	lda <t0
	bmi .sd
	lda #$80
.sd:	sta <dt			; 現在 - ノート時刻（符号付き，±127 で飽和）
	lda q_typ,y
	cmp #T_JAMON
	bne .n1
	lda <dt
	bmi .ret
	lda #1
	sta <jam_on
	lda q_snd,y
	sta <jam_zone
	jsr jam_arm
	jmp q_pop
.n1:	cmp #T_JAMOFF
	bne .n2
	lda <dt
	bmi .ret
	lda #0
	sta <jam_on
	jmp q_pop
.ret:	rts
.n2:	cmp #T_GHOST
	beq .auto
	cmp #T_DEMO
	bne .note
	lda <autoplay
	bne .auto
	jsr chk_due
	bcc .ret
	jmp q_pop
.auto:	jsr chk_due		; 1フレーム前に依頼 → 次の NMI（=ノート時刻）で鳴る
	bcc .ret
	jsr post_req
	jmp q_pop
.note:	lda <autoplay
	beq .man
	jsr chk_due
	bcc .ret
	jsr post_req
	lda #J_SHINE
	jsr judge
	jsr hold_begin
	jmp q_pop
.man:	lda <jam_on
	beq .arm
	cpx #0
	bne .m0
.arm:	tya
	sta armed_q,x		; このレーンで次に鳴る音（IRQ が読む）
.m0:	lda <pressed
	beq .miss
	sec
	lda press_t,x
	sbc q_tlo,y
	sec
	sbc <judge_ofs		; 判定のずらし（表示・音の遅れの補正）
	sta <t1
	bpl .ab
	eor #$FF
	clc
	adc #1
.ab:	cmp #WIN_OK+1
	bcc .in
	lda <t1			; 窓の外: 早すぎ → 空打ち．遅すぎ → 先頭は期限切れなので MISS にして次のノートと照合
	bmi .r2
	lda #J_MISS
	jsr judge
	jmp q_pop
.in:	sta <t0
	lda #0
	sta <pressed
	lda q_typ,y
	cmp #T_SLIDE
	beq .shine
	cmp #T_UP
	bne .d1
	lda <press_dir
	and #$08
	beq .ok
	bne .grade
.d1:	cmp #T_DN
	bne .grade
	lda <press_dir
	and #$04
	beq .ok
.grade:	lda <t0
	cmp #WIN_SHINE+1
	bcc .shine
	cmp #WIN_GOOD+1
	bcc .good
.ok:	lda #J_OK
	bne .j
.good:	lda #J_GOOD
	bne .j
.shine:	lda #J_SHINE
.j:	jsr judge
	jsr hold_begin
	jmp q_pop
.miss:	lda <dt
	bmi .r2
	cmp #WIN_OK+4		; ずらし設定の分だけ余裕を見てから MISS
	bcc .r2
	lda #J_MISS
	jsr judge
	jmp q_pop
.r2:	rts

chk_due:			; dt >= -1 なら C=1
	lda <dt
	bpl .y
	cmp #$FF
	beq .y
	clc
	rts
.y:	sec
	rts

hold_begin:			; Y=待ち行列の位置．長押しなら保持状態へ
	lda q_typ,y
	cmp #T_HOLD
	bne .ret
	ldx <cur_lane
	lda #1
	sta holding,x
	lda #0
	sta hold_grace,x
	clc
	lda q_tlo,y
	adc q_len,y
	sta hold_end_lo,x
	lda q_thi,y
	adc #0
	sta hold_end_hi,x
.ret:	rts

post_req:			; Y=待ち行列の位置 → NMI に発音を頼む
	ldx <cur_lane
	lda q_len,y
	sta ks_req_len,x
	lda #0
	sta ks_req_hold,x
	lda q_typ,y
	cmp #T_HOLD
	bne .p
	inc ks_req_hold,x
.p:	lda q_snd,y
	clc
	adc #1
	sta ks_req,x
	rts

jam_arm:			; ジャム区間: 鍵1-7 は音階表から鳴らす
	lda <jam_zone
	asl a
	asl a
	asl a
	sec
	sbc <jam_zone
	sta <jam_base
	lda #$80
	ldx #7
.l:	sta armed_q,x
	dex
	bne .l
	lda #0
	sta jam_hits
	ldx <cur_lane
	rts

lane_hold:
	ldx <cur_lane
	lda holding,x
	bne .h
.ret:	rts
.h:	sec
	lda hold_end_lo,x
	sbc <now
	sta <t0
	lda hold_end_hi,x
	sbc <now+1
	bmi .done
	bne .cont
	lda <t0
	beq .done
	cmp #2
	bcs .c0
	lda <autoplay		; 残り1フレーム: 自動演奏はここで止める依頼
	beq .c0
	lda #1
	sta ks_off,x
.c0:	lda <t0
	cmp #7
	bcs .cont
	lda <autoplay
	bne .ret
	lda lanes_now
	and lane_bit,x
	bne .ret
	beq .done		; 終わり際に離した → 成功扱い
.cont:	lda <autoplay
	bne .ret
	lda <lanes_now
	and lane_bit,x
	beq .up
	lda #0
	sta hold_grace,x
	rts
.up:	inc hold_grace,x
	lda hold_grace,x
	cmp #10
	bcc .ret
	lda #0
	sta holding,x
	lda #J_MISS
	jmp judge
.done:	lda #0
	sta holding,x
	lda #5			; 長押し完走 +50
	ldy #4
	jsr score_add
	ldx <cur_lane
	lda #8
	sta flash,x
	lda #1
	sta flash_pal,x
	rts

sustain_check:			; 押している間だけ鳴る音: 離したら止める
	lda <autoplay
	bne .ret
	ldx #7
.l:	lda lane_sus,x
	beq .n
	lda <lanes_now
	and lane_bit,x
	bne .n
	lda #0
	sta lane_sus,x
	lda #1
	sta ks_off,x
.n:	dex
	bpl .l
.ret:	rts

; 判定の確定．A=種類（X,Y 保存）
judge:
	sta <judge_kind
	jsr io_push
	stx <t6
	sty <t7
	lda #45
	sta <judge_timer
	ldx <judge_kind
	lda cnt_ofs-1,x
	tay
	jsr inc3
	ldx <judge_kind
	lda hud_bit-1,x
	ora <hud_dirty
	ora #$06
	sta <hud_dirty
	cpx #J_MISS
	bne .hit
	lda #0
	sta combo
	sta combo+1
	sta combo+2
	sec
	lda <gauge
	sbc #5
	bcs .g1
	lda #0
.g1:	sta <gauge
	jmp .lv
.hit:	ldy #combo-score
	jsr inc3
	; 最大コンボ
	ldy #0
.mc:	lda combo,y
	cmp max_combo,y
	bcc .mcx
	bne .mcu
	iny
	cpy #3
	bne .mc
	beq .mcx
.mcu:	lda combo
	sta max_combo
	lda combo+1
	sta max_combo+1
	lda combo+2
	sta max_combo+2
.mcx:	ldx <judge_kind
	clc
	lda <gauge
	adc gain-1,x
	cmp #64
	bcc .g2
	lda #63
.g2:	sta <gauge
	clc
	lda <pts
	adc ptsv-1,x
	sta <pts
	bcc .p1
	inc <pts+1
.p1:	lda scv-1,x
	ldy scp-1,x
	jsr score_add
	lda <hud_dirty
	ora #1
	sta <hud_dirty
	ldx <t6
	lda #8
	sta flash,x
	lda <judge_kind
	sta flash_pal,x
.lv:	; 厚み: ゲージ 0-15 → 0（ベースとドラムだけ）, 16-39 → 1, 40- → 2
	ldx <snd_level		; 境界で行き来しないよう，上がる値と下がる値をずらす（16/40 で上がり，12/34 で下がる）
	lda <gauge
	cpx #0
	bne .l1
	cmp #16
	bcc .l2
	inx
	bne .l2
.l1:	cpx #1
	bne .l3
	cmp #12
	bcs .l1u
	dex
	beq .l2
.l1u:	cmp #40
	bcc .l2
	inx
	bne .l2
.l3:	cmp #34
	bcs .l2
	dex
.l2:	stx <snd_level
	ldx <t6
	ldy <t7
	rts
cnt_ofs:	.db cnt_shine-score, cnt_good-score, cnt_ok-score, cnt_miss-score
hud_bit:	.db $08,$10,$20,$40
gain:		.db 2,1,0
ptsv:		.db 4,3,1
scv:		.db 1,7,3		; SHINE +100, GOOD +70, OK +30
scp:		.db 3,4,4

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

;------------------------------------------------------------------------------
; HUD（VRAM バッファ経由）
;------------------------------------------------------------------------------
hud_update:
	lda <hud_dirty
	lsr a
	bcc .h1
	lda #$20
	ldx #$47
	ldy #6
	jsr vb_begin
	ldx #0
.s:	lda score,x
	ora #$30
	jsr vb_put
	inx
	cpx #6
	bne .s
.h1:	lda <hud_dirty
	and #2
	beq .h2
	lda #$20
	ldx #$67
	ldy #3
	jsr vb_begin
	ldx #combo-score
	jsr put3
.h2:	lda <hud_dirty
	and #4
	beq .h3
	jsr hud_gauge
.h3:	ldx #3
.c:	lda <hud_dirty
	and hud_bit,x
	beq .cn
	stx <t0
	lda #$23
	pha
	lda cnt_addr,x
	tax
	pla
	ldy #3
	jsr vb_begin
	ldx <t0
	lda cnt_ofs,x
	tax
	jsr put3
	ldx <t0
.cn:	dex
	bpl .c
	lda #0
	sta <hud_dirty
	rts
cnt_addr:	.db $07,$27,$47,$67
put3:	lda score,x
	ora #$30
	jsr vb_put
	lda score+1,x
	ora #$30
	jsr vb_put
	lda score+2,x
	ora #$30
	jmp vb_put

hud_gauge:			; ゲージ 16 マス（変わったときだけ）
	lda <gauge
	lsr a
	lsr a
	cmp <last_cells
	bne .go
	lda <nmi_lock
	beq .ret
.go:	sta <last_cells
	lda <nmi_lock
	bne .direct
	lda #$22
	ldx #$A0
	ldy #16
	jsr vb_begin
	ldx #0
.l:	lda #P_GAUGE1
	cpx <last_cells
	bcc .p
	beq .p
	lda #P_GAUGE0
.p:	jsr vb_put
	inx
	cpx #16
	bne .l
.ret:	rts
.direct:
	lda #$22
	sta PPUADDR
	lda #$A0
	sta PPUADDR
	ldx #0
.d:	lda #P_GAUGE1
	cpx <last_cells
	bcc .q
	beq .q
	lda #P_GAUGE0
.q:	sta PPUDATA
	inx
	cpx #16
	bne .d
	rts

;------------------------------------------------------------------------------
; ステージアニメ・拍の明滅
;------------------------------------------------------------------------------
stage_anim:
	; 円盤を回している間はコマ送りが速くなる／逆回しになる
	lda <scr_now
	and #$08
	bne .fwd
	lda <scr_now
	and #$04
	bne .back
	lda holding		; 自動演奏の回し続け
	bne .fwd
	inc <stage_cnt
	lda <stage_cnt
	cmp <stage_div
	bcc .set
	lda #0
	sta <stage_cnt
.fwd:	inc <stage_f
	lda <stage_f
	cmp <stage_n
	bcc .set
	lda #0
	sta <stage_f
	beq .set
.back:	dec <stage_f
	bpl .set
	ldx <stage_n
	dex
	stx <stage_f
.set:	clc
	lda <stage_base
	adc <stage_f
	sta <stage_top
	sta <stage_bot
	; 拍
	lda <now+1
	bne .bt
	lda <now
	cmp #150
	bcc .tint
	bne .bt
	lda <beat_len
	sta <beat_acc
	lda <beat_len+1
	sta <beat_acc+1
.bt:	inc <beat_acc+1		; +1.0 フレーム（8.8 固定小数）
	lda <beat_acc+1
	cmp <beat_len+1
	bcc .tint
	bne .hit
	lda <beat_acc
	cmp <beat_len
	bcc .tint
.hit:	sec
	lda <beat_acc
	sbc <beat_len
	sta <beat_acc
	lda <beat_acc+1
	sbc <beat_len+1
	sta <beat_acc+1
	lda #4
	sta <beat_timer
.tint:	ldx #2
.tl:	lda tint_base,x
	ldy <beat_timer
	beq .t2
	lda tint_beat,x
.t2:	sta <tint,x
	dex
	bpl .tl
	lda <beat_timer
	beq .t3
	dec <beat_timer
.t3:	; ノリが低いとステージが暗く，高いと拍で光る
	lda palbuf+13
	sta <tint+3
	lda palbuf+14
	sta <tint+4
	lda palbuf+15
	sta <tint+5
	lda <snd_level
	bne .t4
	lda palbuf+13
	sta <tint+4
	lda palbuf+14
	sta <tint+5
	rts
.t4:	cmp #2
	bne .t5
	lda <beat_timer
	cmp #3
	bcc .t5
	lda #$30
	sta <tint+5
.t5:	rts

;------------------------------------------------------------------------------
; スプライト（8x16）: 光の柱・鍵のランプ・判定の文字・JAM 表示
;  同じ走査線に並ぶのは最大8個（レーンごとに1個）になるよう高さを分けてある
;------------------------------------------------------------------------------
sprites:
	ldy #0
	ldx #7
.b:	lda flash,x
	beq .k
	dec flash,x
	; 柱 2段（y=151-182）
	lda #150
	sta OAM,y
	lda #166
	sta OAM+4,y
	lda flash,x
	lsr a
	lsr a
	eor #1
	and #1
	asl a
	clc
	adc #SPR_BEAM
	sta OAM+1,y
	sta OAM+5,y
	lda flash_pal,x
	cmp #1
	beq .pc
	lda #0
.pc:	sta OAM+2,y
	sta OAM+6,y
	txa
	asl a
	asl a
	asl a
	asl a
	clc
	adc #132
	sta OAM+3,y
	sta OAM+7,y
	tya
	clc
	adc #8
	tay
.k:	lda <lanes_now
	and lane_bit,x
	beq .n
	lda #195
	sta OAM,y
	lda #SPR_KEYLIGHT
	sta OAM+1,y
	lda #1
	sta OAM+2,y
	txa
	asl a
	asl a
	asl a
	asl a
	clc
	adc #132
	sta OAM+3,y
	iny
	iny
	iny
	iny
.n:	dex
	bpl .b
	; 判定の文字
	lda <judge_timer
	beq .jam
	dec <judge_timer
	ldx <judge_kind
	lda word_ofs-1,x
	tax
	lda #170
	sta <t0
.w:	lda words,x
	beq .jam
	sta OAM+1,y
	lda <judge_timer
	cmp #41
	lda #104
	bcc .wy
	lda #100
.wy:	sta OAM,y
	stx <t2
	ldx <judge_kind
	lda word_pal-1,x
	sta OAM+2,y
	ldx <t2
	lda <t0
	sta OAM+3,y
	clc
	adc #9
	sta <t0
	iny
	iny
	iny
	iny
	inx
	bne .w
.jam:	lda <jam_on
	beq .fin
	lda <frame_cnt
	and #$10
	beq .fin
	ldx #word_jam-words
	lda #174
	sta <t0
.j:	lda words,x
	beq .fin
	sta OAM+1,y
	lda #40
	sta OAM,y
	lda #1
	sta OAM+2,y
	lda <t0
	sta OAM+3,y
	clc
	adc #9
	sta <t0
	iny
	iny
	iny
	iny
	inx
	bne .j
.fin:	; 残りを画面外へ
	lda #$F8
	cpy <oam_i
	bcs .e
	sty <t0
.c:	sta OAM,y
	iny
	iny
	iny
	iny
	cpy <oam_i
	bcc .c
	ldy <t0
.e:	sty <oam_i
	rts

LT	.func SPR_LETTER0+(\1-'A')*2
words:
word_shine:	.db LT('S'),LT('H'),LT('I'),LT('N'),LT('E'),0
word_good:	.db LT('G'),LT('O'),LT('O'),LT('D'),0
word_ok:	.db LT('O'),LT('K'),0
word_miss:	.db LT('M'),LT('I'),LT('S'),LT('S'),0
word_jam:	.db LT('J'),LT('A'),LT('M'),SPR_LETTER0+36*2,0
word_ofs:	.db 0, word_good-words, word_ok-words, word_miss-words
word_pal:	.db 1,2,0,3
