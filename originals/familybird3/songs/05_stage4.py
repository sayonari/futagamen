# ふわりせいうん（FUWARI SEIUN）— ステージ4 STARRY SPACE．新曲・オリジナル 2026-12-27
#
# 設計
#   場面   : ほしぞらの宇宙．低重力でふわふわ進む．浮遊感，広さ．急がない
#   入り方 : リディアの響き（I と II/I の往復）の 2 小節 → Aメロ（ループは Aメロから）
#   調     : Aメロ = ロ長調／Bメロ = ニ長調（短3度上．♭VII を新しい調の V として使う）／サビ = ヘ長調（さらに短3度上）／サビ末の ♭II7 を V7 と読み替えてロ長調へ戻る（増4度）
#   テンポ : 1拍 32 フレーム（113BPM）．ドラムはハーフタイム（スネアは3拍目）
#   和音   : II/I（リディア），♭VIM7・♭VII（借用．Aメロとサビの両方），サブドミナントマイナー，分数コード，add9．旋律は長7度・9度・#11 を長く伸ばす
#   声部   : Aメロは声部を入れ替える（三角波 = 高い音域の笛の旋律，パルス2 = ベース，パルス1 = 星のまたたき）．
#            Bメロ・サビは パルス1 = 歌，三角波 = ベース，パルス2 = 2回目だけ3度下のハモリ．MMC5 2声 = 白玉の内声
#   ドラム : ライドとチック，リム（Aメロ）／ハーフタイムの16分ハットと DPCM スネア（サビ）．サビの小節末に電子タム（三角波へ割り込む）
#   聴きどころ: Aメロの三角波の笛（ファ# = リディアの音を長く伸ばす）
#   高速アルペジオ: 使わない
from common import *

A_CH = ['CM7 D/C', 'CM7 D/C', 'AbM7 Bb', 'CM7 D/C', 'Am7 D7', 'FM7 Fm6', 'Em7 A7', 'Dm7 Bb']
B_CH = ['CM7 Em7', 'FM7 G', 'CM7 Em7', 'FM7 Bb']
S_CH = ['CM7 G/B', 'AbM7 G', 'FM7 Em7', 'Dm7 Bb', 'CM7 E7/G#', 'Am7:2 Gm7:1 C7:1', 'FM7 G7sus4', 'Cadd9 Db7']          # 2小節目の ♭VIM7，4小節目の ♭VII は借用（宇宙の色）
CH = dict(intro=['Cadd9 D/C', 'Cadd9 D/C'], A=A_CH, B=B_CH, S=S_CH, A2=A_CH, B2=B_CH, S2=S_CH)

FL = "@tflute o5 l8 q7 "
A_FL = FL + "e4. g8 f+2 | e4. b8 a2 | g4. >c8< b-2 | g2 ^8 f+8 e8 d8 | e4. a8 f+4. d8 | e2 d4. c8 | d4. g8 e4 c+4 | d2 f2 "
A_TW = "@glock o4 l8 q8 v11 r1 | r2. >f+16 a16< r8 | r1 | r2. >a16 >d16<< r8 | r1 | r2. >a-16 >d16<< r8 | r1 | r1 "
A_CNT = "@strpad o4 l8 q8 v11 g2 a2 | g2 a2 | g2 f2 | e2 f+2 | e2 f+2 | e2 f2 | g2 g2 | f2 f2 "          # 2回目の Aメロでパルス1が弾く裏メロ（白玉）
V = "@vox o4 l8 q7 v15 "
H = "@cho o4 l8 q7 v11 "
B_VOX = V + "e4 g8. b16 ^4 g4 | a4 >c8. d16 ^4< b4 | >e4 d8.< b16 ^4 >d4< | >c4.< a8 b-4 r8 >d8< "
S_VOX = (V + ">e2< b8 >d8 ^8< g8 | >c2< b8 >d8 ^4< | a4 >c8. e16 ^4 d8< b8 | a2 ^8 g8 >c8 d8< |"
         ">e2< b8 >e8 ^8 d8< | >c4.< a8 b-4 g4 | >e4 c8. d16 ^4< g4 | g2 a-4 b4 ")
S_HAR = (H + "g2 g8 b8 ^8 d8 | g2 g8 b8 ^4 | e4 a8. >c16 ^4< b8 g8 | f2 ^8 d8 f8 f8 |"
         "g2 g+8 b8 ^8 b8 | a4. e8 g4 e4 | >c4< a8 r8 g4 f4 | e2 f4 f4 ")

