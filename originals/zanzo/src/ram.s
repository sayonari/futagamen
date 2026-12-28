; RAM 配置と定数 (各ソースの先頭部をここへ集約)
.macro INC16 addr
        inc addr
        bne :+
        inc addr+1
:
.endmacro

; ---- kernel.s

RT_N        = 64            ; ラスター表の半面あたりの段数 (2 面を NMI で切り替える)
F_ANIM      = 1
F_WAVE      = 2
F_BOSS      = 4
F_WAVE2     = 8
F_NEAR      = 16
PAD_A = $80
PAD_B = $40
PAD_SEL = $20
PAD_START = $10
PAD_U = $08
PAD_D = $04
PAD_L = $02
PAD_R = $01

.zeropage
t0:         .res 1
t1:         .res 1
t2:         .res 1
t3:         .res 1
t4:         .res 1
t5:         .res 1
t6:         .res 1
t7:         .res 1
p0:         .res 2
p1:         .res 2
np:         .res 2          ; NMI 専用ポインタ
nmi_count:  .res 1
frame_ready:.res 1
nmi_skip:   .res 1          ; 1 = NMI で PPU に触らない (画面読み込み中)
lag_count:  .res 1
frame:      .res 2
pad:        .res 1
pad_new:    .res 1
rng:        .res 2
irq_idx:    .res 1
rt_active:  .res 1          ; IRQ が使っている半面の先頭 (0 / RT_N)
rt_next:    .res 1          ; 次のフレームで使う半面
rt_w:       .res 1          ; 組み立て中の書き込み位置
rt_pl:      .res 1          ; rt_add の引数: 帯が始まる走査線
rt_px:      .res 1
rt_py:      .res 1
rt_pp:      .res 1
ppu_mask:   .res 1
pal_dirty:  .res 1
pal_fx:     .res 1          ; 0=通常, 1..4=暗く, $81..$84=明るく
vbuf_len:   .res 1
col_pending:.res 1
col_x:      .res 1
sc_pagev:   .res 1          ; 現在の画面の $5130 ページ
nbands:     .res 1
oam_p:      .res 1
oam_start:  .res 1
cur_bank:   .res 1
unr_mode:   .res 1
unr_cnt:    .res 2

.segment "WBSS"
rt_line:    .res RT_N*2
rt_y:       .res RT_N*2
rt_x:       .res RT_N*2
rt_lo:      .res RT_N*2
rt_page:    .res RT_N*2
palbase:    .res 32
palbuf:     .res 32
vbuf:       .res 80
col_nt:     .res 32
col_ex:     .res 32
band_line:  .res 8
band_y:     .res 8
band_sl:    .res 8
band_sh:    .res 8
band_fl:    .res 8
band_pl:    .res 8
band_ph:    .res 8

; ---- kernel.s
.zeropage
col_top_n:  .res 1          ; 天井帯の行数
col_bot_n:  .res 1          ; 床帯の行数
col_bot_hi: .res 1          ; 床帯の先頭アドレス ($2000 + 行*32)
col_bot_lo: .res 1
ncnt:       .res 1
; ---- game.s
ST_TITLE      = 0
ST_STAGE_INIT = 1
ST_PLAY       = 2
ST_WARN       = 3
ST_BOSS       = 4
ST_CLEAR      = 5
ST_OVER       = 6
ST_ENDING     = 7
ST_IDLE       = 8
HD_SCORE = 1
HD_LIVES = 2
HD_PW    = 4
HD_GAUGE = 8
HD_ALL   = 15

.zeropage
gstate:     .res 1
gt:         .res 1
gt2:        .res 1
stage:      .res 1
nearp:      .res 2
near_sl:    .res 1
near_sh:    .res 1
near_dx:    .res 1
prev_coarse:.res 1
scroll_on:  .res 1
map_end:    .res 1
mp:         .res 2
mb:         .res 1
mcol:       .res 2
ncols:      .res 2
colsize:    .res 1
anim_page:  .res 1
fade_dir:   .res 1
wave_ph:    .res 1
boss_on:    .res 1
paused:     .res 1
dbg_stage:  .res 1          ; 検証用: 0 以外ならその面 (1..) から始める
title_sel:  .res 1
continues:  .res 1

; ---- objs.s
NPS = 10            ; 自弾
NE  = 10            ; 敵
NB  = 28            ; 敵弾
NF  = 10            ; 効果 (爆発・火花・アイテム)

