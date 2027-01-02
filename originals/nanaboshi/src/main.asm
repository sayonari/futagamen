;==============================================================================
; NANABOSHI SESSION（七星セッション）-- 4鍵＋円盤のオリジナル音楽ゲーム
;   ファミコン / MMC5（縦スプリット・走査線IRQ・拡張パルス2ch）
;   PRG 256KB（8KB x32）/ CHR 512KB（4KB x128）
;   アセンブラ: nesasm 3.6（--raw で PRG のみ出力し tools/mkrom.py が結合）
;==============================================================================
	.inesprg 8
	.ineschr 64
	.inesmap 5
	.inesmir 0

	.include "build/gfx_const.asm"

PPUCTRL		.equ $2000
PPUMASK		.equ $2001
PPUSTAT		.equ $2002
PPUSCROLL	.equ $2005
PPUADDR		.equ $2006
PPUDATA		.equ $2007

; 譜面イベント種別
T_TAP		.equ 0
T_HOLD		.equ 1
T_DEMO		.equ 4
T_SLIDE		.equ 5
T_GHOST		.equ 6
T_JAMON		.equ 7
T_JAMOFF	.equ 8
T_NOP		.equ 9
T_END		.equ 15

J_SHINE		.equ 1
J_GOOD		.equ 2
J_OK		.equ 3
J_MISS		.equ 4

WIN_SHINE	.equ 2		; ±フレーム
WIN_GOOD	.equ 4
WIN_OK		.equ 7

QUIT_HOLD	.equ 40		; 戻るボタン（演奏中の START，曲えらびの SELECT）を押し続けるフレーム数

BANK_UI		.equ 0
BANK_SONG0	.equ 2
BANK_PLAY	.equ 30		; プレイ本体（$C000 固定）．PRG は 256KB = 8KB x 32．曲は バンク 2-29（1曲2バンク，14 曲まで）

;------------------------------------------------------------------------------
; ゼロページ
;------------------------------------------------------------------------------
	.rsset $0000
