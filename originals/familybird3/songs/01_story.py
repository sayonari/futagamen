# ねむる星のワルツ（NEMURU HOSHI NO WALTZ）— 幕間（おはなしの画面）．新曲・オリジナル 2026-12-27
#
# 設計
#   場面   : 幕間のおはなし（導入・中盤）．静かに読ませる．オルゴールのワルツ
#   入り方 : 旋律と伴奏が同時に入る（イントロなし）
#   調     : A = 変イ長調／B = ロ長調（短3度上．A の終わりの iv7–♭VII7 が新しい調の ii7–V7）／C = 変イ長調（B の終わりの iii7–VI7 が C の頭の IVM7 への ii–V）
#   テンポ : 3拍子．1拍 28 フレーム（129BPM）．1小節 1.4 秒なので和音は1小節に1つ（節目だけ2つ）
#   和音   : IM7 から下がるベース，サブドミナントマイナー，セカンダリードミナント，分数コード，#ivø
#   声部   : パルス1 = オルゴール（グロッケン風），パルス2 = B から入るストリングス風の白玉，MMC5 2声 = 2・3拍目の内声（ズン・チャッ・チャの「チャ」），三角波 = 1拍目のベース
#   ドラム : ノイズの弱いハットとリムだけ．DPCM は使わない
#   聴きどころ: 4小節ごとに長い音で息をつく，音の少なさ
#   高速アルペジオ: 使わない
from common import *

CH = dict(
    A=['CM7', 'G/B', 'Am7', 'C7/G', 'FM7', 'Fm6', 'Em7', 'A7', 'Dm7', 'Dm7/G', 'Em7', 'Am7', 'Dm7', 'G7sus4', 'Cadd9', 'Fm7:2 Bb7:1'],
    B=['CM7', 'G/B', 'Em7', 'Am7', 'Dm7', 'G7', 'Em7', 'A7'],          # 主和音から始める（A の終わりの属七がそのまま解決する）．最後の iii7–VI7 は実音 E♭m7–A♭7 = C の頭（D♭M7）への ii–V
    C=['FM7', 'Em7', 'Dm7', 'C/E', 'FM7', 'F#m7-5', 'G7sus4', 'G7'],
)
G = "@glock o4 l4 q8 v15 "
A_MEL = (G + ">e2 d8 e8< | >d2< b4 | >c2< b8 a8 | >e2< r4 | >e4 g4 a4< | >a-2 f4< | >g2 e8 d8< | >c+2 e4< |"
         ">d4 f4 a4< | >g2 f8 e8< | >d2< b4 | >c2< r4 | a4 >d4 f4< | >d2 f4< | >c2< r4 | >e-2 d4< ")
B_MEL = G + "e2 a4 | >d2< b4 | g4 b4 >e4< | >c2< r4 | f4 a4 >d4< | b2 >d8 f8< | >e2 d4< | >c+4< a4 g4 "
B_PAD = "@strpad o4 l4 q8 v10 c2. | <b2.> | <b2.> | <a2.> | <a2.> | <g2.> | <g2.> | <g2.> "
C_MEL = G + ">a2 g8 e8< | >g2 d4< | >f2 e8 c8< | >e2 g4< | >a2 g4< | >a2 e4< | >g2 f4< | >d2< r4 "
C_PAD = "@strpad o4 l4 q8 v10 c2. | <b2.> | <a2.> | <g2.> | c2. | c2. | c2. | <b2.> "
W1, W2 = ['r4 X4 X4 '], ['r4 X4 ', 'X4 ']          # 内声: 2・3拍目だけ
B1, B2 = ['X2 r4 '], ['X2 ', 'X4 ']                # ベース: 1拍目
L1 = ['X2. ']


def pat(ch, one, two):
    return [two if len(b.split()) > 1 else one for b in ch]


SONG = dict(
    title="NEMURU HOSHI NO WALTZ", name='story', fpb=28, beats=3,
    seq="A B C", roles=dict(lead='p1', sub='p2', bass='tri'), key='Ab', chords=CH,
    design=dict(scene='幕間（おはなし）', mood='静か・夜', key='変イ長調 → ロ長調 → 変イ長調', feel='3拍子のワルツ',
                entry='旋律と伴奏が同時', mod='短3度上へ（iv7–♭VII7 をピボット）→ iii7–VI7 を ii–V と読み替えて戻る', drums='ノイズの弱いハットとリムだけ（DPCM なし）',
                lead='オルゴール（グロッケン風のパルス）', diff='唯一の3拍子．和音は1小節に1つ．打楽器ほぼなし',
                idioms='下がるベース，iv6，セカンダリードミナント，ピボット転調，#ivø，V7sus4'),
    sections={
        'A': sec(CH, 'A', 16, A_MEL, None, (pat(CH['A'], W1, W2), 'ep', (9, 8)), pat(CH['A'], B1, B2), dict(noi="....i...i..." * 15 + "....i...x..."), -4, beats=3),
        'B': sec(CH, 'B', 8, B_MEL, B_PAD, (pat(CH['B'], W1, W2), 'ep', (9, 8)), pat(CH['B'], L1, B2), dict(noi="y...i...i..." * 7 + "y...x...x..."), -1, beats=3),
        'C': sec(CH, 'C', 8, C_MEL, C_PAD, (pat(CH['C'], W1, W2), 'ep', (9, 8)), pat(CH['C'], L1, B2), dict(noi="a...i...i..." * 6 + "a...i...x..." + "x...x...x.i."), -4, beats=3),
    })