.zeropage
px:         .res 1
py:         .res 1
p_inv:      .res 1
p_dead:     .res 1
p_lv:       .res 1
p_tilt:     .res 1
fire_cd:    .res 1
lives:      .res 1
m_on:       .res 1          ; 残像が出ているか
mx:         .res 1
my:         .res 1
m_t:        .res 1          ; 残り時間 (2 フレーム単位)
m_charge:   .res 1          ; 吸った弾の数 (0..8)
m_cd:       .res 1          ; 再使用までの待ち
bl_t:       .res 1          ; 起爆の衝撃波
bl_x:       .res 1
bl_y:       .res 1
bl_r:       .res 1
bl_cur:     .res 1
bl_pow:     .res 1
tgt_x:      .res 1          ; 敵が狙う座標 (残像があれば残像)
tgt_y:      .res 1
oam_n:      .res 1
oam_cur:    .res 1
oam_used:   .res 1
ms_x:       .res 1
ms_n:       .res 1
ms_i:       .res 1
ms_y:       .res 1
ms_t:       .res 1
ms_a:       .res 1
ms_xx:      .res 1
ms_pal:     .res 1          ; $FF = 原画どおり, 0..3 = パレット差し替え
ms_fix:     .res 1          ; $FF = 巡回スロット, それ以外 = 固定 OAM 位置
cur_e:      .res 1
hud_dirty:  .res 1
diff:       .res 1          ; 0 EASY / 1 NORMAL / 2 HARD
bspd:       .res 1          ; 敵弾の速度番号の下駄
invuln:     .res 1          ; 検証用: 1 = 無敵
n_enemy:    .res 1
kills:      .res 1

.segment "WBSS"
ps_t:       .res NPS
ps_x:       .res NPS
ps_y:       .res NPS
e_t:        .res NE
e_x:        .res NE
e_xh:       .res NE
e_y:        .res NE
e_hp:       .res NE
e_s:        .res NE
e_c:        .res NE
e_p:        .res NE
e_f:        .res NE
e_y0:       .res NE
b_t:        .res NB
b_x:        .res NB
b_xl:       .res NB
b_y:        .res NB
b_yl:       .res NB
b_vx:       .res NB
b_vy:       .res NB
f_k:        .res NF
f_t:        .res NF
f_x:        .res NF
f_y:        .res NF
coll_ceil:  .res 32
coll_floor: .res 32
score:      .res 6

; ---- enemies.s
ET_DRONE  = 1       ; 波打ちながら左へ
ET_DART   = 2       ; 高速で直進
ET_ORB    = 3       ; 止まって 3 方向の狙い撃ち
ET_TURRET = 4       ; 床の砲台
ET_TURRETV= 5       ; 天井の砲台
ET_WASP   = 6       ; 大きく波打つ
ET_SHELL  = 7       ; 盾持ち: 狙っている相手の方を向く．背中からしか撃てない
ET_HEAVY  = 8       ; 大型
ET_MINE   = 9       ; 機雷: 倒すと弾をまく
DROP      = $80     ; 台本の種類に足すとアイテムを落とす

.zeropage
scr_p:      .res 2
scr_t:      .res 1
scr_end:    .res 1