# ---------------------------------------------------------------- ドラム（16 ステップ/小節）
N_A = "r.y.r.y.x.y.r.yy"
DR_INTRO = dict(noi="r.y.r.y.r.y.r.y." + "r.y.r.y.r.y.RRRR", dmc=Z16 + "............tml.")
DR_A = dict(noi=N_A * 7 + "r.y.r.y.x.y.r...", dmc=("k.........k....." * 3 + "k...............") * 2)
DR_B = dict(noi="H.h.h.h.x.h.h.h." * 3 + "H.h.h.h.x.h.h...", dmc="k.....k.....k..." * 3 + "k.....k.....t.l.")
N_S = "h.hih.hgh.hih.hi"
D_S1, D_S2 = "k.......s.......", "k.....k.s......."          # キックを間引く（浮いた感じ）
DR_S = dict(noi="c.hih.hih.hih.hi" + N_S * 2 + "h.hih.hih.hih.ho" + N_S * 3 + "h.hih.hic...RRRR", dmc=(D_S1 + D_S2) * 3 + D_S1 + "k.......s...tmll",
            tk=(Z16 + Z16 + Z16 + "..............z.") + (Z16 + Z16 + Z16 + Z16))
POP = ['X4. O8 ', 'X4. O8 ']          # サビのベース: 根音を伸ばして，最後だけオクターブ上を軽く
HOLD = ['X2 ', 'X2 ']
FLOAT = [POP, HOLD, POP, HOLD, POP, ['X4. O8 ', 'X4 ', 'X4 '], HOLD, POP]
B_, D_, F_ = -1, 2, 5          # 移調量: Aメロ = ロ長調，Bメロ = ニ長調，サビ = ヘ長調


def amelo(cnt=None):
    """Aメロ: 三角波 = 笛の旋律，パルス2 = ベース，パルス1 = またたき（2回目は裏メロ），MMC5 = 白玉"""
    m1, m2 = band.inner(A_CH, 'pad', 'strpad', (9, 8), q=8)
    return dict(bars=8, transpose=B_, tri=A_FL, p2=band.bass(A_CH, 'long', 'pbass', octave=1, vol=11), p1=cnt or A_TW, m1=m1, m2=m2, **DR_A)


SONG = dict(
    title="FUWARI SEIUN", name='stage4', fpb=32, dmc_kit='band', victim='m2',
    seq="intro A B S A2 B2 S2", loop_from='A', roles=dict(lead='p1', sub='p2', bass='tri'), key='B', chords=CH,
    design=dict(scene='ステージ4 STARRY SPACE（ほしぞらの宇宙・低重力）', mood='浮遊感・広い', key='Aメロ ロ長調／Bメロ ニ長調／サビ ヘ長調', feel='ハーフタイム（スネアは3拍目）',
                entry='リディアの往復 2 小節 → Aメロ', mod='短3度上を2回（♭VII = 新しい調の V）→ ♭II7 を V7 と読み替えて増4度戻る', drums='ライド・チック・リム／ハーフタイムの16分ハット／電子タム',
                lead='三角波の笛（Aメロ）→ 歌の代わりのパルス（サビ）', diff='最も遅いステージ曲．Aメロは三角波が旋律，パルスがベース（声部の入れ替え）',
                idioms='リディア（II/I），♭VIM7–♭VII，iv6，長7度・9度を伸ばす旋律，短3度の連続転調，裏コードの読み替え'),
    sections={
        'intro': sec(CH, 'intro', 2, None, None, ('pad', 'strpad', (9, 8)), 'whole', DR_INTRO, B_),
        'A': amelo(),
        'B': sec(CH, 'B', 4, B_VOX, None, ('two', 'ep', (10, 9)), 'long', DR_B, D_),
        'S': sec(CH, 'S', 8, S_VOX, None, ('two', 'ep', (10, 9)), FLOAT, DR_S, F_),
        'A2': amelo(A_CNT),
        'B2': sec(CH, 'B2', 4, B_VOX, None, ('two', 'ep', (10, 9)), 'long', DR_B, D_),
        'S2': sec(CH, 'S2', 8, S_VOX, S_HAR, ('kui', 'ep', (10, 9)), FLOAT, DR_S, F_),
    })
