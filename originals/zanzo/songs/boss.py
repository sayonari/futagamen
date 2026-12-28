# ボス「警告」— 新曲・オリジナル（2026-12-27）
#
# 設計
#   場面   : 1〜4 面のボス戦．緊迫．歌ものにせず，リフとキメで押す
#   入り方 : 3-3-2 のリフ 4 小節から．ループはリフへ戻る（全体がループ）
#   調     : ホ短調で通す（転調しない代わりに拍子を変える）．MML はイ短調で書く
#   テンポ : 160BPM．4/4 の間に 3/4 の小節を差し込む（リフのあとに 2 小節，A のあとに 4 小節）．拍子が変わるのはこの曲だけ
#   和音   : 半音上の ♭II（Am – Bb）をぶつけるリフ，経過の dim（G#dim7，D#dim7），二重ドミナント（B7 → E7），裏コード（Ab7 → Gm7，Bb7 → Am，F7 → E7）
#   声部   : p1 = 金管のリフと長い音，p2 = トレモロの持続音（前半）→ 下のハモリ（後半），内声 = 16 分のカッティング，三角波 = ベース
#   ドラム : リフ = リフと同じ位置を叩く／3/4 = タムの受け渡し／A = キックを詰めた 8 ビート／B = 16 分ハット／キメとストップ
#   高速アルペジオ: 使わない
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _lib import *

CH = dict(
    R=['Am Bb', 'Am G#dim7', 'Am Bb', 'B7:2 E7:2'],
    R3=['Am:2 Bb:1', 'B7:2 E7:1'],
    A=['Am', 'F7', 'Dm7 D#dim7', 'E7', 'Am', 'F7', 'Bm7-5 Bb7', 'E7sus4 E7'],
    T=['Dm7', 'E7', 'F7', 'E7:2 N.C.:1'],
    B=['FM7 E7', 'Am7 Ab7', 'Gm7 C7', 'FM7 Bb7', 'Am:2 G:1 F:1', 'E7', 'Am:2 G:1 F:1', 'E7:2 N.C.:2'],
    K=['F7:2 E7:2', 'Am:1 N.C.:3'],
)
H1 = "@hitbrs l8 q7 v15 "
B1 = "@brass l8 q7 v15 "
TR = "@trem l8 q8 v10 "
V2 = "@brass l8 q7 v11 "
R_P1 = H1 + J(["o4 a8. a16 r a b-8. b-16 r b-", "o4 a8. a16 r >c <b8. b16 r >d", "o4 a8. a16 r >e <b-8. b-16 r >f", "o5 f+4 d+4 e4 <g+4"])
R_P2 = TR + J(["o4 e1", "o4 e2 f2", "o4 e1", "o4 a2 g+2"])
R3_P1 = H1 + J(["o4 a8. >c16 ^ e f4", "o5 f+8. d+16 ^4 e4"])
R3_P2 = TR + J(["o4 e2 d4", "o4 a2 g+4"])
A_P1 = B1 + J(["o5 c2 ^ <a >c e", "o5 c2 ^ <a >c e-", "o5 d4 f4 f+4 a4", "o5 g+2. r4", "o5 a2 ^ g e c", "o5 a2 ^ g e- c", "o5 d4 f4 d4 a-4", "o5 a2 g+4 r4"])
A_P2 = TR + J(["o4 a1", "o4 a1", "o4 a2 a2", "o4 b2. r4", "o5 c1", "o5 c1", "o4 a2 a-2", "o5 d2 d4 r4"])
T_P1 = B1 + J(["o5 f4 d4 f4", "o5 g+4 e4 g+4", "o5 a4 f4 a4", "o5 b4 g+4 r4"])
T_P2 = TR + J(["o4 a2.", "o4 b2.", "o5 c2.", "o5 d4 d4 r4"])
B_P1 = B1 + J(["o5 a8. e16 ^ c <b8. >e16 ^ g+", "o5 a8. e16 ^ c a-8. e-16 ^ c", "o5 g8. d16 ^ <b- >g8. e16 ^ c", "o5 f8. c16 ^ <a >f8. d16 ^ <a-",
               "o5 e4 c4 d4 c4", "o4 b8. >d8. e ^2", "o5 e4 a4 g4 f4", "o5 e4 g+4 r2"])