; ---- sound.s
NCH = 7
.zeropage
snd_p:      .res 2
snd_r:      .res 2
snd_t0:     .res 1
snd_t1:     .res 1
snd_t2:     .res 1
snd_t3:     .res 1
snd_y:      .res 1
snd_my:     .res 1
snd_req_song: .res 1
snd_req_sfx:  .res 1
snd_req_pri:  .res 1
sfx_prio:   .res 1
snd_d:      .res 1
snd_bank:   .res 1
.segment "BSS"
s_on:       .res NCH
s_ptrl:     .res NCH
s_ptrh:     .res NCH
s_wait:     .res NCH
s_note:     .res NCH
s_key:      .res NCH
s_vol:      .res NCH
s_envl:     .res NCH
s_envh:     .res NCH
s_envp:     .res NCH
s_duty:     .res NCH
s_arpid:    .res NCH
s_arpp:     .res NCH
s_vib:      .res NCH
s_vibt:     .res NCH
s_slide:    .res NCH
s_sll:      .res NCH
s_slh:      .res NCH
s_retl:     .res NCH
s_reth:     .res NCH
s_trans:    .res NCH
s_detune:   .res NCH
s_gate:     .res NCH
s_rel:      .res NCH
s_lasthi:   .res NCH
s_dseq:     .res NCH
s_pseq:     .res NCH
s_fc:       .res NCH
; ---- boss.s
NPART = 12
PH_INTRO = 0
PH_DEAD  = $FF
.zeropage
bo_id:      .res 1
bo_x:       .res 1          ; ボスの絵の左端 (画面 x)
bo_y:       .res 1          ; ボスの絵の上端 (画面 y)
bo_bx:      .res 1          ; 基準位置
bo_by:      .res 1
bo_hp:      .res 1
bo_hpmax:   .res 1
bo_ph:      .res 1          ; 段階
bo_t:       .res 2
bo_f:       .res 1          ; 被弾の点滅
bo_fx:      .res 1          ; ラスター演出: 0 なし, 1 波打ち, 2 傾き
bo_amp:     .res 1
bo_vul:     .res 1          ; 弱点が開いているか
bo_s:       .res 1
bo_c:       .res 1
bo_d:       .res 1
bo_wx:      .res 1          ; 弱点の画面座標
bo_wy:      .res 1
npart:      .res 1
pt_minx:    .res 1
bo_hud:     .res 1
.segment "WBSS"
pt_x:       .res NPART
pt_y:       .res NPART
pt_m:       .res NPART      ; メタスプライト番号
pt_f:       .res NPART      ; bit7 = 当たり判定なし
; ---- state.s: 2 画面目 (EmuLnk) 用の状態ブロック．$0700-$07FF の 1 ページに固定する
;      並びを変えたら tools/mk_emulnk.py が定義ファイルと docs の表を作り直す (./build.sh)
EV_START = 1
EV_DEATH = 2
EV_MIRAGE = 3
EV_BLAST = 4
EV_ITEM = 5
EV_BOSS = 6
EV_BOSSHALF = 7
EV_BOSSDOWN = 8
EV_MAX = 9
EV_CONTINUE = 10
EV_BIGKILL = 11
EV_CLEAR = 12
EV_WARN = 13
.zeropage
ev_tmp:     .res 1
st_sec:     .res 2          ; その面の経過秒
nd_t:       .res 2          ; 最後に被弾してからのフレーム
half_done:  .res 1
nd_tmp:     .res 1
.segment "STATE"
sb_magic:   .res 2          ;; 識別子 "ZD"
sb_ver:     .res 1          ;; 状態ブロックの版
sb_gstate:  .res 1          ;; 場面 (0 題名 1 準備 2 道中 3 警告 4 ボス 5 クリア 6 ゲームオーバー 7 エンディング)
sb_stage:   .res 1          ;; 面 (0..4)
sb_diff:    .res 1          ;; 難易度 (0 EASY 1 NORMAL 2 HARD)
sb_frame:   .res 2          ;; フレーム通し番号
sb_time_f:  .res 1          ;; プレイ時間 フレーム (0..59)
sb_time_s:  .res 1          ;; プレイ時間 秒
sb_time_m:  .res 1          ;; プレイ時間 分
sb_score:   .res 6          ;; 得点 (10 進 1 桁ずつ，上位から．表示は末尾に 0 を付ける)
sb_hiscore: .res 6          ;; 最高得点 (同上．電源を切ると消える)
sb_lives:   .res 1          ;; 残機
sb_pw:      .res 1          ;; 武器レベル (1..3)
sb_m_on:    .res 1          ;; 残像が出ているか
sb_m_t:     .res 1          ;; 残像の残り時間 (2 フレーム単位，最大 150)
sb_m_charge:.res 1          ;; 残像が吸った弾 (0..8)
sb_m_cd:    .res 1          ;; 残像の再使用待ち (フレーム)
sb_mx:      .res 1          ;; 残像 X
sb_my:      .res 1          ;; 残像 Y
sb_px:      .res 1          ;; 自機 X
sb_py:      .res 1          ;; 自機 Y
sb_p_inv:   .res 1          ;; 無敵時間
sb_p_dead:  .res 1          ;; やられ演出の残り
sb_pad:     .res 1          ;; 入力 (A B SEL START 上 下 左 右 = bit7..0)
sb_combo:   .res 1          ;; 連続撃墜数
sb_mult:    .res 1          ;; 得点倍率 (1..4)
sb_combo_t: .res 1          ;; 連続撃墜の残り時間
sb_maxcombo:.res 1          ;; 最大連続撃墜
sb_shots:   .res 2          ;; 撃った弾数
sb_hits:    .res 2          ;; 当てた弾数
sb_kills:   .res 2          ;; 撃墜数
sb_deaths:  .res 1          ;; 被弾数
sb_absorb:  .res 2          ;; 残像が吸った弾の累計
sb_blasts:  .res 1          ;; 起爆回数
sb_cancels: .res 2          ;; 衝撃波で消した弾の累計
sb_items:   .res 1          ;; 取ったアイテム数
sb_prog:    .res 1          ;; 面の進み具合 (0..255，255 = ボス手前)
sb_mcol:    .res 2          ;; マップの現在列
sb_ncols:   .res 2          ;; マップの全列数
sb_boss_on: .res 1          ;; ボス (0 なし 1 戦闘中 2 撃破)
sb_bo_hp:   .res 1          ;; ボス体力
sb_bo_hpmax:.res 1          ;; ボス最大体力
sb_bo_ph:   .res 1          ;; ボス段階 (0 登場 1 戦闘 255 爆発中)
sb_bo_vul:  .res 1          ;; 弱点が開いているか
sb_bo_x:    .res 1          ;; ボス X (絵の左端)
sb_bo_y:    .res 1          ;; ボス Y (絵の上端)
sb_bo_fx:   .res 1          ;; ボスのラスター演出 (0 なし 1 波打ち 2 傾き)
sb_npart:   .res 1          ;; ボスの部品数
sb_bo_t:    .res 1          ;; ボスの行動タイマ (下位)
sb_n_enemy: .res 1          ;; 出現中の敵
sb_n_bullet:.res 1          ;; 出現中の敵弾
sb_n_shot:  .res 1          ;; 出現中の自弾
sb_n_spr:   .res 1          ;; 使用スプライト数 (最大 64)
sb_rank:    .res 1          ;; ランク (面*2 + 難易度*4 + 武器 + 無被弾ぶん．表示用)
sb_idle:    .res 2          ;; 余り時間 (フレーム待ちループの回数．1 回 15 クロック)
sb_lag:     .res 1          ;; 処理落ちフレーム数
sb_continues:.res 1         ;; コンティニュー回数
sb_tgt:     .res 1          ;; 敵が狙っている相手 (0 自機 1 残像)
sb_song:    .res 1          ;; 曲番号
sb_ev_n:    .res 1          ;; 出来事の通し番号
sb_ev:      .res 8          ;; 出来事の輪 (番号の下位 3 ビットの位置に書く)
sb_st_kills:.res 5          ;; 面ごとの撃墜数
sb_st_deaths:.res 5         ;; 面ごとの被弾数
sb_st_time: .res 5          ;; 面ごとの所要時間 (2 秒単位)
sb_st_done: .res 1          ;; クリア済みの面 (bit)
sb_etype:   .res 10         ;; 敵 10 枠の種類 (0 = 空き)
sb_e_x:     .res 10         ;; 敵 X (画面外は 255)
sb_e_y:     .res 10         ;; 敵 Y
sb_b_x:     .res 28         ;; 敵弾 X (0 = 空き)
sb_b_y:     .res 28         ;; 敵弾 Y
sb_paused:  .res 1          ;; ひとやすみ中か
sb_wx:      .res 1          ;; ボスの弱点 X
sb_wy:      .res 1          ;; ボスの弱点 Y
sb_reach:   .res 1          ;; 電源を入れてから届いた面 (0..4)
sb_end:
;      下画面が書く所 ($07D0-)．数は「数えつづける回数」なので，何コマかに分かれて届いても食い違わない
        .res $D0-(sb_end-sb_magic)
