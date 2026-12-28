# 4 面「潮のワルツ」— 新曲・オリジナル（2026-12-27）
#
# 設計
#   場面   : 4 面「潮流回廊」．海中をたゆたう．唯一の 3 拍子で，速さより浮遊感
#   入り方 : グロッケンとエレピだけの前奏 8 小節 → A メロ．ループは A メロへ戻る
#   調     : 前奏・A メロ = ヘ長調／サビ・B メロ = ニ長調（短 3 度下）．B メロは ♭VI – ♭VII – I の借用和音をくり返す
#   テンポ : 150BPM・3/4（ほかの曲はすべて 4/4）
#   和音   : A メロ = 下がるベース（C – G/B – Am7 – Em/G – FM7 – C/E），E7/G#・D7/F# の分数，サブドミナントマイナー（Fm6）．
#            サビ = FM7 始まりの ii–V の連鎖，終わりに分数オーギュメント（Ebaug/Db → C）
#   声部   : p1 = 笛の音色の歌，p2 = A メロ後半は 6 度下，サビ前半は弦の白玉・後半はハモリ．内声 = エレピ（白玉・4 分）
#   ドラム : A メロ = ライドとリムだけ／後半 = ゴースト入り／サビ = ワルツの 1 拍キック・2,3 拍スネア／B メロ = タム
#   高速アルペジオ: 使わない
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _lib import *

S_CH = ['FM7', 'G7', 'Em7', 'A7', 'Dm7', 'G7', 'CM7', 'C7', 'FM7', 'G/F', 'Em7', 'Am7', 'Dm7', 'Ebaug/Db', 'C', 'C:2 N.C.:1']
CH = dict(
    intro=['FM7', 'G/F', 'Em7', 'Am7', 'Dm7', 'G7sus4', 'CM7', 'G7sus4:2 G7:1'],
    A=['C', 'G/B', 'Am7', 'Em/G', 'FM7', 'C/E', 'Dm7', 'G7sus4:2 G7:1', 'C', 'E7/G#', 'Am7', 'D7/F#', 'FM7', 'Fm6', 'C/G', 'G7sus4:2 G7:1'],
    S=S_CH, S2=S_CH,
    B=['Ab', 'Bb', 'C', 'C', 'Ab', 'Bb', 'G7sus4', 'G7:2 N.C.:1'],
)
V1 = "@flute l8 q7 v15 "
IN_G = "@glock l8 q8 v11 " + J(["o5 a4 e4 >c4", "o5 b4 g4 >d4", "o5 b4 g4 >d4", "o5 a4 e4 >c4", "o5 a4 f4 >c4", "o5 g4 d4 >c4", "o5 g4 e4 b4", "o5 g4 d4 r4"])
A_MEL = V1 + J(["o4 e4 g4 >c4", "o4 b4. >d ^4", "o5 c4 <a4 >e4", "o5 d4. <b ^4", "o4 a4 >c4 e4", "o5 e4. c ^4", "o4 f4 a4 >d4", "o5 c2 <b4",
                "o4 e4 g4 >c4", "o4 b4. >e ^4", "o5 e4 c4 <a4", "o5 d4. f+ ^4", "o5 e4 c4 <a4", "o5 d4 c4 <a-4", "o4 g4. >c ^4", "o5 d2 <b4"])
A_SUB = "@vox25 l8 q7 v11 " + J(["r2."] * 8 + ["o4 c4 e4 g4", "o4 g+4. b ^4", "o5 c4 <a4 e4", "o4 a4. >d ^4", "o4 g4 e4 c4", "o4 a-4 a-4 f4", "o4 e4. g ^4", "o4 g2 g4"])
S_MEL = V1 + J(["o5 e2 c4", "o5 d4. <b ^4", "o5 d2 <b4", "o5 c+4. e ^4", "o5 f2 d4", "o5 f4. d ^4", "o5 e2 <b4", "o5 c4 <b-4 g4",
                "o5 e2 c4", "o5 d4. g ^4", "o5 g2 e4", "o5 e4. c ^4", "o5 d4 f4 a4", "o5 g2 e-4", "o5 e2.", "^4 r2"])
