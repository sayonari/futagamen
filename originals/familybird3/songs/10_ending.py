# ほしをみつけた（HOSHI WO MITSUKETA）— エンディング．新曲・オリジナル 2026-12-27
#
# 設計
#   場面   : エンディングとスタッフ表示．ほっとする，やりとげた感じ．タイトルの曲を思い出させる
#   入り方 : オルゴール（幕間の曲の音色）がタイトルのサビの頭を静かに弾く 4 小節 → Aメロ（ループは Aメロから）
#   調     : Aメロ・Bメロ = ト長調／サビ = 変ロ長調（タイトルのサビと同じ調．Bメロ末の ♭VII7 を新しい調の V7 に）
#   テンポ : 1拍 36 フレーム（100BPM）．タイトル（180BPM）のサビの旋律を，ほぼ半分の速さで歌い直す
#   和音   : **タイトルのサビの旋律を別の和声で再現する**．タイトルは IVM7–V/IV–iii7–VI7–ii7–iv6… と IV から始まるが，
#            こちらは I から始めてベースを下げる（Iadd9–V/VII–vi7–VI7/#I–ii7–♭VII7–vi7–♭VI7–V7sus4–V7）．♭VII7（裏口の属七）と ♭VI7（裏コード）で陰る
#   声部   : パルス1 = 歌，パルス2 = ストリングス風の白玉 → 2回目のサビは3度下のハモリ，MMC5 2声 = エレピ風の内声，三角波 = ベース
#   ドラム : Aメロ = ハットとリム／Bメロ = ライド／1回目のサビ = ドラムなし（落として歌う）→ 2回目 = 8ビートとタムのフィル
#   聴きどころ: 1回目のサビ（静かな伴奏の上で，タイトルの旋律が別の和音に乗る）
#   高速アルペジオ: 使わない
from common import *

S_CH = ['Cadd9 G/B', 'Am7 A7/C#', 'Dm7 Bb7', 'Am7 Ab7', 'G7sus4 G7', 'E7/G# Am7', 'FM7 G/F Am7 D7', 'G7sus4 G7']
CH = dict(
    intro=['Cadd9 G/B', 'Am7 A7/C#', 'Dm7 Bb7', 'G7sus4 E7'],
    A=['CM7 Em7', 'FM7 G', 'CM7 Em7', 'Am7 D7', 'Dm7 G7', 'Em7 Am7', 'Dm7 Dm7/G', 'Cadd9 C7'],
    B=['FM7 Fm6', 'Em7 A7', 'Dm7 F/G', 'Bb7:3 N.C.:1'],
    S=S_CH, S2=S_CH,
    out=['FM7 G/F', 'Em7 Am7', 'Dm7 G7sus4', 'Cadd9 E7'],
)
V = "@vox o4 l8 q7 v15 "
# タイトルのサビの旋律（songs/00_title.py の HOOK・S_MEL と同じ音．4小節目の最後の助走だけ，こちらの和音に合わせて省いた）
HOOK = "e4 g8. >d16 ^8< b8 g8 a8 |"
HOOK2 = "f4 a8. >d16 ^8< b8 g8 a8 |"
S_MEL = (HOOK + "g4 b8. >e16 ^8 c+8< a4 | >f4. e8 d4< a-8 >c8< | >e4. c8 e-4< r4 |"
         + HOOK2 + "g+4 b8. >e16 ^8 d8 c4< | a8 a16 b16 ^8 b16 >c16 ^8 c8 e4< |")
S_HAR = ("@cho o4 l8 q7 v11 c4 e8. b16 ^8 g8 e8 f8 | e4 g8. a16 ^8 a8 e4 | a4. g8 f4 r4 | >c4.< g8 a-4 r4 |"
         "d4 f8. g16 ^8 g8 d8 f8 | e4 g+8. >c16 ^8< b8 a4 | c8 c16 d16 ^8 d16 e16 ^8 e8 f+4 | >d4. c8< b4 r4 ")
S_PAD = "@strpad o4 l8 q8 v10 g2 g2 | g2 g2 | a2 a-2 | g2 g-2 | f2 f2 | e2 e2 | c2 e2 | d2 d2 "
S2_SUB = '|'.join(S_PAD.split('|')[:4]) + '| @cho q7 v11 ' + '|'.join(S_HAR.split('|')[4:])          # 2回目のサビ: 前半は白玉のまま，後半だけ3度下のハモリ
INTRO = "@glock o4 l8 q8 v13 " + HOOK + "g4 b8. >e16 ^8 c+8< a4 | >f4. e8 d4< a-8 >c8< | >d2< r4 g+4 "
A_VOX = (V + ">e4. g8 ^4 d8 e8< | >a4. g8 ^4< r4 | >e4. g8 ^4 b8 g8< | >a4. f+8 ^4< r8 >d8< |"
         ">e8 e16 g16 ^8 a8 g4< r4 | >d4 e8 g8 e4< r4 | >c8 d8 f4 e4 d4< | >e2.< r4 ")
