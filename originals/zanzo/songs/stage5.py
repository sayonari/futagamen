# 5 面「虚数の果て」— 新曲・オリジナル（2026-12-27）
#
# 設計
#   場面   : 5 面「虚数宙域」．最終面．全曲で最も速く，短調で追い立てる
#   入り方 : サビから始まる（頭サビ 8 小節）→ A メロ．ループは A メロへ戻る
#   調     : サビ = ハ短調／A メロ = 変ホ短調（短 3 度上）／B メロ = 嬰ヘ短調（さらに短 3 度上）／落とした D メロ = ハ短調．短 3 度ずつ上がってサビで戻る
#   テンポ : 192BPM・4/4．旋律は 16 分の食いを 1 小節に 2 回
#   和音   : サビ = FM7 – G – Em7 – Am7 型に Bm7-5 – E7，A7/C#，経過の dim（F#dim7，G#dim7）で上がるベース．
#            A メロは 1 小節 1 和音で溜め，B メロは ii–V を下へ連鎖（E7 → Am7 – D7 → Gm7 – C7 → FM7）して ♭VII・sus4 で止める
#   声部   : p1 = 歌，p2 = サビは 3 度下／A メロは 2 小節ごとの掛け合い／D メロは弦．内声 = カッティング
#   ドラム : サビ = 2 ビート／A メロ = 16 分ハットとスネア 3 拍目／B メロ = 4 つ打ち → ロール／D メロ = ライドのハーフタイム／キメ
#   高速アルペジオ: 使わない
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _lib import *

S_A = ['FM7 G', 'Em7 Am7', 'FM7 G', 'Am:2 G/B:1 C:1', 'Dm7 G7', 'CM7 FM7', 'Bm7-5 E7', 'Am:3 N.C.:1']
S_B = ['FM7 G', 'Em7 Am7', 'Dm7 E7', 'Am7 A7/C#', 'Dm7 Em7', 'FM7 F#dim7', 'G:2 G#dim7:2', 'Am:3 N.C.:1']
CH = dict(
    S0=S_A, S=S_A + S_B,
    A=['Am7', 'Am7', 'FM7', 'FM7', 'Dm7', 'Dm7 E7', 'Am7 C/G', 'F#m7-5:2 E7:2'],
    B=['FM7 E7', 'Am7 D7', 'Gm7 C7', 'FM7', 'Bb', 'C', 'E7sus4', 'E7:3 N.C.:1'],
    D=['Am7', 'Am7/G', 'F#m7-5', 'FM7', 'Dm7', 'E7/G#', 'Am7', 'E7:2 N.C.:2'],
    K=['F:2 G:2', 'Am', 'F:2 G:2', 'Ab:1 Bb:1 N.C.:2'],
)
V1 = "@vox l8 q7 v15 "
V2 = "@vox25 l8 q7 v11 "
S1_MEL = J(["o5 e8. c16 ^ <a >d8. <b16 ^ g", "o4 b8. >e16 ^4 c8. <a16 ^4", "o5 e8. c16 ^ f d8. <b16 ^ >g", "o5 e2 d4 e4",
            "o5 f8. d16 ^ <a b8. >d16 ^ f", "o5 e8. c16 ^ <g a8. >c16 ^ e", "o5 d f a8. g+16 ^4 e4", "o5 a2. r4"])
S2_MEL = J(["o5 e8. c16 ^ <a >d8. <b16 ^ g", "o4 b8. >e16 ^4 c8. <a16 ^4", "o5 f8. d16 ^ a g+8. e16 ^ b", "o5 a2 g4 e4",
            "o4 f a f4 g b g4", "o4 a >c <a4 a >c <a4", "o4 b4 >d4 <b4 >d4", "o5 e2. r4"])
S1_HAR = J(["o5 c8. <a16 ^ f b8. g16 ^ d", "o4 g8. b16 ^4 a8. e16 ^4", "o5 c8. <a16 ^ >c <b8. g16 ^ >d", "o5 c2 <b4 >c4",
            "o5 d8. <a16 ^ f g8. b16 ^ >d", "o5 c8. <g16 ^ e f8. a16 ^ >c", "o4 b >d f8. e16 ^4 <b4", "o5 e2. r4"])
