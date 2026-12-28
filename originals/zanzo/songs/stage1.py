# 1 面「暁をぬけて」— 新曲・オリジナル（2026-12-27）
#
# 設計（作る前に決めたこと）
#   場面   : 1 面「暁の雲海」．朝焼けの空を抜けていく最初の面．明るく，前へ進む曲
#   入り方 : サビから始まる（頭サビ 8 小節）→ 全員のキメ 4 小節 → A メロ．ループは A メロへ戻る
#   調     : サビ = ニ長調／A メロ = ロ長調（短 3 度下）／B メロ = ト長調（サビの下属調）／落とした D メロ = ロ長調．MML はハ長調で書きセクションごとに移調
#   テンポ : 176BPM・4/4．旋律は 16 分の食い（拍の頭を 16 分ぶん先取りして伸ばす）
#   和音   : 1 小節に 2 つが基本．分数コード（G/F，Am7/G，F/G），半音で下がるベース（Am7 → Am7/G → F#m7-5 → Fm6），
#            経過の dim（G#dim7，F#dim7），セカンダリードミナント（A7，E7，C7），サビ終わりの ♭VI–♭VII–I のキメ
#   声部   : p1 = 歌 1，p2 = 歌 2（A メロは 2 小節ずつ掛け合い，サビは 3 度下のハモリ），内声 2 声 = カッティング／エレピ，三角波 = ベース，
#            ノイズ = ハット・ゴースト・クラッシュ，DPCM = キック・スネア・タム
#   ドラム : 頭サビ・サビ = キックを 16 分へずらした 16 ビート／A メロ = スネア 3 拍目＋ゴースト／B メロ = タムのハーフ → 4 つ打ち → ロール → ストップ／
#            D メロ = ライドとリムだけ／最後のサビ後半 = 2 ビート
#   高速アルペジオ: 使わない
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _lib import *

S_A = ['F G/F', 'Em7 Am7', 'Dm7 G7', 'C G/B', 'Am7 Am7/G', 'F#m7-5 Fm6', 'Em7 A7', 'Dm7:2 G7:1 N.C.:1']
S_B = ['F G/F', 'Em7 Am7', 'Dm7 E7', 'Am7:2 Gm7:1 C7:1', 'FM7 G', 'G#dim7 Am7', 'Dm7 Em7 F G', 'Ab:1 Bb:1 C:2']
KI = ['Dm7 G7', 'Em7 Am7', 'F:2 F#dim7:2', 'G7sus4:2 G7:1 N.C.:1']
CH = dict(
    S0=S_A, intro=KI, inter=KI, S=S_A + S_B, S2=S_A + S_B,
    A=['C G/B', 'Am7 Em/G', 'FM7 E7', 'Am7 D7', 'Dm7 G7', 'Em7 A7', 'Dm7 F/G', 'G7:3 N.C.:1'],
    B=['FM7', 'Em7 A7', 'Dm7', 'G7sus4 G7', 'Ab', 'Bb', 'G7sus4', 'G7:3 N.C.:1'],
    D=['FM7', 'G/F', 'Em7', 'Am7', 'Dm7', 'Fm6', 'G7sus4', 'G7:2 N.C.:2'],
)
V1 = "@vox l8 q7 v15 "
V2 = "@vox25 l8 q7 v12 "
S1_MEL = J(["o5 r c c8. <a16 ^ >d4 <b", "o5 g4 e8. c16 ^4 r4", "o5 r d d8. <a16 ^ >f4 d", "o5 e4 c8. <g16 ^4 b4",
            "o5 r c c8. e16 ^ a4 g", "o5 e4 c8. <a-16 ^4 >d4", "o4 b >d e8. c+16 ^4 <a r", "o5 d c <a f g4 r4"])
S2_MEL = J(["o5 r c c8. <a16 ^ >d4 <b", "o5 g4 e8. c16 ^4 r4", "o5 r d d8. f16 ^ e4 <b", "o5 c2 <b-4 >c e",
            "o5 f e c8. d16 ^ e d <b", "o5 d <b g+8. >c16 ^4 <a r", "o4 f a g b a >c d4", "o5 e- r f r e4 r4"])
S1_HAR = J(["o4 r a a8. f16 ^ b4 g", "o5 e4 <b8. a16 ^4 r4", "o4 r a a8. f16 ^ >d4 <b", "o5 c4 <g8. e16 ^4 g4",
            "o4 r a a8. >c16 ^ e4 e", "o5 c4 <a8. f16 ^4 a-4", "r1", "o4 a a f d d4 r4"])
