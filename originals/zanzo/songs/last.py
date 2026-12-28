# 最終ボス「虚核」— 新曲・オリジナル（2026-12-27）
#
# 設計
#   場面   : 最終ボス戦．ボス曲より速く，歌える主題を持たせて決戦らしく
#   入り方 : 全員で駆け上がるキメ 4 小節（3-3-2 ×2）→ A メロ．ループは A メロへ戻る
#   調     : A メロ = ハ短調／B メロ = 変ホ短調（短 3 度上）／サビ = ハ短調／最後のサビ = 嬰ハ短調（半音上）．ループで A メロのハ短調へ落ちる
#   テンポ : 200BPM・4/4
#   和音   : A メロ = Am – F – G – E7/G# の半小節進行，F#dim7 の経過．B メロ = FM7 始まりの ii–V，Bm7-5 – Bb7 – E7．
#            サビ = 上がるベース（Am – G/B – C – D/F# – F – G – G#dim7 – Am）
#   声部   : p1 = 50% のリード（1 音色），p2 = A メロは 3 度下（1 小節おき），B メロは弦，サビはハモリ．内声 = カッティング／エレピ
#   ドラム : キメ／A メロ = 4 つ打ち寄り＋裏ハット／B メロ = ライドのハーフタイム／サビ = 16 分ハット／最後のサビ = 2 ビート
#   高速アルペジオ: 使わない
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _lib import *

S_CH = ['Am G/B', 'C D/F#', 'F G', 'E7sus4 E7', 'Am G/B', 'C D/F#', 'F:2 G:1 G#dim7:1', 'Am:3 N.C.:1']
CH = dict(
    I=['Am:2 C:2', 'D:2 F:2', 'Am:2 C:2', 'E7:3 N.C.:1'],
    A=['Am F', 'G E7/G#', 'Am F', 'Dm7 E7', 'Am F', 'G C/E', 'Dm7 F#dim7', 'E7sus4 E7'],
    B=['FM7 G/F', 'Em7 A7', 'Dm7 G7', 'CM7 C7', 'FM7 G/F', 'E7/G# Am7', 'Bm7-5 Bb7', 'E7:3 N.C.:1'],
    S=S_CH, S2=S_CH,
)
V1 = "@lead l8 q7 v15 "
V2 = "@lead25 l8 q7 v11 "
I_P1 = "@brass l8 q7 v14 " + J(["o4 a8. >c8. e c8. e8. g", "o5 d8. f+8. a f8. a8. >c", "o4 a8. >c8. e c8. e8. g", "o5 e4 g+4 b4 r4"])
I_P2 = "@brass l8 q7 v11 " + J(["o3 a8. >c8. e c8. e8. g", "o4 d8. f+8. a f8. a8. >c", "o3 a8. >c8. e c8. e8. g", "o4 b4 >e4 g+4 r4"])
I_R = [['X8. X8. X8 ', 'X8. X8. X8 ']] * 3 + [['X4 X4 X4 ', 'r4 ']]
A_P1 = V1 + J(["o5 e8. e16 ^ c <a8. >c16 ^ <a", "o4 b8. b16 ^ >d <g+8. b16 ^ >e", "o5 e8. e16 ^ a f8. f16 ^ c", "o5 d4 f4 e2",
               "o5 e8. e16 ^ c <a8. >c16 ^ <a", "o5 d8. d16 ^ <b >e8. e16 ^ g", "o5 f4 a4 a4 >c4", "o5 b2 g+4 r4"])
A_P2 = V2 + J(["o5 c8. c16 ^ <a f8. a16 ^ f", "r1", "o5 c8. c16 ^ e c8. c16 ^ <a", "o4 a4 >d4 <b2",
               "o5 c8. c16 ^ <a f8. a16 ^ f", "r1", "o5 d4 f4 f+4 a4", "o5 e2 e4 r4"])
