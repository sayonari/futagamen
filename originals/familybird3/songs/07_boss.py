# モヤのかげ（MOYA NO KAGE）— ボス戦（ステージ3・5）．新曲・オリジナル 2026-12-27
#
# 設計
#   場面   : 音を食べる雲のボス．緊迫，追い立てられる感じ
#   入り方 : ベースとタムのリフ 2 小節 → すぐ主題（ループは主題から）
#   調     : 主題 A・展開 C・キメ K = ト短調／B = 変ロ短調（短3度上）／B の終わりの属七から ♭VI–♭VII–i の上がるキメでト短調へ戻る（偽終止）
#   テンポ : 1拍 24 フレーム（150BPM）．8分を 2:1 に跳ねさせる（12/8 の感じ．1拍 = 8 フレーム×3）．全曲で唯一の三連のノリ
#   和音   : 主音の保続の上の ♭II（フリギアの色），減七，iiø–V，展開部は ii–V を5度ずつ下げる．キメはベースが音階で上がる（♭VI–♭VII–i–♭VII/II–♭III–iv7–V7）
#   声部   : パルス1 = 鋭いリード（頭だけ 12.5%），パルス2 = 3度・4度下のハモリ，MMC5 2声 = 内声の刻み，三角波 = 跳ねる8分のベース
#   ドラム : 3連のハット，キックのギャロップ（タッタ・タッタ），2・4拍スネア／B はタムを混ぜる／キメは全員でそろえる
#   聴きどころ: 主題4小節目と展開部の「タタタ・ター」の3連の同音連打（同じ動機を別の高さで）
#   高速アルペジオ: 使わない
from common import *

CH = dict(
    intro=['Am Bb/A', 'Am:2 Bb/A:1 E7:1'],
    A=['Am Bb/A', 'Am G#dim7', 'Am Bb/A', 'Dm7 E7', 'F G', 'Em7 Am7', 'Dm7 Bm7-5', 'E7sus4:2 E7:1 Eb7:1'],          # 最後の Eb7（実音 D♭7）は B の頭（実音 G♭M7）への属七
    B=['FM7 G', 'Am7 Em7', 'FM7 G', 'Am G#aug', 'FM7 G', 'E7/G# Am7', 'Dm7 E7', 'Db7:3 N.C.:1'],          # 最後の Db7 は実音 D7 = ト短調の V7．次のキメの頭（♭VI）へ偽終止
    K=['F G', 'Am G/B', 'C Dm7', 'E7:3 N.C.:1'],
    C=['Dm7 G7', 'CM7 FM7', 'Bm7-5 E7', 'Am7 A7', 'Dm7 G7', 'CM7 FM7', 'Bm7-5 Bb7', 'E7sus4 E7'],
    K2=['F G', 'Am G/B', 'C Dm7', 'E7:3 N.C.:1'],
)
L = "@thin o4 l8 q7 v15 "
H = "@lead25 o4 l8 q7 v11 "
A_MEL = (L + ">e4. c8 d4 f8 d8< | >e4 c8< a8 b4 g+8 r8 | >e4. a8 f4 d8 f8< | >d16 d16 d8 f8 d8 e16 e16 e8< g+8 b8 |"
         ">c4< a8 >c8 d4< b8 >d8< | >e4< b8 >e8 e4 c8< r8 | >f4 d8 f8 a4 f8 d8< | >e4. d8 ^8< b8 g4 ")
A_HAR = (H + "r1 | r1 | r1 | a16 a16 a8 >d8< a8 b16 b16 b8 e8 g+8 |"
         "a4 f8 a8 b4 g8 b8 | b4 g8 b8 >c4< a8 e8 | >d4< a8 >d8 f4 d8< b8 | b4. b8 ^8 g+8 e-4 ")
B_MEL = (L + "a2 b4 >d4< | >c2< b4 g4 | a4 >c8 e8 d4< b4 | >c2. e4< |"
         ">e4 e8 c8 d4< b8 >d8< | >e4 d8< b8 >c4< a4 | a8 >d8 f8 d8< b8 >e8 g+8 e8< | >f2.< r4 ")
B_HAR = (H + "e2 g4 b4 | a2 g4 e4 | e4 a8 >c8< b4 g4 | a2 g+4 >c4< |"
         ">c4 c8< a8 b4 g8 b8 | b4 b8 g+8 a4 e4 | f8 a8 >d8< a8 g+8 b8 >e8< b8 | >d-2.< r4 ")
K_MEL = "@brass o4 l8 q7 v14 a4 a8 >c8< b4 b8 >d8< | >c4 c8 e8 d4 d8 g8< | >e4 e8 g8 f4 f8 a8< | >g+2.< r4 "
K_HAR = "@brass o4 l8 q7 v11 f4 f8 a8 g4 g8 b8 | a4 a8 >c8< b4 b8 >d8< | >c4 c8 e8 d4 d8 f8< | >e2.< r4 "
K_R = [['X4 X8 X8 ', 'X4 X8 X8 ']] * 3 + [['X2. ', 'r4 ']]
C_MEL = (L + ">f16 f16 f8 d8< a8 b16 b16 b8 >d8 f8< | >e4. c8< a4 r4 | >d16 d16 d8< b8 f8 g+16 g+16 g+8 b8 >d8< | >c4.< a8 >c+4 e4< |"
         ">f4 e8 d8 ^8< b8 >d8 f8< | >e4 d8 c8 ^8< a8 >c8< r8 | >d4 d8< b8 >d4 f8 a-8< | >a2 g+4< r4 ")