S_SUB = "@strpad l8 q8 v12 " + J(["o4 a2.", "o4 b2.", "o4 g2.", "o4 g2.", "o4 a2.", "o4 b2.", "o4 g2.", "o4 e2 e4"]) + "| @vox25 l8 q7 v11 " + J(
    ["o5 c2 <a4", "o4 b4. >d ^4", "o5 e2 <b4", "o5 c4. <a ^4", "o4 a4 >d4 f4", "o5 e-2 <b4", "o5 c2.", "^4 r2"])
B_MEL = V1 + J(["o5 e-4 c4 <a-4", "o5 d4 f4 d4", "o5 e2.", "^2 r4", "o5 e-4 c4 e-4", "o5 f4 d4 f4", "o5 g2.", "o5 g4 f4 r4"])
B_SUB = "@vox25 l8 q7 v11 " + J(["o5 c4 <a-4 e-4", "o4 b-4 >d4 <b-4", "o5 c2.", "^2 r4", "o5 c4 <a-4 >c4", "o5 d4 <b-4 >d4", "o5 c2 d4", "o5 d4 <b4 r4"])

Z = "............"
DR_IN = dict(noi="r...x...x..." * 7 + "r...x...RRRR", dmc=Z * 7 + "k.......tml.")
DR_A = dict(noi="r...x...x..." * 7 + "r...x.g.x.g." + "r.i.x.i.x.i." * 7 + "r.i.x.RRRRRR", dmc="k..........." * 8 + ("k.....k....." + "k.........k.") * 3 + "k.....k....." + "k...s.s.tml.")
DR_S = dict(noi="c...h.h.h.h." + "h.o.h.o.h.o." * 6 + "h.o.h.RRRRRR" + "c...h.h.h.h." + "h.o.h.o.h.o." * 5 + "c...c...c..." + "c...........",
            dmc=("k...s...s..." + "k...s..ks...") * 3 + "k...s...s..." + "k...s.s.tml." + ("k...s...s..." + "k..ks...s.k.") * 3 + "k...k...k..." + "k...s.......")
DR_B = dict(noi="e..........." * 6 + "RRRRRRRRRRRR" + "c...c.......", dmc="k...t...m..." + "k...m...l..." + "k...t...m..." + "k...m...l..." + "k...t...m..." + "k...m...l..." + "k...k...k.k." + "k...s.......")
F, D = 5, 2          # 移調量: 前奏・A メロ = ヘ長調，サビ・B メロ = ニ長調

SONG = dict(
    title="SHIO NO WALTZ", bpm=150, beats=3, dmc_kit='band', key='C', chords=CH, loop_from='A',
    seq="intro A S B S2", roles=dict(lead='p1', sub='p2', bass='tri'),
    sections={
        'intro': sec(CH, 'intro', 8, None, IN_G, ([['X4 X4 X4 ']] * 7 + [['X4 X4 ', 'X4 ']], 'ep', (10, 9)), [['X2. ']] * 7 + [['X2 ', 'X4 ']], DR_IN, F, beats=3),
        'A': sec(CH, 'A', 16, A_MEL, A_SUB, ([['X2. ']] * 7 + [['X2 ', 'X4 ']] + [['X4 X4 X4 ']] * 7 + [['X4 X4 ', 'X4 ']], 'ep', (11, 10)),
                 [['X2. ']] * 7 + [['X2 ', 'X4 ']] + [['X4. X8 X4 ']] * 7 + [['X2 ', 'X4 ']], DR_A, F, beats=3),
        'S': sec(CH, 'S', 16, S_MEL, S_SUB, ([['X4 X4 X4 ']] * 15 + [['X2 ', 'r4 ']], 'ep', (11, 10)), [['X4. X8 X4 ']] * 15 + [['X2 ', 'r4 ']], DR_S, D, beats=3),
        'B': sec(CH, 'B', 8, B_MEL, B_SUB, ([['X2. ']] * 7 + [['X2 ', 'r4 ']], 'ep', (11, 10)), [['X2. ']] * 7 + [['X2 ', 'r4 ']], DR_B, D, beats=3),
        'S2': sec(CH, 'S2', 16, S_MEL, S_SUB, ([['X8 X8 X8 X8 X8 X8 ']] * 15 + [['X2 ', 'r4 ']], 'cut', (11, 10)), [['X4 X4 X4 ']] * 15 + [['X2 ', 'r4 ']], DR_S, D, beats=3),
    })
