# 3 面「溶鉱都市」— 新曲・オリジナル（2026-12-27）
#
# 設計
#   場面   : 3 面「溶鉱都市」．工場と溶岩．重く攻撃的に押す
#   入り方 : 全員同じリズムのキメ 4 小節（3-3-2．旋律は 2026-12-28 に書き直した：前の形はラテン・ロックの定番の音型に近いという指摘があったため）→ A メロ．ループは A メロへ戻る
#   調     : A メロ = ニ短調／B メロ = ヘ短調（短 3 度上）／サビ = ニ短調／ストップ（2/4 の 1 小節）をはさんで最後のサビだけ変ホ短調（半音上）
#   テンポ : 168BPM・4/4．A メロは 16 分の同音連打で言葉数を多く，サビは長い音と食い
#   和音   : A メロは 1 小節 1 和音で低く構え（Am – Am/G – FM7 – E7，F#m7-5，裏の F7 → E7），B メロから 1 小節 2 和音（ii–V の連鎖，Bm7-5 – Bb7 – E7），
#            サビ = F – G – Am 型に E7/G#・C/E を挟む
#   声部   : p1 = 歌（25% の硬めの声），p2 = A メロは合いの手 → 後半で下のハモリ，B メロは弦 → ハモリ，サビは 3 度下．内声 = カッティング
#   ドラム : キメ = 3-3-2／A メロ = キックを詰めた 8 ビート／B メロ = ハーフタイムとタム／サビ = 16 分へ食うキック／最後のサビ = 2 ビート
#   高速アルペジオ: 使わない
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _lib import *

S_CH = ['F G', 'Am Am/G', 'F G', 'C E7/G#', 'F G', 'Am C/E', 'Dm7 E7', 'Am:3 N.C.:1']
CH = dict(
    intro=['Am:2 G:1 F:1', 'E7', 'Am:2 G:1 F:1', 'E7:2 N.C.:2'],
    A=['Am', 'Am/G', 'FM7', 'E7', 'Am', 'C/G', 'F#m7-5', 'F7:2 E7:2'],
    B=['Dm7 G7', 'CM7 FM7', 'Bm7-5 E7', 'Am7 A7', 'Dm7 G7', 'CM7 FM7', 'Bm7-5:2 Bb7:2', 'E7sus4:2 E7:1 N.C.:1'],
    S=S_CH, stop=['N.C.'], S2=S_CH,
)
V1 = "@vox25 l8 q7 v15 "
V2 = "@vox l8 q7 v11 "
K_MEL = "@brass l8 q7 v14 " + J(["o4 e8. a8. g b4 a4", "o4 g+8. e8. b ^2", "o4 e8. a8. >c <b4 >c4", "o5 d8. <b8. g+ r2"])
K_LOW = "@brass l8 q7 v11 " + J(["o3 e8. a8. g b4 a4", "o3 g+8. e8. b ^2", "o3 e8. a8. >c <b4 >c4", "o4 d8. <b8. g+ r2"])
K_R = [['X8. X8. X8 ', 'X4 ', 'X4 '], ['X8. X8. X8 ^2 '], ['X8. X8. X8 ', 'X4 ', 'X4 '], ['X8. X8. X8 ', 'r2 ']]
A_MEL = V1 + J(["o4 a16 a16 r a >c8. <b16 ^ a e", "o4 a16 a16 r a >d8. c16 ^ <b g", "o4 a16 a16 r a >e8. d16 ^ c <a", "o4 g+4 b8. >d16 ^4 r4",
                "o5 c16 c16 r c e8. d16 ^ c <a", "o5 c16 c16 r c g8. e16 ^ d c", "o5 e4 c8. <a16 ^2", "o5 e-4 c8. <b16 ^4 g+4"])
A_SUB = V2 + J(["r1", "r1", "r1", "o4 e4 g+8. b16 ^4 r4", "o4 a16 a16 r a >c8. <b16 ^ a e", "o4 g16 g16 r g >e8. c16 ^ <b g", "o5 c4 <a8. e16 ^2", "o5 c4 <a8. g+16 ^4 e4"])
B_MEL = V1 + J(["o4 f4 a8. >d16 ^4 <b4", "o4 g4 b8. >e16 ^4 c4", "o4 a4 >d8. f16 ^ e4.", "o5 e2 c+4 e4",
                "o5 f4 d8. f16 ^4 g4", "o5 g4 e8. g16 ^4 a4", "o5 a4 f8. a-16 ^4 f4", "o5 e2 g+4 r4"])
