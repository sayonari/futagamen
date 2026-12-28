;==============================================================================
; 核: リセット / NMI / IRQ / パッド読み / 画面切替の共通処理（固定バンク $E000）
;==============================================================================

RESET:
	sei
	cld
	ldx #$40
	stx $4017
	ldx #$FF
	txs
	inx
	stx PPUCTRL
	stx PPUMASK
	stx $4010
	; --- MMC5 初期化
	lda #3
	sta $5100		; PRG モード3（8KB x4）
	lda #1
	sta $5101		; CHR モード1（4KB）
	lda #$FF
	sta $5117
	lda #$80|BANK_PLAY
	sta $5116		; $C000 = プレイ本体のバンク（固定）
	lda #0
	sta $5104		; ExRAM モード0（スプリット用名前テーブル）
	sta $5105		; 名前テーブルはすべて内蔵 RAM A
	sta $5200
	sta $5204
	sta $5130
	sta $5113
	sta $5010
	lda #PG_SPR0
	sta $5123
	lda #PG_SPR1
	sta $5127
	lda #PG_FONT
	sta $512B
	jsr map_ui
	bit PPUSTAT
.w1:	bit PPUSTAT
	bpl .w1
	lda #0
	tax
.clr:	sta <$00,x
	sta $0100,x
	sta $0300,x
	sta $0400,x
	sta $0500,x
	sta $0600,x
	sta $0700,x
	inx
	bne .clr
	jsr oam_clear
.w2:	bit PPUSTAT
	bpl .w2
	jsr snd_init
	lda #$A0		; NMI 有効・スプライト 8x16
	sta <ppu_ctrl
	sta PPUCTRL
	lda #1
	sta <nmi_lock
	lda #3
	sta <sel_ofs
	sta tk_adj
	ldx #3
.sig:	lda sig_tab,x
	sta io_sig,x
	dex
	bpl .sig
	cli
	jmp title_enter

sig_tab:	.db "NBS1"
map_ui:
	lda #$80|BANK_UI
	sta $5114
	lda #$81|BANK_UI
	sta $5115
	rts

;------------------------------------------------------------------------------
; NMI: 画面転送 → マッパー設定 → パッド → サウンド
;------------------------------------------------------------------------------
NMI:
	pha
	txa
	pha
	tya
	pha
	lda <nmi_lock
	beq .go
	jmp .sound
.go:	bit PPUSTAT
	lda <nmi_ready
	bne .ppu
	inc io_lag
	inc dbg_lag
	jmp .regs
.ppu:	lda #0
	sta $2003
	lda #HIGH(OAM)
	sta $4014
	lda <pal_dirty
	beq .nopal
	lda #$3F
	sta PPUADDR
	lda #0
	sta PPUADDR
	sta <pal_dirty
	tax
.pl:	lda palbuf,x
	sta PPUDATA
	inx
	cpx #32
	bne .pl
.nopal:	ldx #0
.vl:	ldy vbuf,x
	beq .vdone
	inx
	lda vbuf,x
	sta PPUADDR
	inx
	lda vbuf,x
	sta PPUADDR
	inx
.vb:	lda vbuf,x
	sta PPUDATA
	inx
	dey
	bne .vb
	beq .vl
.vdone:	lda #0
	sta vbuf
	sta <vbuf_len
	sta <nmi_ready
	lda <scr_mode
	beq .regs
	; プレイ画面: レーンの色みとステージ色を毎フレーム書く
	ldx #$3F
	stx PPUADDR
	ldy #$01
	sty PPUADDR
	lda <tint
	sta PPUDATA
	stx PPUADDR
	ldy #$05
	sty PPUADDR
	lda <tint+1
	sta PPUDATA
	stx PPUADDR
	ldy #$09
	sty PPUADDR
	lda <tint+2
	sta PPUDATA
	stx PPUADDR
	ldy #$0D
	sty PPUADDR
	lda <tint+3
	sta PPUDATA
	lda <tint+4
	sta PPUDATA
	lda <tint+5
	sta PPUDATA
