; ホリダシ 第2版  共通の定義  GPL-3.0-or-later
.include "gen.inc"
PF_H   = 208          ; 遊びの画面の高さ（残り 32 行は計器盤）
MAPW   = 64
MAPH   = 48
BANK_SCEN  = 26
BANK_SCEN2 = 27
BANK_PLAY  = 28
.enum SC
 TITLE
 STORY
 PLAY
 PAUSE
 FOUND
 TRANS
 OVER
 END
 MENU
.endenum
.enum FL                ; マスの性質
 SOLID=1
 DIG=2
 CLIMB=4
 HURT=8
 PICK=16
 PLAT=32
 USE=64
 HARD=128
.endenum
P_B=$40
P_A=$80
P_SEL=$20
P_ST=$10
P_U=8
P_D=4
P_L=2
P_R=1

.segment "ZEROPAGE"
p0: .res 2
p1: .res 2
p2: .res 2
pc: .res 2
t0: .res 1
t1: .res 1
t2: .res 1
t3: .res 1
t4: .res 1
t5: .res 1
t6: .res 1
t7: .res 1
n0: .res 2              ; NMI/IRQ 専用
n1: .res 1
n2: .res 1
cx: .res 1
cy: .res 1
kind: .res 1
m0: .res 1              ; cellcalc の結果 4 枚と色
m1: .res 1
m2: .res 1
m3: .res 1
mpal: .res 1
nb: .res 8              ; 隣 8 つ  NW N NE W E SW S SE
frame: .res 1
vready: .res 1
vcount: .res 1
pad: .res 1
padp: .res 1
padold: .res 1
bsel: .res 1
bank8: .res 1
banka: .res 1
; 画面の位置（nx は組み立て中，c は表示中）
camx: .res 2
camy: .res 2
camym: .res 1           ; camy mod 240
n_sx: .res 1
n_nt: .res 1
n_sy: .res 1
c_sx: .res 1
c_nt: .res 1
c_sy: .res 1
n_chr: .res 6
c_chr: .res 6
irqn: .res 1
splitmode: .res 1       ; 0 分割なし 1 計器盤 2 題名の絵
hudnt: .res 1           ; $28 計器盤 / $2C せりふ
mask: .res 1
strip: .res 1
ncell: .res 1
paldirty: .res 1
vqn: .res 1
oamp: .res 1
seed: .res 2
scene: .res 1
stimer: .res 1
layer: .res 1
; 主人公
px: .res 3              ; sub, lo, hi
py: .res 3
vx: .res 2              ; 8.8
vy: .res 2
face: .res 1            ; 0 右 1 左
pst: .res 1             ; 0 地上 1 空中 2 はしご 3 水中
panim: .res 1
ground: .res 1
digt: .res 1
digdir: .res 1
combo: .res 1
combot: .res 1
hitstop: .res 1
inv: .res 1
hp: .res 1
liq: .res 1             ; 水面（8 ドット単位）
sfxp: .res 2
sfxn: .res 2
.macro BANK8 n
 lda n
 sta bank8
 jsr setbanks
.endmacro