B_SUB = "@strpad l8 q8 v12 " + J(["o4 c2 o3 b2", "o4 b2 a2", "o4 d2 d2", "o4 g2 g2"]) + "| " + V2 + J(["o5 d4 <a8. >d16 ^4 d4", "o5 e4 c8. e16 ^4 e4", "o5 f4 d8. f16 ^4 d4", "o4 b2 b4 r4"])
S_MEL = V1 + J(["o5 c8. c16 ^ <a >d8. d16 ^ <b", "o5 e4. c ^2", "o5 c8. c16 ^ f d8. d16 ^ g", "o5 e2 ^ d e g+",
                "o5 a8. a16 ^ f g8. g16 ^ d", "o5 e4. c ^4 g4", "o5 f e d8. e16 ^4 <b4", "o4 a2. r4"])
S_HAR = V2 + J(["o4 a8. a16 ^ f b8. b16 ^ g", "o5 c4. <a ^2", "o4 a8. a16 ^ >c <b8. b16 ^ >d", "o5 c2 ^ <b b b",
                "o5 f8. f16 ^ c d8. d16 ^ <b", "o5 c4. <a ^4 >e4", "o5 d c <a8. b16 ^4 g+4", "o4 e2. r4"])

DR_K = dict(noi="c..c..c.c...c..." + "c..c..c.h.h.h.h." + "c..c..c.c...c..." + "c..c..c.........", dmc="k..k..k.s...s..." + "k..k..k.s..ss.tm" + "k..k..k.s...s..." + "k..k..s.ttmmllll")
DR_A = dict(noi="H.h.H.h.H.h.H.h." * 7 + "H.h.H.h.RRRRRRRR", dmc=("k..k.s..k..k.s.." + "k..k.s..kk.k.s.s") * 3 + "k..k.s..k..k.s.." + "k..k.s..s.s.tml.")
DR_B = dict(noi="o.......o......." * 4 + "h.h.S.h.h.h.S.he" * 2 + "RRRRRRRRRRRRRRRR" + "c...c...c.......", dmc=("k.....k.s......." + "k...t...s.m.l...") * 2 + "k...k...k...k..." * 2 + "k...k...k.k.k.k." + "k...k...s.......")
DR_S = dict(noi="c.o...o...o...o." + "..o...o...o...o." * 5 + "h.h.h.h.RRRRRRRR" + "c...c...c.......", dmc=("k...s..kk...s.k." + "k..ks...k.k.s.tl") * 3 + "k...s..kk...s.k." + "k...k...k.s.....")
DR_STOP = dict(noi="........", dmc="sstmtmll")
DR_S2 = dict(noi="c.h.h.h.h.h.h.h." + "h.h.h.h.h.h.h.h." * 5 + "h.h.h.h.RRRRRRRR" + "c...c...c.......", dmc="k.s.kks.k.s.k.sk" * 6 + "k.s.k.s.s.s.tmll" + "k...k...k.s.....")
SI = ['push', 'pulse', 'push', 'pulse', 'push', 'pulse', 'pulse', ['X4 X4 X4 ', 'r4 ']]
SB = ['drive', 'drive', 'drive', 'move', 'drive', 'drive', 'move', ['X4 X4 X4 ', 'r4 ']]
DM, FM, EBM = 5, -4, 6

SONG = dict(
    title="YOUKOU TOSHI", bpm=168, dmc_kit='band', key='C', chords=CH, loop_from='A',
    seq="intro A B S A B stop S2", roles=dict(lead='p1', sub='p2', bass='tri'),
    sections={
        'intro': sec(CH, 'intro', 4, K_MEL, K_LOW, (K_R, 'cut', (12, 11)), K_R, DR_K, DM),
        'A': sec(CH, 'A', 8, A_MEL, A_SUB, (['cut16'] * 7 + [['X8 X8 r8 X8 ', 'X8 X8 r8 X8 ']], 'cut', (11, 10)), ['synco'] * 7 + [['X4 X8 X8 ', 'X4 X8 X8 ']], DR_A, DM),
        'B': sec(CH, 'B', 8, B_MEL, B_SUB, (['two'] * 4 + ['pulse', 'pulse', 'pulse', ['X4 X4 ', 'X4 ', 'r4 ']], 'ep', (11, 10)),
                 ['long'] * 4 + ['drive', 'drive', 'drive', ['X4 X4 ', 'X4 ', 'r4 ']], DR_B, FM),
        'S': sec(CH, 'S', 8, S_MEL, S_HAR, (SI, 'cut', (11, 10)), SB, DR_S, DM),
        'stop': sec(CH, 'stop', 1, None, None, ('rest', 'cut', (11, 10)), 'rest', DR_STOP, DM, beats=2),
        'S2': sec(CH, 'S2', 8, S_MEL, S_HAR, (SI, 'cut', (11, 10)), SB, DR_S2, EBM),
    })
