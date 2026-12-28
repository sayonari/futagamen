# エンディング「帰投」— 新曲・オリジナル（2026-12-27）
#
# 設計
#   場面   : エンディング．朝の空へ帰る．全曲で最も遅く，静かに始めてサビで開く
#   入り方 : イントロなしで歌から．ループは頭へ戻る
#   調     : A メロ = イ長調／サビ = ハ長調（短 3 度上）．2 回目の A メロでイ長調へ戻り，2 回目のサビでまた上がる
#   テンポ : 92BPM・4/4．2 小節ごとに息継ぎの休符
#   和音   : A メロ = カノン型の下がるベース（CM7 – G/B – Am7 – Em/G – FM7 – C/E），E7/G#・D7/F#，サブドミナントマイナー（Fm6）．
#            サビ = FM7 – G/F – Em7 – A7 – Dm7 – G7 – CM7 – C7，経過の F#dim7，C/G – A7
#   声部   : p1 = 歌，p2 = 1 回目は弦の白玉（ガイドトーン），2 回目は 6 度・3 度下のハモリ．内声 = エレピ
#   ドラム : 1 回目の A メロ = ライドとゴーストだけ／サビ = スネア 3 拍目のハーフ／2 回目 = バックビートと 16 分の飾り
#   高速アルペジオ: 使わない
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _lib import *

A_CH = ['CM7 G/B', 'Am7 Em/G', 'FM7 C/E', 'Dm7 G7sus4', 'CM7 E7/G#', 'Am7 D7/F#', 'FM7 Fm6', 'G7sus4 G7']
S_CH = ['FM7 G/F', 'Em7 A7', 'Dm7 G7', 'CM7 C7', 'FM7 F#dim7', 'C/G A7', 'Dm7 G7sus4', 'C:3 N.C.:1']
CH = dict(A=A_CH, A2=A_CH, S=S_CH, S2=S_CH, out=['FM7 Fm6', 'C'])
V1 = "@vox l8 q7 v15 "
A_MEL = V1 + J(["o4 e4 g8. >c16 ^ <b4.", "o5 c4 <a8. g16 ^4 r4", "o4 a4 >c8. e16 ^4 d c", "o5 d2 c4 r4",
                "o4 e4 g8. b16 ^4 >d4", "o5 c4 e8. d16 ^4 <a4", "o4 a4 >c8. f16 ^4 d4", "o5 d2 <b4 r4"])
A_PAD = "@strpad l8 q8 v12 " + J(["o4 e2 d2", "o4 c2 o3 b2", "o4 e2 e2", "o4 f2 f2", "o4 e2 g+2", "o4 g2 f+2", "o4 e2 d2", "o4 c2 o3 b4 r4"])
A_HAR = "@vox25 l8 q7 v11 " + J(["o4 c4 e8. g16 ^4 g4", "o4 a4 e8. e16 ^4 r4", "o4 e4 a8. >c16 ^4 <g g", "o4 a2 g4 r4",
                                 "o4 c4 e8. g+16 ^4 b4", "o4 a4 >c8. <a16 ^4 f+4", "o4 e4 a8. >d16 ^4 <a-4", "o4 g2 g4 r4"])
S_MEL = V1 + J(["o5 e4. c ^4 d4", "o5 d4. <b ^4 >c+4", "o5 c4 <a8. >d16 ^4 <b4", "o5 e2 ^ c <b- >c",
                "o5 a4. e ^ r e-4", "o5 e4. c ^ r c+4", "o5 d4 f8. d16 ^4 c4", "o5 c2. r4"])
S_PAD = "@strpad l8 q8 v12 " + J(["o4 a2 b2", "o4 g2 g2", "o4 f2 f2", "o4 g2 b-2", "o4 a2 a2", "o4 g2 g2", "o4 a2 g2", "o4 e2. r4"])
S_HAR = "@vox25 l8 q7 v11 " + J(["o5 c4. <a ^4 b4", "o4 b4. g ^4 a4", "o4 a4 f8. b16 ^4 g4", "o4 g2 ^ e g b-",
                                 "o5 d4. c ^4 c4", "o5 c4. <g ^4 a4", "o4 a4 >d8. <a16 ^4 g4", "o4 e2. r4"])
O_MEL = V1 + J(["o4 a4 >c4 d2", "o5 e1"])
O_HAR = "@vox25 l8 q7 v11 " + J(["o4 e4 a4 a-2", "o5 c1"])

DR_A = dict(noi="r...i...r...i.g." * 7 + "r...i...r.g.RRRR", dmc="................" * 7 + "k...........s...")
DR_S = dict(noi="c.h.h.h.h.h.h.hi" + "h.h.h.h.h.h.h.hi" * 6 + "c...c...c.......", dmc=("k.....k.s......." + "k..k....s.....k.") * 3 + "k.....k.s......." + "k...k...s.......")
DR_A2 = dict(noi="h.i.h.g.h.i.h.gi" * 7 + "h.i.h.g.RRRRRRRR", dmc=("k.......s.....k." + "k..k....s.......") * 3 + "k.......s.....k." + "k.......s.s.tml.")
DR_S2 = dict(noi="c.hih.hih.hih.hi" + "h.hih.hih.hih.hi" * 6 + "c...c...c.......", dmc=("k...s...k.k.s..." + "k...s..kk...s.s.") * 3 + "k...s...k.k.s..." + "k...k...s.tml...")
DR_O = dict(noi="c...........i..." + "c...............", dmc="k..............." + "k...............")
AM, CM = -3, 0

SONG = dict(
    title="KITOU", bpm=92, dmc_kit='band', key='C', chords=CH,
    seq="A S A2 S2 out", roles=dict(lead='p1', sub='p2', bass='tri'),
    sections={
        'A': sec(CH, 'A', 8, A_MEL, A_PAD, ('two', 'ep', (10, 9)), ['ballad'] * 7 + ['long'], DR_A, AM),
        'S': sec(CH, 'S', 8, S_MEL, S_PAD, (['kui', 'two'] * 3 + ['two', ['X2. ', 'r4 ']], 'ep', (11, 10)), ['ballad', 'synco'] * 3 + ['eight', ['X2. ', 'r4 ']], DR_S, CM),
        'A2': sec(CH, 'A2', 8, A_MEL, A_HAR, ('pulse', 'ep', (10, 9)), ['synco', 'eight'] * 3 + ['synco', 'long'], DR_A2, AM),
        'S2': sec(CH, 'S2', 8, S_MEL, S_HAR, (['cut', 'pulse'] * 3 + ['pulse', ['X2. ', 'r4 ']], 'ep', (11, 10)), ['drive', 'move'] * 3 + ['drive', ['X2. ', 'r4 ']], DR_S2, CM),
        'out': sec(CH, 'out', 2, O_MEL, O_HAR, ('pad', 'ep', (10, 9)), 'whole', DR_O, CM),
    })