B_P2 = V2 + J(["o5 e8. c16 ^ <a g+8. b16 ^ >e", "o5 e8. c16 ^ <a >e-8. c16 ^ <a-", "o5 d8. <b-16 ^ g >e8. c16 ^ <g", "o5 c8. <a16 ^ f >d8. <a-16 ^ f",
               "o5 c4 <a4 b4 a4", "o4 g+8. b8. b ^2", "o5 c4 e4 d4 c4", "o4 b4 >e4 r2"])
K_P1 = H1 + J(["o5 e-4 c4 d4 <b4", "o4 a4 r2."])
K_P2 = V2 + J(["o4 a4 a4 g+4 g+4", "o4 e4 r2."])
RR = ['X8. X16 r8 X8 ', 'X8. X16 r8 X8 ']

DR_R = dict(noi="H..i..h.H..i..h." * 3 + "c...c...c...c...", dmc="k..k..s.k..k..s." * 3 + "k...k...s.s.tml.")
DR_R3 = dict(noi="H..i..h.c..." + "H..i....c...", dmc="k..k..s.k.s." + "k..k..s.tml.")
DR_A = dict(noi="c.h.h.h.h.h.h.h." + "h.h.h.h.h.h.h.h." * 6 + "h.h.h.h.RRRRRRRR", dmc=("k...s..k..k.s..." + "k..ks...k.k.s.s.") * 3 + "k...s..k..k.s..." + "k...s...s.s.tmll")
DR_T = dict(noi="o...o...o..." * 3 + "c...........", dmc="k...t...m..." + "k...m...l..." + "k...t...m..." + "k...s.s.....")
DR_B = dict(noi="c.hihihihihihihi" + "hihihihihihihihi" * 3 + "c...c...c...c..." + "c.......RRRRRRRR" + "c...c...c...c..." + "c...c...........",
            dmc=("k.k.s..kk.k.s..." + "k.k.s.k..kk.s.tl") * 2 + "k...k...k...k..." + "k..k..k.s.s.s.s." + "k...k...k...k..." + "k...s...ttmmllll")
DR_K = dict(noi="c...c...c...c..." + "c...............", dmc="k...k...s...s..." + "k...............")
EM = -5

SONG = dict(
    title="KEIKOKU", bpm=160, dmc_kit='band', key='C', chords=CH,
    seq="R R3 A T B K", roles=dict(lead='p1', sub='p2', bass='tri'),
    sections={
        'R': sec(CH, 'R', 4, R_P1, R_P2, ([RR, RR, RR, ['X4 X4 ', 'X4 X4 ']], 'cut', (12, 11)), [RR, RR, RR, ['X4 X4 ', 'X4 X4 ']], DR_R, EM),
        'R3': sec(CH, 'R3', 2, R3_P1, R3_P2, ([['X8. X16 ^8 X8 ', 'X4 '], ['X8. X16 ^4 ', 'X4 ']], 'cut', (12, 11)), [['X8. X16 ^8 X8 ', 'X4 '], ['X8. X16 ^4 ', 'X4 ']], DR_R3, EM, beats=3),
        'A': sec(CH, 'A', 8, A_P1, A_P2, (['cut16'] * 7 + [['X4 X4 ', 'X4 r4 ']], 'cut', (11, 10)), ['synco', 'synco', 'eight', 'drive', 'synco', 'synco', 'eight', ['X4 X4 ', 'X4 r4 ']], DR_A, EM),
        'T': sec(CH, 'T', 4, T_P1, T_P2, ([['X4 X4 X4 ']] * 3 + [['X4 X4 ', 'r4 ']], 'cut', (12, 11)), [['X4 X4 X4 ']] * 3 + [['X4 X4 ', 'r4 ']], DR_T, EM, beats=3),
        'B': sec(CH, 'B', 8, B_P1, B_P2, (['cut16'] * 4 + [['X2 ', 'X4 ', 'X4 '], ['X8. X8. X8 ^2 '], ['X2 ', 'X4 ', 'X4 '], ['X4 X4 ', 'r2 ']], 'cut', (11, 10)),
                 ['drive'] * 4 + [['X2 ', 'X4 ', 'X4 '], ['X8. X8. X8 ^2 '], ['X2 ', 'X4 ', 'X4 '], ['X4 X4 ', 'r2 ']], DR_B, EM),
        'K': sec(CH, 'K', 2, K_P1, K_P2, ([['X4 X4 ', 'X4 X4 '], ['X4 ', 'r2. ']], 'cut', (12, 11)), [['X4 X4 ', 'X4 X4 '], ['X4 ', 'r2. ']], DR_K, EM),
    })