.regs:	lda #$3F
	sta PPUADDR
	lda #0
	sta PPUADDR
	sta PPUADDR
	sta PPUADDR
	lda <ppu_ctrl
	sta PPUCTRL
	lda #0
	sta PPUSCROLL
	sta PPUSCROLL
	lda <ppu_mask
	sta PPUMASK
	lda #0
	sta <irq_idx
	sta <inframe
	lda <scr_mode
	beq .generic
	; --- プレイ: スクロールを進め，スプリットを張る
	lda <song_on
	beq .noscr
	clc
	lda <scr_fine
	adc <scr_v
	cmp #8
	bcc .fset
	sbc #8
	inc <scr_c
	bne .c1
	inc <scr_c+1
.c1:	dec <scr_ring
	bpl .fset
	ldx #29
	stx <scr_ring
.fset:	sta <scr_fine
.noscr:	lda #$D0		; スプリット有効・右側・境界=16列目
	sta $5200
	lda <scr_ring
	asl a
	asl a
	asl a
	sta $5201
	clc
	lda <scr_fine
	adc #PG_LANE
	sta $5202
	lda #PG_FONT
	sta $512B
	lda <stage_top
	sta <irq_page
	lda #31
	sta $5203
	lda #$80
	sta $5204
	bne .sound
.generic:
	lda #0
	sta $5200
	lda <ras_page0
	sta $512B
	lda <ras_n
	beq .noirq
	lda ras_pg
	sta <irq_page
	lda ras_line
	sta $5203
	lda #$80
.noirq:	sta $5204
.sound:	lda #1
	sta <in_nmi		; NMI 内の押下は直後の snd_tick が鳴らす（二重にエンベロープを進めない）
	jsr pad_poll
	lda #0
	sta <in_nmi
	lda <snd_lock
	bne .nosnd
	lda <song_on
	beq .nosf
	inc <song_f
	bne .nosf
	inc <song_f+1
.nosf:	jsr snd_tick
.nosnd:	inc <frame_cnt
	lda #1
	sta <nmi_done
	pla
	tay
	pla
	tax
	pla
	rti

;------------------------------------------------------------------------------
; IRQ（MMC5 走査線）
;  先頭で BG ページを書く（ラインのドット76付近まで＝左半分の描画途中．
;  ステージは左128px なので，ページ切替は「前のラインの IRQ」で行い，
;  HBlank に入ってから書く → 次のラインから切り替わる）
;------------------------------------------------------------------------------
IRQ:
	pha
	lda $5204		; 受領
	txa
	pha
	tya
	pha
	lda <scr_mode
	beq irq_generic
	ldx <irq_idx
	inc <irq_idx
	; HBlank まで待つ（IRQ はドット4付近．ここまで約 34 サイクル）
	ldy #8
.dl:	dey
	bne .dl
	nop
	cpx #4
	beq .split
	lda <irq_page
	sta $512B
	lda play_irq_line,x
	sta $5203
	lda <stage_bot
	cpx #2
	bcc .pg
	lda #PG_FONT
.pg:	sta <irq_page
	lda #1
	sta <inframe
	cpx #3			; 159 ライン目は画面切替だけ（次の IRQ まで 24 ラインしかないのでパッドは読まない）
	beq irq_exit
	bne irq_poll
.split:	lda #0
	sta $5200		; 判定ラインから下はスプリット解除（全幅パネル）
	sta <inframe		; ここから先は ExRAM の行書きを始めさせない
irq_poll:
	jsr pad_poll
irq_exit:
	pla
	tay
	pla
	tax
	pla
	rti
play_irq_line:	.db 95,127,159,183

irq_generic:
	ldx <irq_idx
	ldy #10			; HBlank まで待つ