S2_HAR = J(["o5 c8. <a16 ^ f b8. g16 ^ d", "o4 g8. b16 ^4 a8. e16 ^4", "o5 d8. <a16 ^ >d <b8. g+16 ^ >e", "o5 e2 c+4 c+4",
            "o4 d f d4 e g e4", "o4 f a f4 f+ a f+4", "o4 g4 b4 g+4 b4", "o5 c2. r4"])
A_V1 = V1 + J(["o4 e16 e16 a e >c8. <a16 ^ r4", "r1", "o4 f16 f16 a f >c8. <a16 ^ r4", "r1",
               "o4 f16 f16 a >d f8. e16 ^ d <a", "o5 d4 <b8. g+16 ^2", "o5 c8. e16 ^ c <g8. >e16 ^ c", "o5 e4 c4 <b4 g+4"])
A_V2 = V2 + J(["r1", "o4 g16 g16 >c <g >e8. c16 ^ r4", "r1", "o4 a16 a16 >c <a >e8. c16 ^ r4",
               "r1", "o4 a4 g+8. e16 ^2", "o4 a8. >c16 ^ <a e8. >c16 ^ <g", "o5 c4 <a4 g+4 e4"])
B_V1 = V1 + J(["o4 a4 >c8. <b16 ^4 g+4", "o5 c4 e8. d16 ^4 f+4", "o5 d4 f8. e16 ^4 c4", "o5 c2. r4",
               "o5 d4 f4 b-4. a", "^2 o5 g4 e4", "o5 e8. e16 ^ e a8. a16 ^ a", "o5 g+8. b16 ^4 b4 r4"])
B_V2 = V2 + J(["o4 e4 a8. g+16 ^4 e4", "o4 a4 >c8. <a16 ^4 >d4", "o4 b-4 >d8. c16 ^4 <b-4", "o4 a2. r4",
               "o4 b-4 >d4 f4. f", "^2 o5 e4 c4", "o4 b8. b16 ^ b >e8. e16 ^ e", "o5 e8. g+16 ^4 g+4 r4"])
D_V1 = V1 + J(["o4 e2 a2", "o4 b2 >c2", "o5 e2 c2", "o4 a2. r4", "o4 f2 a2", "o4 b2 >d2", "o5 c2 e2", "o5 e4 g+4 r2"])
D_V2 = "@strpad l8 q8 v12 " + J(["o4 c1", "o4 e1", "o4 a1", "o4 e2. r4", "o4 d1", "o4 e1", "o4 g1", "o4 b4 >e4 r2"])
K_MEL = "@brass l8 q7 v14 " + J(["o5 c8. c8. c d8. d8. d", "o5 e2. r4", "o5 c8. c8. c d8. d8. d", "o5 e-4 f4 r2"])
K_HAR = "@brass l8 q7 v11 " + J(["o4 a8. a8. a b8. b8. b", "o5 c2. r4", "o4 a8. a8. a b8. b8. b", "o5 c4 d4 r2"])
K_R = [['X8. X8. X8 ', 'X8. X8. X8 '], ['X2. r4 '], ['X8. X8. X8 ', 'X8. X8. X8 '], ['X4 ', 'X4 ', 'r2 ']]

D_W = "k.s.kks.k.s.k.sk"
DR_S8 = dict(noi="c.h.h.h.h.h.h.h." + "h.h.h.h.h.h.h.h." * 5 + "h.h.h.h.RRRRRRRR" + "c...c...c.......", dmc=D_W * 6 + "k.s.k.s.s.s.tmll" + "k...k...k.s.....")
DR_S16 = dict(noi="c.h.h.h.h.h.h.h." + "h.h.h.h.h.h.h.h." * 5 + "h.h.h.h.RRRRRRRR" + "c...c...c......." + "c.o.h.o.h.o.h.o." + "h.o.h.o.h.o.h.o." * 3 + "c...c...c...c..." * 3 + "c...c...c.......",
              dmc=D_W * 6 + "k.s.k.s.s.s.tmll" + "k...k...k.s....." + ("k...s..kk.k.s..." + "k.k.s..k.k..s.sk") * 2 + "k..ks..kk..ks..k" + "k..ks..kk..ks..k" + "k.k.s.s.ttmmllll" + "k...k...k.s.....")