A_PAD = "@strpad o4 l8 q8 v10 g2 g2 | a2 b2 | g2 g2 | e2 f+2 | c2 d2 | b2 >c2< | a2 a2 | g2 b-2 "
B_VOX = V + ">a4. g8 f4< r4 | >g4. e8 c+4 e4< | >f8 f16 e16 ^8 d8 c4< a4 | >d2.< r4 "
B_PAD = "@strpad o4 l8 q8 v10 >c2< a-2 | b2 a2 | a2 a2 | a-2. r4 "
OUT = V + ">e4. c8 d2< | >d4.< b8 >c2< | >f4. d8 g2< | >e2 e4 g+4< "
OUT_PAD = "@strpad o4 l8 q8 v10 c2 b2 | g2 g2 | c2 d2 | d2 d2 "

# ---------------------------------------------------------------- ドラム（16 ステップ/小節）
N_A = "h...x.h.h...x.h."
DR_INTRO = dict(noi=Z16 * 3 + "........a.a.a.aa")
DR_A = dict(noi=N_A * 7 + "h...h.h.x...RRRR", dmc="k.........k....." * 3 + "k.........k.k..." + "k.........k....." * 3 + "k.........k...s.")
DR_B = dict(noi="c...r...r...r.r." + "r...r...r...r.r." * 2 + "r...r...c.......", dmc="k.....k.s......." * 3 + "k.....k.s.......")
DR_S = dict(noi="a...a...a...a.a." * 7 + "a...a...RRRRRRRR")
N_S = "H.h.H.hgH.h.H.ho"
D_S1, D_S2 = "k...s.....k.s...", "k...s..k.k..s..."          # 2・4拍のスネア
DR_S2 = dict(noi="c.h.H.h.H.h.H.ho" + N_S * 6 + "H.h.H.h.c...RRRR", dmc=(D_S1 + D_S2) * 3 + D_S1 + "k...s...k.sstmll")
DR_OUT = dict(noi="c...r...r...r.r." + "r...r...r...r.r." * 2 + "r...r...x...x.x.", dmc="k.....k.s......." * 3 + "k...............")
G_, BB = -5, -2          # 移調量: Aメロ・Bメロ = ト長調，サビ・イントロ・アウトロ = 変ロ長調
STOP = ['X2. ', 'r4 ']

SONG = dict(
    title="HOSHI WO MITSUKETA", name='ending', fpb=36, dmc_kit='band', victim='m2',
    seq="intro A B S S2 out", loop_from='A', roles=dict(lead='p1', sub='p2', bass='tri'), key='G', chords=CH,
    design=dict(scene='エンディング・スタッフ表示', mood='ほっとする・やりとげた', key='Aメロ ト長調／サビ 変ロ長調（タイトルのサビと同じ調）', feel='ゆったりした8ビート',
                entry='オルゴールがタイトルのサビ頭を弾く 4 小節', mod='短3度上へ（♭VII7 = 新しい調の V7）／III7 で戻る', drums='ハットとリム／ライド／1回目のサビはドラムなし → 8ビート',
                lead='歌の代わりのパルス（50%）＋オルゴールの前奏', diff='タイトルのサビの旋律を，半分の速さ・別の和声（I 始まりの下がるベース，♭VII7，♭VI7）で再現',
                idioms='同じ旋律の再和声，裏口の属七（♭VII7），裏コード（♭VI7 → V），落ちサビ → サビ，iv6'),
    sections={
        'intro': sec(CH, 'intro', 4, INTRO, None, ('pad', 'ep', (9, 8)), 'whole', DR_INTRO, BB),
        'A': sec(CH, 'A', 8, A_VOX, A_PAD, ('two', 'piano', (9, 8)), 'ballad', DR_A, G_),
        'B': sec(CH, 'B', 4, B_VOX, B_PAD, (['two'] * 3 + [STOP], 'piano', (9, 8)), ['long'] * 3 + [STOP], DR_B, G_),
        'S': sec(CH, 'S', 8, V + S_MEL + ">g4. f8 d4< r4 ", S_PAD, ('pad', 'ep', (10, 9)), 'whole', DR_S, BB),
        'S2': sec(CH, 'S2', 8, V + S_MEL + ">g4. f8 d4< r4 ", S2_SUB, (['kui', 'two', 'kui', 'two', 'four', 'kui', 'pulse', 'two'], 'ep', (11, 10)), ['ballad'] * 6 + ['eight', 'long'], DR_S2, BB),
        'out': sec(CH, 'out', 4, OUT, OUT_PAD, ('two', 'ep', (10, 9)), 'long', DR_OUT, BB),
    })
