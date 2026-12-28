# 題名「夜明け前」— 新曲・オリジナル（2026-12-27）
#
# 設計
#   場面   : 題名画面．出撃前の静けさ．明るすぎず，サビで少し開く
#   入り方 : イントロなし．歌だけの助走 1 小節 → A メロ．ループは A メロへ戻る
#   調     : A メロ = ハ長調／サビ = 変ホ長調（短 3 度上）／キメのあと A メロでハ長調へ戻る
#   テンポ : 132BPM・4/4．16 分を軽く跳ねる（swing 0.58）．ほかの曲はストレートなので，跳ねるのはこの曲だけ
#   和音   : A メロ = 上がるクリシェ（C – Caug – C6 – C7）→ サブドミナントマイナー（Fm6）→ セカンダリードミナント（A7）．
#            サビ = 丸サ型の変形（FM7 – E7/G# – Am7 – C7/G）＋経過の dim，D7/F#，最後は ♭VI – ♭VII – I のキメ
#   声部   : p1 = 歌（1 音色），p2 = 1 回目は弦の白玉（ガイドトーンの裏メロ），2 回目のサビは 3 度下のハモリ，内声 = エレピ，三角波 = ベース
#   ドラム : A メロ = スネア 3 拍目のハーフ＋ゴースト／サビ 1 回目 = 裏に開いたハット／2 回目 = 16 分ハット／キメ
#   高速アルペジオ: 使わない
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _lib import *

S_CH = ['FM7 E7/G#', 'Am7 C7/G', 'FM7 F#dim7', 'G7sus4 G7', 'FM7 E7/G#', 'Am7 D7/F#', 'Dm7 Em7 F F#dim7', 'G7:2 C:2']
CH = dict(
    up=['N.C.'],
    A=['C Caug', 'C6 C7', 'FM7 Fm6', 'Em7 A7', 'Dm7 G7', 'Em7 Am7', 'Dm7 F/G', 'G7sus4 G7'],
    S=S_CH, S2=S_CH,
    K=['Ab:2 Bb:2', 'C:3 N.C.:1'],
)
V1 = "@vox25 l8 q7 v15 "
UP = V1 + "o4 r2 r e g >c"
A_MEL = V1 + J(["o5 d8. c16 ^ <g e4. r", "o4 a8. g16 ^ e b-4 g r", "o4 a >c e8. d16 ^4 c <a-", "o4 g4 b8. >c+16 ^2",
                "o5 d c <a f8. g16 ^4 r", "o4 g b >d e8. c16 ^4 r", "o4 f a >c d8. e16 ^ d c", "o5 d2 <b4 r4"])
A_PAD = "@strpad l8 q8 v12 " + J(["o4 g2 g+2", "o4 a2 b-2", "o4 e2 d2", "o4 d2 c+2", "o4 f2 f2", "o4 d2 c2", "o4 f2 a2", "o5 c2 <b4 r4"])
S_MEL = V1 + J(["o5 e4 c8. <b16 ^4 >d4", "o5 c4 <a8. >e16 ^4 d c", "o4 a >c e8. e-16 ^4 c4", "o5 d2 ^ <b >d g",
                "o5 e4 c8. <b16 ^4 >e4", "o5 e4 c8. f+16 ^4 e d", "o5 f4 g4 a4 a8. g16", "^4 r4 o5 e4 r4"])
S_PAD = "@strpad l8 q8 v12 " + J(["o4 a2 g+2", "o4 g2 b-2", "o4 a2 a2", "o5 c2 <b2", "o4 a2 g+2", "o4 g2 f+2", "o4 a4 b4 >c4 c4", "o4 b4 r4 g4 r4"])
S_HAR = "@vox l8 q7 v11 " + J(["o5 c4 <a8. g+16 ^4 b4", "o4 a4 e8. >c16 ^4 <b- g", "o4 f a >c8. c16 ^4 <a4", "o4 b2 ^ g b >d",
                               "o5 c4 <a8. g+16 ^4 >c4", "o5 c4 <a8. >d16 ^4 c <a", "o5 d4 e4 f4 f+8. d16", "^4 r4 o5 c4 r4"])
K_MEL = "@brass l8 q7 v14 " + J(["o5 c4 e-4 d4 f4", "o5 e2. r4"])
K_HAR = "@brass l8 q7 v11 " + J(["o4 a-4 >c4 <b-4 >d4", "o5 c2. r4"])
K_R = [['X4 X4 ', 'X4 X4 '], ['X2. ', 'r4 ']]

Z = "................"
DR_UP = dict(noi="........g.g.RRRR", dmc=Z)
DR_A = dict(noi="h.i.h.g.h.i.h.gi" * 7 + "h.i.h.g.RRRRRRRR", dmc=("k.....k.s......." + "k..k....s.....k.") * 3 + "k.....k.s......." + "k.......s.s.tml.")
DR_S = dict(noi="c.h.o.h.h.h.o.hi" + "h.h.o.h.h.h.o.hi" * 6 + "c...c.....RRRRRR", dmc=("k...s.k...k.s..." + "k...s.k..k..s.s.") * 3 + "k...s.k...k.s..." + "k...k...s...tmll")
DR_S2 = dict(noi="c.hihihihihihihi" + "hihihihihihihihi" * 5 + "H.h.H.h.H.h.H.h." + "c...c.....RRRRRR", dmc=("k...s..kk...s..." + "k.k.s..k..k.s..k") * 3 + "k...k...k...k..." + "k...k...s.tmtmll")
DR_K = dict(noi="c...c...c...c..." + "c...............", dmc="k...k...k...k..." + "k...s.s.........")
EB = 3

SONG = dict(
    title="YOAKE MAE", bpm=132, swing=0.58, swing_unit=16, dmc_kit='band', key='C', chords=CH, loop_from='A',
    seq="up A S S2 K", roles=dict(lead='p1', sub='p2', bass='tri'),
    sections={
        'up': sec(CH, 'up', 1, UP, None, ('rest', 'ep', (10, 9)), 'rest', DR_UP, 0),
        'A': sec(CH, 'A', 8, A_MEL, A_PAD, (['two'] * 7 + ['kui'], 'ep', (10, 9)), ['ballad', 'ballad', 'ballad', 'synco', 'ballad', 'synco', 'eight', 'long'], DR_A, 0),
        'S': sec(CH, 'S', 8, S_MEL, S_PAD, (['kui', 'two', 'kui', 'two', 'kui', 'two', 'four', ['X2 ', 'X4 r4 ']], 'ep', (11, 10)),
                 ['synco', 'eight', 'synco', 'eight', 'synco', 'eight', ['X4 ', 'X4 ', 'X4 ', 'X4 '], ['X2 ', 'X4 r4 ']], DR_S, EB),
        'S2': sec(CH, 'S2', 8, S_MEL, S_HAR, (['cut', 'cut', 'cut', 'pulse', 'cut', 'cut', 'four', ['X2 ', 'X4 r4 ']], 'cut', (11, 10)),
                  ['drive', 'drive', 'drive', 'move', 'drive', 'drive', ['X4 ', 'X4 ', 'X4 ', 'X4 '], ['X2 ', 'X4 r4 ']], DR_S2, EB),
        'K': sec(CH, 'K', 2, K_MEL, K_HAR, (K_R, 'cut', (12, 11)), K_R, DR_K, EB),
    })