.dl:	dey
	bne .dl
	lda <irq_page
	sta $512B
	lda PPUSTAT
	lda ras_x,x
	sta PPUSCROLL
	inx
	stx <irq_idx
	cpx <ras_n
	bcs irq_exit
	lda ras_pg,x
	sta <irq_page
	lda ras_line,x
	sta $5203
	jmp irq_exit

;------------------------------------------------------------------------------
; パッド読み（NMI と IRQ から呼ぶ．1フレームに最大5回）
;  DPCM 再生中のビット落ち対策: パッドごとに2回読んで一致を確認（不一致なら3回目）
;  $4016/$4017 は bit0|bit1 の OR（ファミコン拡張端子のコントローラーにも対応）
;------------------------------------------------------------------------------
rd_pad1:
	lda #1
	sta $4016
	sta <i4
	lsr a
	sta $4016
.l:	lda $4016
	and #3
	cmp #1
	rol <i4
	bcc .l
	lda <i4
	rts
rd_pad2:
	lda #1
	sta $4016
	sta <i4
	lsr a
	sta $4016
.l:	lda $4017
	and #3
	cmp #1
	rol <i4
	bcc .l
	lda <i4
	rts

pad_poll:
	jsr rd_pad1
	sta <i0
	jsr rd_pad1
	cmp <i0
	beq .ok1
	sta <i0
	jsr rd_pad1
	cmp <i0
	bne .p2			; 3回目も不一致 → 今回は前の値のまま
.ok1:	sta <pad1
.p2:	lda <keymode
	beq .sev
	jsr solo_calc
	jmp .merge
.sev:	jsr rd_pad2
	sta <i0
	jsr rd_pad2
	cmp <i0
	beq .ok2
	sta <i0
	jsr rd_pad2
	cmp <i0
	bne .calc
.ok2:	sta <pad2
.calc:	; --- レーンのビットへ変換
	lda <pad1
	and #$0C
	sta <i1			; 円盤の向き
	cmp #1
	lda #0
	rol a			; 円盤が動いていれば bit0
	sta <i0
	lda <pad1
	and #$02		; 鍵1 = P1 左
	ora <i0
	sta <i0
	lda <pad1
	and #$C0		; 鍵2 = P1 B, 鍵3 = P1 A
	lsr a
	lsr a
	lsr a
	lsr a
	ora <i0
	sta <i0
	lda <pad2
	and #$02		; 鍵4 = P2 左
	asl a
	asl a
	asl a
	ora <i0
	sta <i0
	lda <pad2
	and #$08		; 鍵5 = P2 上
	asl a
	asl a
	ora <i0
	sta <i0
	lda <pad2
	and #$C0		; 鍵6 = P2 B, 鍵7 = P2 A
	ora <i0
	sta <i0
.merge:	jsr touch_held
	; --- エッジ
	lda <lanes_now
	eor #$FF
	and <i0
	and #$FE
	sta <i2			; 鍵の押下エッジ
	lda <scr_now
	eor #$FF
	and <i1
	sta <i3			; 円盤の新しい向き（往復は向きが変わるたびに1回）
	lda #0
	sta <tk_e
	lda <keymode
	beq .ne
	lda <so_edge		; 長押しの帯を守っている鍵でも，押し直しは押下に数える
	ora <i2
	sta <i2
.ne:	lda <in_nmi		; 下画面の書き込みはコマの切れ目にしか入らないので，見るのは NMI の1回だけ
	beq .nt
	jsr touch_edge
.nt:	lda <i3
	beq .nos
	lda <i2
	ora #1
	sta <i2
	lda <i3
	sta <press_dir
.nos:	lda <i0
	sta <lanes_now
	lda <i1
	sta <scr_now
	jsr solo_keep
	lda <i2
	ora <lane_trig
	sta <lane_trig
	lda <i3
	ora <scr_trig
	sta <scr_trig
	lda <pad1
	and #$31		; START・SELECT・右
	tax
	eor <sys_now
	stx <sys_now
	and <sys_now
	ora <sys_trig
	sta <sys_trig
	; --- プレイ中の手動入力: 押した瞬間にここで発音する（遅延を最小に）
	lda <input_on
	bne .in1