S2_HAR = J(["o4 r a a8. f16 ^ b4 g", "o5 e4 <b8. a16 ^4 r4", "o4 r a a8. >d16 ^ <b4 g+", "o4 a2 g4 g >c",
            "o5 d c <a8. b16 ^ >c <b g", "o4 b g+ e8. a16 ^4 e r", "r1", "o5 c r d r c4 r4"])
A_V1 = V1 + J(["o4 r g >c <g >e8. d16 ^4", "o4 r a >c <a >e8. <b16 ^4", "r1", "r1",
               "o4 r a >d <a >f8. d16 ^4", "o4 r b >e <b >g8. e16 ^4", "o5 d4. c ^4 <a4", "o4 b r b16 b16 b >d4 r4"])
A_V2 = V2 + J(["r1", "r1", "o4 r a >c <a b8. g+16 ^4", "o4 r a >c e d8. <a16 ^4",
               "r1", "r1", "o4 a4. g ^4 f4", "o4 g r g16 g16 g b4 r4"])
B_V1 = V1 + J(["o4 r4 a4 >c4. <b", "^2 o4 r >c+ e c+", "o4 r4 >d4 f4. d", "^2 o4 r >d f g",
               "o4 r4 >c4 e-4. d", "^2 o4 r >d f b-", "o5 c8. c16 ^ c d8. d16 ^ d", "o5 d16 d16 d f8. g16 ^4 r4"])
B_V2 = V2 + J(["r1", "o4 r2 r a >c+ <a", "r1", "o4 r2 r b >d <b", "r1", "o4 r2 r b- >d f",
               "o4 a8. a16 ^ a a8. a16 ^ a", "o4 b16 b16 b >d8. d16 ^4 r4"])
D_V1 = V1 + J(["o4 a2. g4", "o4 b2. >d4", "o5 d2 <b4 g4", "o5 c2. r4", "o4 f4. a ^4 >d4", "o5 d2 c4 <a-4", "o4 g2 >c2", "o4 b4 >d4 r2"])
D_V2 = V2 + J(["r1", "r1", "o4 b2 g4 e4", "o4 e2. r4", "r1", "o4 a-2 a-4 f4", "o4 d2 f2", "o4 g4 b4 r2"])
K_MEL = "@brass l8 q7 v14 " + J(["o4 f r16 a16 ^ >d r c <b4", "o4 g r16 b16 ^ >e r d c4", "o4 a r16 >c16 ^ f r e- c4", "o5 d4 c4 <b4 r4"])
K_HAR = "@brass l8 q7 v11 " + J(["o4 d r16 f16 ^ a r a g4", "o4 e r16 g16 ^ >c r <b a4", "o4 f r16 a16 ^ >c r c <a4", "o4 a4 g4 g4 r4"])
KA, KB = 'X8 r16 X16 ^8 X8 ', 'r8 X8 X4 '
K_R = [[KA, KB], [KA, KB], [KA, KB], ['X4 X4 ', 'X4 ', 'r4 ']]

# ---- ドラム（16 ステップ/小節）
N_S = "h.o.h.o.h.o.h.o."
D_S1, D_S2 = "k...s..k.k..s..k", "k.k.s..k.k..s.s."
N_SF, D_SF = "c.......h.h.....", "k...s.s.ttmmllk."
N_KM, D_KM = "c...c...c.......", "k...k...k.s....."
DR_S8 = dict(noi="c.o.h.o.h.o.h.o." + N_S * 5 + N_SF + N_KM, dmc=(D_S1 + D_S2) * 3 + D_SF + D_KM)
DR_S16 = dict(noi="c.o.h.o.h.o.h.o." + N_S * 5 + N_SF + N_KM + "c.o.h.o.h.o.h.o." + N_S * 4 + "h.o.h.o.h.o.RRRR" + N_SF + "c.......gggggggg",
              dmc=(D_S1 + D_S2) * 3 + D_SF + D_KM + (D_S2 + D_S1) * 3 + "k..k.s..t.tm.mll" + "k.s.....ssssssss")
D_W = "k.s.k.s.k.s.k.s."
DR_S2 = dict(noi="c.o.h.o.h.o.h.o." + N_S * 5 + N_SF + N_KM + "c.h.h.h.h.h.h.h." + "h.h.h.h.h.h.h.h." * 4 + "h.h.h.h.h.h.RRRR" + N_SF + "c...............",
             dmc=(D_S1 + D_S2) * 3 + D_SF + D_KM + D_W * 5 + D_S1 + "k..k.s..t.tm.mll" + "k.s.............")
