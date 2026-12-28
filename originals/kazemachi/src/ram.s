.segment "ZEROPAGE"
t0: .res 1
t1: .res 1
t2: .res 1
t3: .res 1
t4: .res 1
t5: .res 1
t6: .res 1
t7: .res 1
ptr: .res 2
ptr2: .res 2
n0: .res 1            ; NMI/IRQ 用
n1: .res 1
nptr: .res 2
ia: .res 1
ix: .res 1
iy: .res 1
ilo: .res 1
bandi: .res 1
frame: .res 1
ready: .res 1
bsel: .res 1
cur8: .res 1
curA: .res 1
pad: .res 1
padn: .res 1
padp: .res 1
rnd: .res 2
oi: .res 1
ppumask: .res 1
nband: .res 1
vlen: .res 1
paldirty: .res 1
stop: .res 1          ; 当たりの止まり
shake: .res 1
flash: .res 1
fade: .res 1          ; 0=通常 1..4=暗い
hx: .res 1            ; 主人公（中心x，足元y）
hxs: .res 1
hy: .res 1
hys: .res 1
hvx: .res 1           ; 4.4
hvy: .res 2           ; 8.8
hdir: .res 1
hgnd: .res 1
hfr: .res 1
hshot: .res 1         ; 撃った姿の残り
haim: .res 1          ; 0真上 1ななめ
hcd: .res 1
hanim: .res 1
hkite: .res 1         ; 1=かざす 2=滑空
hinv: .res 1
hhurt: .res 1
hsq: .res 1
coyote: .res 1
jbuf: .res 1
bolts: .res 1
cx1: .res 1
cy1: .res 1
sub: .res 1
rot: .res 1
rm: .res 1
; 音
mus_on: .res 1
mptr: .res 8
mtick: .res 2
sfp: .res 2
sfn: .res 2
wptr: .res 2
.segment "BSS"
b_lat: .res 6
b_hi: .res 6
b_y: .res 6
b_x: .res 6
b_lo: .res 6
b_r0: .res 6
b_r1: .res 6
b_msk: .res 6
s_nt: .res 6          ; 画面の帯の定義の写し
s_y: .res 6
s_sp: .res 6
s_xlo: .res 6
s_xhi: .res 6
n_hi: .res 6
n_y: .res 6
n_x: .res 6
n_lo: .res 6
s_fort: .res 1
strk: .res 1          ; 落雷
strkx: .res 1
strky: .res 1
big: .res 1           ; 大きな花
bigx: .res 1
bigy: .res 1
flcd: .res 1
scf: .res 4           ; 多重スクロール 4 層（小数，下位，上位）
scl: .res 4
sch: .res 4
r_anim: .res 1
rs2: .res 1
rs3: .res 1
rs4: .res 1
rs5: .res 1
palbuf: .res 32
palsrc: .res 32
e_t: .res NE
e_x: .res NE
e_xs: .res NE
e_y: .res NE
e_ys: .res NE
e_vx: .res NE
e_vy: .res NE
e_st: .res NE
e_tm: .res NE
e_hp: .res NE
e_fl: .res NE
e_doom: .res NE
a_t: .res NA
a_x: .res NA
a_y: .res NA
a_vx: .res NA
a_vy: .res NA
b_t: .res NB
b_px: .res NB
b_xs: .res NB
b_py: .res NB
b_ys: .res NB
b_vx: .res NB
b_vy: .res NB
p_t: .res NP
p_x: .res NP
p_y: .res NP
p_vx: .res NP
p_vy: .res NP
p_l: .res NP
q_t: .res NSP         ; 出現口：種+1, 残り, 列, 印, 間
q_n: .res NSP
q_i: .res NSP
q_l: .res NSP
q_m: .res NSP
q_c: .res NSP
chtm: .res 1
chx: .res 1
chy: .res 1
chshow: .res 1
clast: .res 1
wleft: .res 1
horizon: .res 1
hud: .res 8
hudi: .res 1
autot: .res 1
curcard: .res 1
clrt: .res 1
brt: .res 1            ; 大きな嵐からやり直す
whirl: .res 1
whx: .res 1
; ボス
bs_on: .res 1
bs_x: .res 1
bs_y: .res 1
bs_xs: .res 1
bs_st: .res 1
bs_tm: .res 1
bs_ph: .res 1
bs_open: .res 1
bs_hit: .res 1
bs_vx: .res 1
bs_c: .res 1
bs_tx: .res 1
; 音
mc_len: .res 4
mc_cnt: .res 4
mc_note: .res 4
mc_ins: .res 4
mc_env: .res 4
mc_hold: .res 4
mtempo: .res 1
songid: .res 1
sfpp: .res 1
sfnp: .res 1
lvl: .res 1
p1hi: .res 1
p2hi: .res 1
; 場面
sc_t: .res 1
sc_l: .res 1
sc_c: .res 1
sc_ptr: .res 2
sc_w: .res 1
sc_ad: .res 2
nextmode: .res 1
score3: .res 1
lb: .res 36            ; 8 行ごとの，並んだ絵の数（飾りを間引くため）
; 記録と設定
savcur: .res 1         ; いま正しい記録の場所 0/1
savseq: .res 1
sv_sky: .res 1         ; 次に始める空
mrow: .res 1           ; 支度の画面
mdirty: .res 1
vbuf = $0100          ; スタック下半分を画面書きかえに使う（128 バイト）
.segment "IO"
io_sig: .res 4        ; $0600
io_mode: .res 1       ; 04
io_stage: .res 1      ; 05
io_en: .res 1         ; 06
io_enmax: .res 1      ; 07
io_town: .res 1       ; 08
io_hp: .res 1         ; 09
io_chain: .res 1      ; 0A
io_best: .res 1       ; 0B
io_score: .res 2      ; 0C
io_left: .res 1       ; 0E 残りの群れ
io_total: .res 1      ; 0F
io_boss: .res 1       ; 10
io_bhp: .res 1        ; 11
io_bmax: .res 1       ; 12
io_px: .res 1         ; 13
io_wind: .res 1       ; 14 符号つき
io_clock: .res 1      ; 15 コマ時計
io_sub: .res 1        ; 16 目盛り内のコマ 0-15
io_cards: .res 1      ; 17 使える札の数
io_auto: .res 1       ; 18
io_pause: .res 1      ; 19
io_rank: .res 1       ; 1A
io_clear: .res 1      ; 1B
io_lag: .res 1        ; 1C
io_tens: .res 1       ; 1D 緊張 0-3
io_kills: .res 1      ; 1E
io_cev: .res 1        ; 1F 連鎖の出来事の通番
io_cpk: .res 1        ; 20 直前の連鎖の数
io_put: .res 1        ; 21 置いた札の数
io_card: .res 1       ; 22 上画面で選んでいる札
io_bopen: .res 1      ; 23 ボスの弱点が開いているか
io_page: .res 1       ; 24 物語の番号
io_leak: .res 1       ; 25 もれた数
io_lang: .res 1       ; 26 0=日本語 1=英語
io_diff: .res 1       ; 27 0=やさしい 1=ふつう 2=むずかしい
io_saved: .res 1      ; 28 電池の記録（または言葉の選択）があるか
io_hpmax: .res 1      ; 29 体力の上限
io_rs: .res 22
io_plan: .res NQ*6    ; $0640  [残り目盛り, 列, 種, 数, 印, 札の番号]
.res $18
io_seq: .res 1        ; $06A0
io_ocard: .res 1
io_olane: .res 1
io_oslot: .res 1
io_otok: .res 1
io_ack: .res 1        ; A5
io_ans: .res 1        ; A6
io_heart: .res 1      ; A7
io_sel: .res 1        ; A8 題名で：始める面+1（下画面から）
io_olang: .res 1      ; A9 下画面から：1=英語 2=日本語
io_odiff: .res 1      ; AA 下画面から：難しさ+1
.res 5
io_rec: .res 32       ; $06B0  面ごとの最高 [得点lo,hi,連鎖,$80|難しさ<<4|評価]
