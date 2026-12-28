# 2 面「結晶のこだま」— 新曲・オリジナル（2026-12-27）
#
# 設計
#   場面   : 2 面「結晶洞」．暗い洞窟に光る結晶．神秘的でゆっくり，サビで視界が開ける
#   入り方 : グロッケンのリフだけの前奏 4 小節（歌なし）→ A メロ．ループは A メロへ戻る
#   調     : A メロ = 嬰ヘ短調／B メロ = 同じ／サビ = イ短調（短 3 度上）．MML はイ短調で書く
#   テンポ : 124BPM・4/4・ストレート．1 面（176）より遅く，ドラムはハーフタイム
#   和音   : 半音で下がるベース（Am7 – Am7/G – F#m7-5 – FM7），裏コード（Bb7 → Am），経過の dim，E7sus4 → E7，
#            サビは FM7 始まりで A7/C#・Gm7 – C7 を挟む
#   声部   : p1 = 歌，p2 = A メロはグロッケンの合いの手，B メロは 3 度下，サビ 1 回目は弦の白玉・2 回目はハモリ．内声 = エレピ
#   ドラム : 前奏 = リムだけ／A メロ = ライドとリムのハーフ／B メロ = タム回し → ストップ／サビ = 裏のオープンハット／2 回目 = 16 分ハット
#   高速アルペジオ: 使わない（グロッケンの頭の装飾だけ）
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _lib import *

S_CH = ['FM7 G7', 'Em7 Am7', 'Dm7 G7', 'CM7 A7/C#', 'Dm7 E7', 'Am7:2 Gm7:1 C7:1', 'FM7 Bb7', 'E7sus4:2 E7:1 N.C.:1']
CH = dict(
    intro=['Am7', 'FM7', 'Dm7', 'E7sus4 E7'],
    A=['Am7 Am7/G', 'F#m7-5 FM7', 'Dm7 G7', 'CM7 E7/G#', 'Am7 Am7/G', 'F#m7-5 FM7', 'Dm7 Bb7', 'E7sus4 E7'],
    B=['FM7 G/F', 'Em7 Am7', 'Dm7 D#dim7', 'E7:2 N.C.:2'],
    S=S_CH, S2=S_CH,
)
V1 = "@vox l8 q7 v15 "
G1 = "@glock l8 q8 v11 "
IN_G = G1 + J(["o5 e r16 a16 ^ e r >c <a4", "o5 e r16 a16 ^ e r >c <a4", "o5 d r16 a16 ^ d r >c <a4", "o5 e r16 a16 ^ e r g+4 r"])
A_MEL = V1 + J(["o4 e4 a8. >c16 ^4 <b a", "o5 c4 <a8. e16 ^2", "o4 f4 a8. >d16 ^4 <b g", "o4 b8. b16 ^ g g+2",
                "o4 e4 a8. >c16 ^4 e d", "o5 c4 <a8. >e16 ^2", "o5 f e d8. <a-16 ^4 >d4", "o5 e2 <g+4 r4"])
A_G = G1 + J(["o5 r2 r e <b a", "r1", "o5 r2 r f d <b", "r1", "o5 r2 r e <b a", "r1", "r1", "o4 b2 b4 r4"])
B_MEL = V1 + J(["o4 a8. a16 ^ a >c4 <b4", "o4 g8. g16 ^ g b4 >c4", "o4 f8. a16 ^ >d c4 <a4", "o4 g+4 b4 r2"])
B_HAR = "@vox25 l8 q7 v11 " + J(["o4 e8. e16 ^ e a4 g4", "o4 e8. e16 ^ e g4 a4", "o4 d8. f16 ^ a a4 f+4", "o4 e4 g+4 r2"])
S_MEL = V1 + J(["o5 c4 e8. d16 ^4 <b4", "o4 b4 >d8. c16 ^4 <a4", "o4 a >d f8. e16 ^ d <b >d", "o5 e2 ^ c+ e g",
                "o5 f4 d8. e16 ^4 <g+4", "o4 a2 b-8. >c16 ^ e", "o5 e4 c8. d16 ^4 <a-4", "o4 a4 b4 g+4 r4"])