t0		.rs 1		; メインスレッド用一時変数
t1		.rs 1
t2		.rs 1
t3		.rs 1
t4		.rs 1
t5		.rs 1
t6		.rs 1
t7		.rs 1
ptr		.rs 2
ptr2		.rs 2
i0		.rs 1		; 割り込み（NMI/IRQ）用一時変数
i1		.rs 1
i2		.rs 1
i3		.rs 1
i4		.rs 1
i5		.rs 1
iptr		.rs 2
nmi_done	.rs 1
nmi_ready	.rs 1
nmi_lock	.rs 1
frame_cnt	.rs 1
scr_mode	.rs 1		; 0=ラスターリスト画面 1=プレイ画面
irq_idx		.rs 1
irq_page	.rs 1
inframe		.rs 1
ppu_ctrl	.rs 1
ppu_mask	.rs 1
pal_dirty	.rs 1
vbuf_len	.rs 1
pad1		.rs 1
lanes_now	.rs 1		; bit0=円盤 bit1=左 bit2=下 bit3=B bit4=A
sys_now		.rs 1		; 前に読んだパッドの値（$80=A $40=B $20=SELECT $10=START 8=上 4=下 2=左 1=右）
sys_trig	.rs 1		; 押下エッジの累積（メインが消す．曲えらびなどの画面用）
input_on	.rs 1		; 1=プレイ中の手動入力（IRQ で即発音）
song_on		.rs 1
song_f		.rs 2		; 曲頭からのフレーム数
scr_v		.rs 1		; スクロール速度 px/フレーム
scr_fine	.rs 1		; 0-7 → $5202 のページ
scr_ring	.rs 1		; 0-29 → $5201 = ring*8
scr_c		.rs 2		; 粗スクロールの累計行数
stage_top	.rs 1		; ステージ上半分/下半分の CHR ページ
stage_bot	.rs 1
tint		.rs 6		; 毎フレーム書くパレット: $3F01,$3F05,$3F09,$3F0D,$3F0E,$3F0F
ras_n		.rs 1
ras_page0	.rs 1
; --- サウンド（割り込み側）
kskind_ptr	.rs 2
ksval_ptr	.rs 2
snd_part	.rs 1		; 鳴らすパート（bit0 ベース 1 ハイハット 2 バスドラム 3 和音 4 スネア 5 きらきら 6 こだま）
kt_snd		.rs 1
kt_len		.rs 1
kt_hold		.rs 1
kt_dir		.rs 1
kt_imm		.rs 1
pp_mask		.rs 1		; pad_poll のループ用（発音処理が i0-i5 を壊すため別に持つ）
pp_dir		.rs 1
pp_n		.rs 1		; 1回の読みで即発音する数の上限（割り込み時間を抑える）
in_nmi		.rs 1
snd_lock	.rs 1		; 1 の間は NMI でサウンドを進めない（曲の切替中）
trp		.rs 2		; シーケンサ作業ポインタ
; --- プレイ（メイン側）
cur_lane	.rs 1
pressed		.rs 1
dt		.rs 1
ch_ptr		.rs 2
ev_T		.rs 2
ev_H		.rs 2
row_h		.rs 2
nrow		.rs 1		; 次に描く行番号（下位8bit）
draw_ring	.rs 1
chart_done	.rs 1
jam_draw	.rs 1
jam_on		.rs 1
jam_zone	.rs 1
autoplay	.rs 1
sel_song	.rs 1
sel_diff	.rs 1
sel_speed	.rs 1		; 0-2 → 2,3,4 px/f
gauge		.rs 1		; 0-63（9 ごとに星が1つ）
gauge_f		.rs 1		; その小数
judge_kind	.rs 1
judge_timer	.rs 1
hud_dirty	.rs 1		; bit0=スコア bit1=コンボ bit2=ゲージ bit3..6=判定数(SHINE..MISS)
beat_acc	.rs 2
beat_len	.rs 2
beat_timer	.rs 1
stage_id	.rs 1
stage_f		.rs 1
stage_n		.rs 1
stage_base	.rs 1
stage_div	.rs 1
stage_cnt	.rs 1
end_f		.rs 2
pts		.rs 2		; 評価点（SHINE4/GOOD3/OK1）
total_notes	.rs 2
jam_ptr		.rs 2
oam_i		.rs 1
ui_cursor	.rs 1
ui_t		.rs 1
last_cells	.rs 1
now		.rs 2		; このフレームの判定に使う曲フレーム（NMI と競合しないよう写しを取る）
sel_ofs		.rs 1		; 判定のずらし 0-6 → -3〜+3 フレーム
judge_ofs	.rs 1
jam_base	.rs 1
sx0		.rs 1		; サウンド用一時変数（割り込み文脈）
sx1		.rs 1
quit_t		.rs 1		; 戻るボタンを押し続けている時間（$80=離すまで受けない）
sel_mode	.rs 1		; 0=自分で弾く 1=自動演奏
scr_dir		.rs 1		; 円盤を押すたびに $08/$04 と入れ替わる（音の上がり・下がり）
sec_i		.rs 1		; 七つの区切りの何番目か
nstar		.rs 1		; ともった星の数 0-7
star_drawn	.rs 1
f_on		.rs 1		; 下画面で星に触って，入れたパート・抜いたパート（弾いてともった・消えたのと同じになったら忘れる）
f_off		.rs 1
gain		.rs 2		; SHINE 1つで増える量（8.8）
gain_h		.rs 2		; GOOD の分（その4分の3）
ec_dly		.rs 1		; こだまが返るまで（フレーム）
tk_e		.rs 1		; この読みで触った鍵
ZP_END		.rs 0

