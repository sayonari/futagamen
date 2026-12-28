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
n0: .res 1             ; NMI の中だけ
n1: .res 1
n2: .res 1
nptr: .res 2
ia: .res 1             ; IRQ の中だけ
ix: .res 1
iy: .res 1
ilo: .res 1
ir1: .res 1
bandi: .res 1
ssave: .res 1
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
ppuon: .res 1
vlen: .res 1
paldirty: .res 1
stop: .res 1           ; 当たりの止まり
shake: .res 1
flash: .res 1
dark: .res 1           ; 舞台の暗さ 0..4
fadeall: .res 1
hx: .res 1
hxs: .res 1
hy: .res 1
hys: .res 1
hvx: .res 1            ; 4.4
hvy: .res 2            ; 8.8
hdir: .res 1           ; 0 右 1 左
hst: .res 1
ht: .res 1
hgnd: .res 1           ; 1=床 2..4=せり
hanim: .res 1
hinv: .res 1
hform: .res 1          ; 0 赤 1 白
hcoy: .res 1
hjb: .res 1
hhit: .res 1           ; この一太刀で当てたか
hfr: .res 1
hfly: .res 1           ; 1=宙乗り
sea: .res 1            ; 1=床が海
gy: .res 1
gl: .res 1
sp_x: .res 1
sp_y: .res 1
sp_t: .res 1
sp_a: .res 1
rev_on: .res 1
rev_p: .res 1
side: .res 1
vmx: .res 1
bs_on: .res 1
bs_x: .res 1           ; ボスのずれ（符号つき画素）
bs_y: .res 1
; 音
mus_on: .res 1
mptr: .res 8
mtick: .res 1
sfp: .res 2
sfn: .res 2
.segment "BSS"
b_hi: .res NB
b_y: .res NB
b_x: .res NB
b_lo: .res NB
b_r0: .res NB
b_r1: .res NB
n_hi: .res NB
n_y: .res NB
n_x: .res NB
n_lo: .res NB
n_r0: .res NB
n_r1: .res NB
rs2: .res 1
rs3: .res 1
rs4: .res 1
rs5: .res 1
palbuf: .res 32
palsrc: .res 32
; 組んである舞台
set_no: .res 1
set_bk: .res 1
set_a: .res 2
set_b: .res 2
s_r0: .res 1
s_r1: .res 1
s_z0: .res 1
s_z1: .res 1
s_z1b: .res 1
ltab: .res 48          ; [面][行 0-5 の後ろの絵][行×3 の境目の絵]
curt: .res 1           ; 1=幕が下りている（字の絵の表を使う）
b1nt: .res 1           ; 遠見を 1=もう一方の面で見せる（一枚絵）
; せり
lf_h: .res 3
lf_t: .res 3
lf_a: .res 3
lf_v: .res 3
lf_d: .res 3           ; 描いてある高さ
lf_sp: .res 1
lf_rr: .res 1
rev_a: .res 1          ; 1=自動で回す
sn_e: .res 1           ; 雪の勢い
sn_c: .res 1
sn_kind: .res 1        ; 0 雪 1 紙ふぶき
sn_cov: .res 1
flo: .res 32           ; 床の列の絵
floq: .res 1
lx: .res 1             ; 明かりの横位置（0=なし）
lxd: .res 1
; きっかけ
cq_t: .res 1
cq_p: .res 1
cq_r: .res 1
cq_n: .res 1
cq_s: .res 1
cq_k: .res 1
cq_res: .res 1
cq_au: .res 1          ; ねずみが始める残り
cq_ad: .res 1          ; 裏方がいるとき，ねずみが代わりに始める残り（ふつうは 0＝時間切れ）
cq_side: .res 1
o_ts: .res 1
o_dr: .res 1
o_sn: .res 1
ts_new: .res 1         ; このコマで届いたツケ
dr_new: .res 1
ts_t: .res 1           ; 最後のツケからのコマ
hit_t: .res 1          ; 最後に当てた時からのコマ
idle_ts: .res 1
idle_tt: .res 1
dr_cd: .res 1
sign_t: .res 1
sign_k: .res 1
call_t: .res 1
call_l: .res 1
; 役者のほか
ki: .res 1
kimax: .res 1
heat: .res 1
heatf: .res 1
hp: .res 1
combo: .res 1
combot: .res 1
ropeY: .res 1
hpop: .res 1            ; 1=はね上げられた（A を放しても低くならない）
fs_lo: .res 1            ; 宙乗り：流れる空
fs_hi: .res 1
; 共演者
e_t: .res NE
e_x: .res NE
e_xs: .res NE
e_y: .res NE
e_ys: .res NE
e_vx: .res NE
e_vy: .res NE
e_vys: .res NE
e_st: .res NE
e_tm: .res NE
e_hp: .res NE
e_dir: .res NE
e_fr: .res NE
e_g: .res NE
e_p: .res NE
e_cd: .res NE
s_t: .res NS
s_x: .res NS
s_xs: .res NS
s_y: .res NS
s_ys: .res NS
s_vx: .res NS
s_vy: .res NS
s_l: .res NS
p_l: .res NP
p_x: .res NP
p_y: .res NP
p_vx: .res NP
p_vy: .res NP
p_k: .res NP
; 台本
vm_lo: .res 2
vm_hi: .res 2
vm_w: .res 2
vm_on: .res 2
vm_c: .res 2
vm_q: .res 2
cp_lo: .res 1
cp_hi: .res 1
actend: .res 1
; ボス
bs_xs: .res 1
bs_tx: .res 1
bs_sp: .res 1
bs_ty: .res 1
bs_open: .res 1
bs_hurt: .res 1
bs_fr: .res 1
bs_page: .res 4
bs_wx: .res 1
bs_wy: .res 1
bs_ww: .res 1
bs_wh: .res 1
bs_bob: .res 1
bs_die: .res 1
; 流しこみ
st_bk: .res 1
st_n: .res 1
st_src: .res 2
st_dst: .res 2
; 客席と文字
sh_id: .res 1
sh_t: .res 1
sh_q: .res 1
aud: .res 1
audt: .res 1
capt: .res 1
capid: .res 1
capq: .res 1
capc: .res 1
hudi: .res 1
hud: .res 12
sc: .res 6             ; 点（10 進の桁）
lang: .res 1
warpact: .res 1
coins: .res 1
over_n: .res 1
; 音
mc_len: .res 4
mc_cnt: .res 4
mc_note: .res 4
mc_ins: .res 4
mc_env: .res 4
mtempo: .res 1
songid: .res 1
sfpp: .res 1
sfnp: .res 1
sfy: .res 1
sfxx: .res 1
p1hi: .res 1
p2hi: .res 1
mt: .res 1
mj: .res 1
clap: .res 1
vbuf = $0100
.segment "IO"
io: .res 4             ; 00 合言葉 NRK1
io_mode: .res 1        ; 04
io_act: .res 1         ; 05
io_side: .res 1        ; 06
io_ph: .res 1          ; 07 0=場 1=大一番
io_hp: .res 1          ; 08
io_hpm: .res 1         ; 09
io_heat: .res 1        ; 0A 0-100
io_lv: .res 1          ; 0B 0-3
io_sc: .res 2          ; 0C おひねり（10 文）
io_ki: .res 1          ; 0E
io_kim: .res 1         ; 0F
io_boss: .res 1        ; 10
io_bhp: .res 1         ; 11
io_bmax: .res 1        ; 12
io_hx: .res 1          ; 13
io_hy: .res 1          ; 14
io_hst: .res 1         ; 15
io_clk: .res 1         ; 16
io_auto: .res 1        ; 17
io_pause: .res 1       ; 18
io_tools: .res 1       ; 19 使う道具の印
io_lh: .res 3          ; 1A
io_bon: .res 1         ; 1D
io_lx: .res 1          ; 1E
io_snow: .res 1        ; 1F
io_cq: .res 1          ; 20
io_cp: .res 1          ; 21
io_cr: .res 1          ; 22
io_cn: .res 1          ; 23
io_cs: .res 1          ; 24
io_res: .res 1         ; 25
io_rs: .res 1          ; 26
io_shid: .res 1        ; 27
io_shs: .res 1         ; 28
io_laf: .res 1         ; 29
io_call: .res 1        ; 2A
io_calll: .res 1       ; 2B
io_cap: .res 1         ; 2C
io_lang: .res 1        ; 2D
io_lag: .res 1         ; 2E
io_rank: .res 1        ; 2F
io_clr: .res 1         ; 30
io_form: .res 1        ; 31
io_ex: .res 6          ; 32
io_et: .res 6          ; 38
io_best: .res 1        ; 3E きっかけ「ぴったり」の数
io_cues: .res 1        ; 3F きっかけの数
io_lrs: .res 1         ; 40 せりを戻す合図
io_bx: .res 1          ; 41
io_bopen: .res 1       ; 42
io_dark: .res 1        ; 43
io_hits: .res 1        ; 44 ツケ入りの数
io_hx2: .res 1
io_opt: .res 1         ; 46 言葉：bit0 本人が選んだ bit1 端末の設定に合わせた
io_diff: .res 1        ; 47 0 ふつう 1 やさしい
.res $A0-$48
o_heart: .res 1        ; A0
o_lift: .res 3         ; A1
o_bon: .res 1          ; A4
o_bong: .res 1         ; A5
o_light: .res 1        ; A6
o_snow: .res 1         ; A7
o_tsuke: .res 1        ; A8
o_drum: .res 1         ; A9
o_touch: .res 1        ; AA さわっている道具
o_touchp: .res 1       ; AB
o_act: .res 1          ; AC 演目選び
o_wire: .res 1         ; AD
o_lang: .res 1         ; AE 1=英語 2=日本語（本人が選んだ） 3=英語 4=日本語（端末の設定を伝えるだけ）
o_diff: .res 1         ; AF 1=やさしい 2=ふつう
.res $C0-$B0
io_rec: .res 24        ; C0 演目ごと [点lo,hi,札,ぴったり]