DR_K = dict(noi="c..i....c...h..." * 3 + "c...c...c.......", dmc="k..k...k..k.s..." * 3 + "k...s...k.tml...")
N_A = "h.ihh.i.hgihh.ig"
DR_A = dict(noi=N_A * 6 + "h.h.h.h.h.h.h.hR" + "c...RRh.c.......", dmc=("k.....k.s......k" + "k..k....s...k...") * 3 + "k.......k...s.s." + "k...sss.k.......")
DR_B = dict(noi="e.......e......." * 4 + "h.h.S.h.h.h.S.he" * 2 + "RRRRRRRRRRRRRRRR" + "c...c...c.......",
            dmc="k...t...s..m..l." * 4 + "k...k...k...k..." * 2 + "k...k...k.k.k.k." + "k...k...s.......")
DR_D = dict(noi="r.r.x.r.r.r.x.r." * 6 + "r.r.x.r.RRRRRRRR" + "c...............", dmc="k.......k......." * 6 + "k.......ssssssss" + "k...............")

SI = ['push', 'pulse', 'push', 'pulse', 'push', 'pulse', 'pulse', ['X4 X4 ', 'X4 ', 'r4 ']]
SI2 = ['push', 'pulse', 'push', ['X2 ', 'X4 ', 'X4 '], 'pulse', 'pulse', 'four', ['X4 ', 'X4 ', 'X4 r4 ']]
SB = ['drive', 'drive', 'drive', 'move', 'drive', 'drive', 'drive', ['X4 X4 ', 'X4 ', 'r4 ']]
SB2 = ['drive', 'drive', 'drive', ['X4 X8 X8 ', 'X8 X8 ', 'X8 X8 '], 'drive', 'move', ['X4 ', 'X4 ', 'X4 ', 'X4 '], ['X4 ', 'X4 ', 'X4 r4 ']]
SD, AB, BG, AD = 2, -1, -5, -1          # 移調量: サビ = ニ長調，A メロ・D メロ = ロ長調，B メロ = ト長調

SONG = dict(
    title="AKATSUKI WO NUKETE", bpm=176, dmc_kit='band', key='C', chords=CH, loop_from='A',
    seq="S0 intro A B S inter D S2", roles=dict(lead='p1', sub='p2', bass='tri'),
    sections={
        'S0': sec(CH, 'S0', 8, V1 + S1_MEL, V2 + S1_HAR, (SI, 'cut', (11, 10)), SB, DR_S8, SD),
        'intro': sec(CH, 'intro', 4, K_MEL, K_HAR, (K_R, 'cut', (12, 11)), K_R, DR_K, SD),
        'A': sec(CH, 'A', 8, A_V1, A_V2, (['cut16'] * 6 + ['two', ['X4 r8 X16 X16 X4 ', 'r4 ']], 'cut', (11, 10)),
                 ['synco'] * 6 + ['eight', ['X4 r8 X16 X16 X4 ', 'r4 ']], DR_A, AB),
        'B': sec(CH, 'B', 8, B_V1, B_V2, (['two'] * 4 + ['pulse', 'pulse', 'pulse', ['X4 X4 X4 ', 'r4 ']], 'ep', (11, 10)),
                 ['long'] * 4 + ['drive', 'drive', 'move', ['X4 X4 X4 ', 'r4 ']], DR_B, BG),
        'S': sec(CH, 'S', 16, V1 + S1_MEL + "| " + S2_MEL, V2 + S1_HAR + "| " + S2_HAR, (SI + SI2, 'cut', (11, 10)), SB + SB2, DR_S16, SD),
        'inter': sec(CH, 'inter', 4, K_MEL, K_HAR, (K_R, 'cut', (12, 11)), K_R, DR_K, SD),
        'D': sec(CH, 'D', 8, D_V1, D_V2, (['pad'] * 7 + [['X2 ', 'r2 ']], 'ep', (10, 9)), ['whole'] * 7 + [['X2 ', 'r2 ']], DR_D, AD),
        'S2': sec(CH, 'S2', 16, V1 + S1_MEL + "| " + S2_MEL, V2 + S1_HAR + "| " + S2_HAR, (SI + SI2, 'cut', (11, 10)), SB + SB2, DR_S2, SD),
    })