;------------------------------------------------------------------------------
; RAM
;------------------------------------------------------------------------------
OAM		.equ $0200
	.rsset $0100			; 下画面との受け渡し（スタックは $01FF から下へ数十バイトしか使わない）
io_sig		.rs 4		; "NBS1"
tk_held		.rs 1		; 触っている鍵（bit1-4）
tk_dir		.rs 1		; 円盤に触っていれば 0 以外（向きの区別は無い）
tk_tog		.rs 1		; 星に触るたびに，その bit を反転する（bit0-6）
tk_ofs		.rs 1		; 触る遅れの補正（フレーム．判定だけに効く）
tk_cnt		.rs 8		; 触った回数（鍵ごとに +1）
tk_seen		.rs 8
tk_act		.rs 1		; 頼み: 1=設定を写す 2=写して開始 3=戻る
tk_song		.rs 1
tk_diff		.rs 1
tk_speed	.rs 1
tk_adj		.rs 1
tk_mode		.rs 1
io_scene	.rs 1		; 0=題名 1=選曲 2=プレイ 3=結果
io_lag		.rs 1
io_seq		.rs 1		; 判定の通し番号
io_ring		.rs 16		; 判定 [種類<<4|鍵, ずれ（符号つきフレーム）] x 8
io_snd		.rs 8		; 鳴った回数（0 円盤，1-4 鍵，5-7 見えない自動の音）．押した音も，自動演奏の音も数える
io_note		.rs 1		; 最後に鳴ったキー音の高さ（0=A1(MIDI 33)）
io_sect		.rs 1		; 七つの区切りの何番目か（0-6，7=終わり）
io_star		.rs 1		; 弾いてともった星（bit0-6）
io_beat		.rs 1		; 拍の番号（曲の頭から．拍ごとに +1）
io_part		.rs 1		; いま鳴るパート（bit0-6）
io_pcnt		.rs 7		; パートごとの，音を出した回数
tk_tseen	.rs 1
	.rsset $0300			; レーンごとのノート待ち行列（16件 x 8レーン）
q_tlo		.rs 128
q_thi		.rs 128
q_typ		.rs 128
q_snd		.rs 128
q_len		.rs 128
	.rsset $0700
q_head		.rs 8
q_cnt		.rs 8
carry_t		.rs 8
body_rows	.rs 8
holding		.rs 8
hold_end_lo	.rs 8
hold_end_hi	.rs 8
hold_grace	.rs 8
flash		.rs 8
flash_pal	.rs 8
press_cnt	.rs 8		; IRQ が増やす
press_seen	.rs 8
press_t		.rs 8
lane_sus	.rs 8		; 押している間だけ鳴る音が鳴っている
armed_q		.rs 8		; そのレーンで次に鳴る音 = 待ち行列の位置（bit7=ジャム音階）．1バイトなので割り込みと競合しない
rowbuf		.rs 16
; --- スコア類（数字1桁=1バイト，上位桁が先）
score		.rs 6
combo		.rs 3
max_combo	.rs 3
cnt_shine	.rs 3
cnt_good	.rs 3
cnt_ok		.rs 3
cnt_miss	.rs 3
jam_hits	.rs 1
dbg_lag		.rs 1		; NMI 時点でメインが未完了だった回数
	.rsset $0600
; --- サウンド
v_state		.rs 4		; 0=停止 1=発音 2=リリース（0:P1 1:P2 2:MMC5A 3:MMC5B）
v_inst		.rs 4
v_note		.rs 4
v_step		.rs 4
v_time		.rs 4
v_vol		.rs 4
v_gate		.rs 4
v_env		.rs 4
v_lasthi	.rs 4
v_relc		.rs 4
v_lane		.rs 4
lane_voice	.rs 8
tr_lo		.rs 5		; 0:P1薄 1:P1厚 2:三角 3:ノイズ 4:DMC
tr_hi		.rs 5
tr_wait		.rs 5
tr_on		.rs 5
tr_inst		.rs 2
tri_gate	.rs 1
nz_lo		.rs 1
nz_hi		.rs 1
nz_pos		.rs 1
nz_on		.rs 1
nz_key		.rs 1
nz_hold		.rs 1
ks_req		.rs 8		; メイン→NMI: 発音依頼（音番号+1）
ks_req_len	.rs 8
ks_req_hold	.rs 8
ks_off		.rs 8		; メイン→NMI: 止める依頼
	.rsset $07B0			; サウンド用の追加領域（$07B0-$07FF．2026-12-27: $0600 台が埋まったのでここへ移した）