.dn:	rts
.in1:	lda <i2
	beq .dn
	sta <pp_mask
	lda <i3
	sta <pp_dir
	lda #3			; 即発音は1回の読みにつき3音まで（1音 約620サイクル．IRQ の間隔 32 ラインに収める）
	sta <pp_n
	ldx #0
.lane:	lsr <pp_mask
	bcc .next
	inc press_cnt,x
	lda <tk_e		; 触った鍵は，指が触れてから届くまでの遅れを引いて数える
	beq .pf
	and tk_bit,x
	beq .pf
	sec
	lda <song_f
	sbc tk_ofs
	jmp .ps
.pf:	lda <song_f
.ps:	sta press_t,x
	lda <pp_n
	beq .next
	dec <pp_n
	lda #0
	sta <kt_hold
	ldy armed_q,x
	bmi .jam
	lda q_snd,y
	sta <kt_snd
	lda q_len,y
	sta <kt_len
	lda q_typ,y
	cmp #T_HOLD
	bne .go
	inc <kt_hold
	bne .go
.jam:	clc
	txa
	adc <jam_base
	tay
	dey
	lda [jam_ptr],y
	sta <kt_snd
	lda #14
	sta <kt_len
.go:	lda <kt_hold
	sta lane_sus,x
	lda <pp_dir
	sta <kt_dir
	lda <in_nmi
	eor #1
	sta <kt_imm
	jsr ks_trigger
.next:	inx
	cpx #8
	bne .lane
.done:	rts

;------------------------------------------------------------------------------
; 共通ルーチン（メインスレッド）
;------------------------------------------------------------------------------
wait_nmi:
	lda #0
	sta <nmi_done
.w:	lda <nmi_done
	beq .w
	rts

frame_end:			; 1フレーム分の準備ができた → NMI で転送
	lda #1
	sta <nmi_ready
	jmp wait_nmi

ppu_off:
	lda #0
	sta <ppu_mask
	sta <nmi_lock
	jsr frame_end
	lda #1
	sta <nmi_lock
	lda #0
	sta $5204
	sta $5200
	sta PPUMASK
	sta <ras_n
	sta <scr_mode
	sta <input_on
	sta <keymode
	jmp oam_clear

ppu_on:
	lda #$1E
	sta <ppu_mask
	lda #1
	sta <pal_dirty
	lda #0
	sta <vbuf_len
	sta vbuf
	sta <lane_trig
	sta <scr_trig
	sta <sys_trig
	sta <nmi_lock
	jmp frame_end

oam_clear:
	ldx #0
	lda #$F8
.l:	sta OAM,x
	inx
	bne .l
	stx <oam_i
	rts

; 名前テーブル1画面（1024 バイト）を ptr から転送（表示OFF中）
load_nt:
	lda #$20
	sta PPUADDR
	lda #0
	sta PPUADDR
	ldx #4
	ldy #0
.l:	lda [ptr],y
	sta PPUDATA
	iny
	bne .l
	inc <ptr+1
	dex
	bne .l
	rts

load_pal:
	ldx #15
.l:	lda pal_bg,x
	sta palbuf,x
	lda pal_sp,x
	sta palbuf+16,x
	dex
	bpl .l
	rts

; VRAM バッファ: 見出しを書く．A=上位 X=下位 Y=長さ → 以後 vb_put
vb_begin:
	pha
	tya
	ldy <vbuf_len
	sta vbuf,y
	pla
	sta vbuf+1,y
	txa
	sta vbuf+2,y
	iny
	iny
	iny
	sty <vbuf_len
	lda #0
	sta vbuf,y
	rts
vb_put:
	ldy <vbuf_len
	sta vbuf,y
	iny
	sty <vbuf_len
	lda #0
	sta vbuf,y
	rts