cm_beat:    .res 1          ; 下画面の心拍 (約 1 秒ごとに 180 を書く．0 = 下画面なし)
cm_tx:      .res 1          ; 残像を動かす先 X (0 = なし)
cm_ty:      .res 1
cm_put:     .res 1          ; 残像を出す回数
cm_blast:   .res 1          ; 起爆の回数
cm_auto:    .res 1          ; 1 = 自動で撃つ
cm_pause:   .res 1          ; ひとやすみの回数
cm_diff:    .res 1          ; 題名で難しさを選ぶ (1..3)
cm_start:   .res 1          ; 題名: 1..5 の面から出撃．ゲームオーバー: 1 続ける 2 終わる．結末: 0 以外で題名へ
cm_put0:    .res 1          ; ここから下は本体の控え
cm_blast0:  .res 1
cm_pause0:  .res 1
cm_mine:    .res 1          ; この残像は下画面が動かしてよいか
; ---- music.s (曲のドライバ)
.zeropage
mus_req:    .res 1
mup:         .res 2
me:         .res 2
mr:         .res 2
mt0:        .res 1
mt1:        .res 1
mt2:        .res 1
mt3:        .res 1
mt4:        .res 1
mt5:        .res 1
mt6:        .res 1
mt7:        .res 1
vb_delay:   .res 1
vb_rate:    .res 1
vb_depth:   .res 1
n_p:        .res 2
tk_p:       .res 2
.segment "BSS"
mst_on:      .res 8
mst_bank:    .res 8
mst_lo:      .res 8
mst_hi:      .res 8
mst_wait:    .res 8
mst_pend:    .res 8
mr_inst:    .res 5
mr_vol:     .res 5
mr_det:     .res 5
v_state:    .res 5
v_inst:     .res 5
v_note:     .res 5
v_gate:     .res 5
v_time:     .res 5
v_vph:      .res 5
v_scale:    .res 5
v_det:      .res 5
v_step:     .res 5
v_vol:      .res 5
v_relc:     .res 5
v_last0:    .res 5
v_lasthi:   .res 5
n_on:       .res 1
n_pos:      .res 1
n_first:    .res 1
tk_on:      .res 1
tk_pos:     .res 1
t_snd:      .res 1
t_lo:       .res 1
t_hi:       .res 1