B_P1 = V1 + J(["o4 a2 g4 b4", "o4 g2 ^ e c+ e", "o4 f2 d4 f4", "o4 e2 ^ c <b- >c", "o4 a2 b4 >d4", "o5 e2 ^ c <a >c", "o5 d4 f4 d4 <a-4", "o4 b2 g+4 r4"])
B_P2 = "@strpad l8 q8 v12 " + J(["o4 e2 d2", "o4 d2 c+2", "o4 c2 o3 b2", "o3 b2 b-2", "o4 e2 d2", "o4 g+2 g2", "o4 a2 a-2", "o4 d2 d4 r4"])
S_P1 = V1 + J(["o5 e4 a8. g16 ^4 d4", "o5 e4 g8. f+16 ^4 d4", "o5 c4 f8. e16 ^ d <b >d", "o5 e2 ^ d <b g+",
               "o5 e4 a8. b16 ^4 g4", "o5 g4 >c8. <a16 ^4 f+4", "o5 a4 f4 g4 b4", "o5 a2. r4"])
S_P2 = V2 + J(["o5 c4 e8. d16 ^4 <b4", "o5 c4 e8. d16 ^4 <a4", "o4 a4 >c8. c16 ^ <b g b", "o4 b2 ^ b g+ e",
               "o5 c4 e8. g16 ^4 d4", "o5 e4 g8. f+16 ^4 d4", "o5 f4 c4 d4 f4", "o5 e2. r4"])

DR_I = dict(noi="c..h..h.c..h..h." * 3 + "c...c...c.......", dmc="k..k..k.k..k..s." * 3 + "k...k...s.s.tml.")
DR_A = dict(noi="c.h...h...h...h." + "..o...o...o...o." * 6 + "..o...o.RRRRRRRR", dmc="k...k.s.k...k.s." * 7 + "k...k.s.s.s.tmll")
DR_B = dict(noi="r.r.r.r.r.r.r.r." * 6 + "RRRRRRRRRRRRRRRR" + "c...c...c.......", dmc=("k.....k.s......." + "k..k....s...t.m.") * 3 + "k...k...k.k.k.k." + "k...k...s.......")
DR_S = dict(noi="c.hihihihihihihi" + "hihihihihihihihi" * 5 + "c...c...c.c.c.c." + "c...c...c.......", dmc=("k...s.k.k...s..k" + "k.k.s...kk..s.s.") * 3 + "k...k...k.s.s.s." + "k...k...s.tmll..")
DR_S2 = dict(noi="c.h.h.h.h.h.h.h." + "h.h.h.h.h.h.h.h." * 5 + "c...c...c.c.c.c." + "c...c...c.......", dmc="k.s.k.s.kks.k.s." * 6 + "k...k...k.s.s.s." + "k...k...s.tmll..")
SI = ['push', 'push', 'pulse', 'two', 'push', 'push', ['X2 ', 'X4 ', 'X4 '], ['X4 X4 X4 ', 'r4 ']]
SB = ['drive', 'drive', 'drive', 'move', 'drive', 'drive', ['X4 X4 ', 'X4 ', 'X4 '], ['X4 X4 X4 ', 'r4 ']]
CM, EBM, CSM = 3, 6, 4

SONG = dict(
    title="KYOKAKU", bpm=200, dmc_kit='band', key='C', chords=CH, loop_from='A',
    seq="I A B S S2", roles=dict(lead='p1', sub='p2', bass='tri'),
    sections={
        'I': sec(CH, 'I', 4, I_P1, I_P2, (I_R, 'cut', (12, 11)), I_R, DR_I, CM),
        'A': sec(CH, 'A', 8, A_P1, A_P2, (['cut'] * 7 + [['X4 X4 ', 'X4 r4 ']], 'cut', (11, 10)), ['drive'] * 7 + [['X4 X4 ', 'X4 r4 ']], DR_A, CM),
        'B': sec(CH, 'B', 8, B_P1, B_P2, (['two'] * 6 + ['pulse', ['X4 X4 X4 ', 'r4 ']], 'ep', (11, 10)), ['long'] * 6 + ['drive', ['X4 X4 X4 ', 'r4 ']], DR_B, EBM),
        'S': sec(CH, 'S', 8, S_P1, S_P2, (SI, 'cut', (11, 10)), SB, DR_S, CM),
        'S2': sec(CH, 'S2', 8, S_P1, S_P2, (SI, 'cut', (11, 10)), SB, DR_S2, CSM),
    })