S_PAD = "@strpad l8 q8 v12 " + J(["o4 e2 f2", "o4 d2 c2", "o4 c2 o3 b2", "o4 b2 a2", "o4 c2 o3 b2", "o4 g2 g4 b-4", "o4 e2 d2", "o4 d2 d4 r4"])
S_HAR = "@vox25 l8 q7 v11 " + J(["o4 a4 >c8. <b16 ^4 g4", "o4 g4 b8. a16 ^4 e4", "o4 f a >d8. c16 ^ <b g b", "o5 c2 ^ <a >c+ e",
                                 "o5 d4 <a8. b16 ^4 e4", "o4 e2 g8. g16 ^ >c", "o5 c4 <a8. b-16 ^4 f4", "o4 e4 e4 e4 r4"])

Z = "................"
DR_IN = dict(noi="x...x...x...x.x." * 3 + "x...x...RRRRRRRR", dmc="k.......k......." * 3 + "k.......s.s.tml.")
DR_A = dict(noi="r.i.r.g.r.i.r.g." * 7 + "r.i.r.g.r.RRRRRR", dmc=("k.......s.....k." + "k..k....s.......") * 3 + "k.......s.....k." + "k.......s.s.t.m.")
DR_B = dict(noi="e...e...e...e..." * 3 + "c...c...........", dmc="k.k...t.s..m.l.." * 3 + "k...s...........")
DR_S = dict(noi="c.h.o.h.h.hgo.h." + "h.h.o.h.h.hgo.h." * 6 + "c...c...c.......", dmc=("k...s...k.k.s..." + "k..ks....kk.s.s.") * 3 + "k...s...k.k.s..." + "k...k...s.......")
DR_S2 = dict(noi="c.hiHihihihiHihi" + "hihiHihihihiHihi" * 5 + "hihiHihiRRRRRRRR" + "c...c...c.......", dmc=("k...s..k.k..s..." + "k.k.s...kk..s.tm") * 3 + "k...s..k.k..s..." + "k...k...s.tml...")
FS, AM = -3, 0

SONG = dict(
    title="KESSHOU NO KODAMA", bpm=124, dmc_kit='band', key='C', chords=CH, loop_from='A',
    seq="intro A B S A B S2", roles=dict(lead='p1', sub='p2', bass='tri'),
    sections={
        'intro': sec(CH, 'intro', 4, None, IN_G, ('pad', 'ep', (10, 9)), 'long', DR_IN, FS),
        'A': sec(CH, 'A', 8, A_MEL, A_G, (['two'] * 7 + ['kui'], 'ep', (11, 10)), ['ballad', 'synco', 'ballad', 'synco', 'ballad', 'synco', 'eight', 'long'], DR_A, FS),
        'B': sec(CH, 'B', 4, B_MEL, B_HAR, (['pulse', 'pulse', 'pulse', ['X4 X4 ', 'r2 ']], 'ep', (11, 10)), ['eight', 'eight', 'move', ['X4 X4 ', 'r2 ']], DR_B, FS),
        'S': sec(CH, 'S', 8, S_MEL, S_PAD, (['kui', 'two', 'kui', 'two', 'kui', ['X2 ', 'X4 ', 'X4 '], 'two', ['X4 X4 ', 'X4 ', 'r4 ']], 'ep', (11, 10)),
                 ['synco', 'eight', 'synco', 'eight', 'synco', ['X2 ', 'X4 ', 'X4 '], 'eight', ['X4 X4 ', 'X4 ', 'r4 ']], DR_S, AM),
        'S2': sec(CH, 'S2', 8, S_MEL, S_HAR, (['cut', 'cut', 'cut', 'cut', 'cut', ['X2 ', 'X4 ', 'X4 '], 'cut', ['X4 X4 ', 'X4 ', 'r4 ']], 'cut', (11, 10)),
                  ['drive', 'drive', 'drive', 'move', 'drive', ['X4 X8 X8 ', 'X8 X8 ', 'X8 X8 '], 'drive', ['X4 X4 ', 'X4 ', 'r4 ']], DR_S2, AM),
    })