v_vph		.rs 4		; ビブラートの位相
tri_note	.rs 1		; 三角波: 音（周期表の番号）
tri_inst	.rs 1
tri_time	.rs 1
tri_on		.rs 1
tri_vph		.rs 1
tri_snd		.rs 1		; 三角波が鳴っているか（$4008 の状態）
tri_dlo		.rs 1		; 三角波の打楽器（周期の列へのポインタ．上位 0 = なし）
tri_dhi		.rs 1
tri_dpos	.rs 1
nz_mode		.rs 1		; ノイズの短周期モード（$80）
v_soft		.rs 4		; 1=こだま（音量は半分．キー音に声をゆずる）
tri_base	.rs 1		; いまの低音は，ベースの星が消えていても鳴らす土台の音
ec_on		.rs 4		; こだまの待ち
ec_t		.rs 4
ec_note		.rs 4
ec_inst		.rs 4
ec_w		.rs 1
own3		.rs 1		; 1=声3（和音）をキー音が借りている
pd_inst		.rs 1		; 和音の控え（返してもらったときに続きから鳴らす）
pd_note		.rs 1
pd_gate		.rs 1
	.rsset $0680
vbuf		.rs 96
	.rsset $06E0
palbuf		.rs 32
	.rsset $0300			; メニュー画面のラスターリスト（プレイ中の待ち行列と同じ場所を使い回す）
ras_line	.rs 40
ras_x		.rs 40
ras_pg		.rs 40

;==============================================================================
; バンク 0-1: UI（タイトル・選曲・リザルト）$8000-$BFFF
;==============================================================================
	.bank 0
	.org $8000
	.include "src/ui.asm"
	.include "build/songlist.asm"
	.include "build/menu_music.asm"

	.bank 1
	.org $A000
	.include "build/screens.asm"

;==============================================================================
; バンク 2-11: 曲データ（1曲 = 16KB，$8000-$BFFF に差し替え）
;==============================================================================
	.include "build/song_banks.asm"

;==============================================================================
; バンク 14: プレイ本体（固定 $C000）
;==============================================================================
	.bank BANK_PLAY
	.org $C000
	.include "src/play.asm"
	.include "build/stage_tab.asm"
play_code_end:
	.if play_code_end > $CC00
	.fail
	.endif
	.org $CC00			; DPCM キット3（band）
	.incbin "build/dpcm3.bin"
	.org $D420			; キット3 は $D400 まで
	.include "src/state.asm"
state_code_end:
	.if state_code_end > $D800
	.fail
	.endif
	.org $D800			; DPCM キット2（$C000 以降・64 バイト境界に置く必要がある）
	.incbin "build/dpcm2.bin"

;==============================================================================
; バンク 15: 核・サウンド・DPCM（固定 $E000）
;==============================================================================
	.bank 31
	.org $E000
dpcm_data:
	.incbin "build/dpcm.bin"
	.include "build/dpcm_tab.asm"
	.include "src/kernel.asm"
	.include "src/touch.asm"
	.include "src/sound.asm"
	.include "build/inst.asm"
	.include "build/period.asm"
snd_code_end:
	.if snd_code_end > $FFFA
	.fail
	.endif

	.org $FFFA
	.dw NMI
	.dw RESET
	.dw IRQ