DR_A = dict(noi="hihihihiHihihihi" * 7 + "hihihihiRRRRRRRR", dmc=("k.......s.k....." + "k..k....s......k") * 3 + "k.......s.k....." + "k...k...s.s.tml.")
DR_B = dict(noi="o...o...o...o..." * 4 + "h.h.S.h.h.h.S.he" * 2 + "RRRRRRRRRRRRRRRR" + "c...c...c.......", dmc="k...k...k...k..." * 6 + "k...k...k.k.k.k." + "k...s...s.......")
DR_D = dict(noi="r...r...r...r..." * 6 + "r...r...RRRRRRRR" + "c...............", dmc="k...........s..." * 6 + "k.......ssssssss" + "k...s...........")
DR_K = dict(noi="c..c..c.c..c..c." + "c.......h.h.h.h." + "c..c..c.c..c..c." + "c...c...........", dmc="k..k..k.s..s..s." + "k.......s..ss.tm" + "k..k..k.s..s..s." + "k...k...ttmmllll")
SI = ['push', 'pulse', 'push', ['X2 ', 'X4 ', 'X4 '], 'push', 'pulse', 'pulse', ['X4 X4 X4 ', 'r4 ']]
SI2 = ['push', 'pulse', 'push', 'pulse', 'four', 'four', 'four', ['X4 X4 X4 ', 'r4 ']]
SB = ['drive', 'drive', 'drive', ['X4 X8 X8 ', 'X8 X8 ', 'X8 X8 '], 'drive', 'drive', 'move', ['X4 X4 X4 ', 'r4 ']]
SB2 = ['drive', 'drive', 'drive', 'move', 'drive', 'drive', 'drive', ['X4 X4 X4 ', 'r4 ']]
CM, EBM, FSM = 3, 6, -3

SONG = dict(
    title="KYOSUU NO HATE", bpm=192, dmc_kit='band', key='C', chords=CH, loop_from='A',
    seq="S0 A B S D K", roles=dict(lead='p1', sub='p2', bass='tri'),
    sections={
        'S0': sec(CH, 'S0', 8, V1 + S1_MEL, V2 + S1_HAR, (SI, 'cut', (11, 10)), SB, DR_S8, CM),
        'A': sec(CH, 'A', 8, A_V1, A_V2, (['cut16'] * 7 + [['X4 X4 ', 'X4 X4 ']], 'cut', (11, 10)), ['synco'] * 7 + [['X4 X4 ', 'X4 X4 ']], DR_A, EBM),
        'B': sec(CH, 'B', 8, B_V1, B_V2, (['pulse'] * 7 + [['X4 X4 X4 ', 'r4 ']], 'ep', (11, 10)), ['drive', 'drive', 'drive', 'long', 'drive', 'drive', 'move', ['X4 X4 X4 ', 'r4 ']], DR_B, FSM),
        'S': sec(CH, 'S', 16, V1 + S1_MEL + "| " + S2_MEL, V2 + S1_HAR + "| " + S2_HAR, (SI + SI2, 'cut', (11, 10)), SB + SB2, DR_S16, CM),
        'D': sec(CH, 'D', 8, D_V1, D_V2, (['pad'] * 7 + [['X2 ', 'r2 ']], 'ep', (10, 9)), ['whole'] * 7 + [['X2 ', 'r2 ']], DR_D, CM),
        'K': sec(CH, 'K', 4, K_MEL, K_HAR, (K_R, 'cut', (12, 11)), K_R, DR_K, CM),
    })