C_HAR = (H + ">d16 d16 d8< a8 f8 g16 g16 g8 b8 >d8< | g4. g8 e4 a4 | b16 b16 b8 f8 d8 e16 e16 e8 g+8 b8 | a4. e8 a4 >c+4< |"
         ">d4 c8< a8 ^8 g8 b8 >d8< | g4 g8 a8 ^8 e8 a8 >c8< | b4 a8 f8 ^8 b-8 >d8 f8< | >e2 e4< r4 ")

# ---------------------------------------------------------------- ドラム（16 ステップ/小節．1拍の 0・1・2 番目が3連の位置）
N_A = "Hii.Hii.Hii.Hii."
D_A1, D_A2 = "k.k.s.k.k.k.s.k.", "k.k.s.kkk.k.s..."
DR_INTRO = dict(noi="c.......c......." + "c.......RRR.RRR.", dmc="k.k.t.k.k.k.m.k." + "k.k.t.k.sss.lll.")
DR_A = dict(noi="c.i.Hii.Hii.Hii." + N_A * 2 + "Hii.Hii.c...Hii." + N_A * 3 + "Hii.Hii.RRR.RRR.", dmc=(D_A1 + D_A2) + D_A1 + "kkk.s.k.kkk.s.k." + (D_A1 + D_A2) + D_A1 + "k.k.s.k.ttt.lll.")
DR_B = dict(noi="c...r.r.r...r.r." + "r...r.r.r...r.r." * 6 + "c...c...c.......", dmc="k.k...t.s.k...m." * 3 + "k.k...t.s.s.l.l." + "k.k.s.k.k.k.s.k." * 2 + "k.k.s.k.sss.sss." + "k..k..k.s.......")
DR_K = dict(noi="c...h.h.c...h.h." * 3 + "c...............", dmc="k...s.k.k...s.k." * 3 + "k.......ttt.lll.")
DR_K2 = dict(noi="c...h.h.c...h.h." * 3 + "c.......RRR.RRR.", dmc="k...s.k.k...s.k." * 3 + "k.......sss.lll.")
DR_C = dict(noi=N_A * 7 + "Hii.Hii.c.......", dmc=("kkk.s.k.kkk.s.k." + D_A2) * 3 + D_A1 + "k.k.s.k.s.......")
G_, BB = -2, 1          # 移調量: 主題・展開・キメ = ト短調，B = 変ロ短調
STOP = ['X2. ', 'r4 ']

SONG = dict(
    title="MOYA NO KAGE", name='boss', fpb=24, swing=0.667, swing_unit=8, dmc_kit='band', victim='m2',
    seq="intro A B K C K2", loop_from='A', roles=dict(lead='p1', sub='p2', bass='tri'), key='Gm', chords=CH,
    design=dict(scene='ボス戦（ステージ3・5）', mood='緊迫・追い立てられる', key='ト短調／B だけ変ロ短調', feel='三連の跳ね（12/8 の感じ）',
                entry='ベースとタムのリフ 2 小節', mod='短3度上 → 属七からの偽終止（♭VI–♭VII–i）で戻る', drums='3連のハットとキックのギャロップ／タム／全員のキメ',
                lead='鋭いリード（頭だけ 12.5%）＋ハモリ', diff='唯一の三連のノリ．全体が短調．歌ではなく器楽の主題',
                idioms='保続音の上の ♭II，減七，半音で下がる属七，ii–V の連鎖，偽終止，音階で上がるベースのキメ，3連の同音連打の動機'),
    sections={
        'intro': sec(CH, 'intro', 2, None, None, (['hit', ['X4 r4 ', 'X4 ', 'X4 ']], 'cut', (11, 10)), ['drive', ['X8 X8 X8 X8 ', 'X8 X8 ', 'X8 X8 ']], DR_INTRO, G_),
        'A': sec(CH, 'A', 8, A_MEL, A_HAR, ('off', 'cut', (11, 10)), ['drive', 'eight'] * 4, DR_A, G_),
        'B': sec(CH, 'B', 8, B_MEL, B_HAR, (['two'] * 4 + ['pulse'] * 3 + [STOP], 'ep', (10, 9)), ['long'] * 4 + ['drive'] * 3 + [STOP], DR_B, BB),
        'K': sec(CH, 'K', 4, K_MEL, K_HAR, (K_R, 'cut', (12, 11)), K_R, DR_K, G_),
        'C': sec(CH, 'C', 8, C_MEL, C_HAR, ('pulse', 'cut', (11, 10)), 'drive', DR_C, G_),
        'K2': sec(CH, 'K2', 4, K_MEL, K_HAR, (K_R, 'cut', (12, 11)), K_R, DR_K2, G_),
    })
