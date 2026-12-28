# すいしょうのめいろ（SUISHOU NO MEIRO）— ステージ3 CRYSTAL CAVE．新曲・オリジナル 2026-12-27
#
# 設計
#   場面   : クリスタルの洞くつ．通路・とげ玉・上昇気流．ひんやり，少し緊張．短調の16ビート
#   入り方 : ベースのリフとしずくの音だけの 4 小節 → Aメロ（ループは Aメロから）
#   調     : Aメロ・Bメロ = 嬰ヘ短調／サビ・間の部 = イ短調（短3度上．Bメロ末の iv7 が新しい調の ii7，♭VII7 が V7）／最後に V7/嬰ヘ短調で戻る
#   テンポ : 1拍 26 フレーム（139BPM）
#   和音   : Aメロはベースが下がる短調の型（i7–i7/♭VII–#viø–♭VIM7），Bメロは i7–v/♭VII–♭VII/II–i7 から長調側へ明るむ，サビは i7–♭VIM7–♭VII の上で，同じ形を1段ずつ下げてくり返す
#   声部   : パルス1 = 箏のような撥弦（Aメロ・Bメロ．1チャンネルエコーで洞くつの響き）→ サビは太いリード，パルス2 = しずく（グロッケン風）／白玉／3度下のハモリ，
#            MMC5 2声 = 内声（3-3-2 のカッティング），三角波 = 付点で食うベース．間の部は三角波に電子タムが割り込む
#   ドラム : Aメロ = 16分ハットに金属音を混ぜる，キックは16分の裏／Bメロ = ライドのハーフ／サビ = 8分で押す／間の部 = 金属ハットだけ
#   聴きどころ: 撥弦の旋律の切れ目に自分のこだまが返る所
#   高速アルペジオ: 使わない
from common import *

A_CH = ['Am7 Am7/G', 'F#m7-5 FM7', 'Dm7 E7', 'Am7 E7/G#', 'Am7 Am7/G', 'F#m7-5 FM7', 'Dm7 G7', 'CM7:2 Bm7-5:1 E7:1']
S_CH = ['Am7 FM7', 'G Em7', 'FM7 G', 'E7sus4 E7', 'Am7 FM7', 'G C/E', 'Dm7 E7']
CH = dict(
    intro=A_CH[:4], A=A_CH,
    B=['Am7 Em/G', 'G/B Am7', 'Dm7 G7', 'CM7 C7', 'FM7 G/F', 'E7/G# Am7', 'Dm7 Dm7/G', 'G7sus4:2 G7:1 N.C.:1'],
    S=S_CH + ['Am:2 N.C.:2'], stop=['N.C.'],
    C=['FM7', 'G/F', 'Em7', 'Am7', 'FM7', 'G/F', 'Bm7-5', 'E7'],
    S2=S_CH + ['Am:2 C#7:2'],
)
K = "@koto o4 l8 q7 v15 E13,5 "
A_MEL = (K + ">e8. c16 ^8< a8 >e8 d16 c16 ^8< b8 | >c4.< a8 >e4< r8 a8 | >d8.< a16 ^8 >f8 e8 d16< b16 ^8 g+8 | a2 r8 e8 g+8 b8 |"
         ">e8. c16 ^8< a8 >g8 e16 c16 ^8 d8< | >e4. c8 a4< r8 >c8< | >d8. f16 ^8 a8 g8 f16 d16 ^8< b8 | >e2 d4< g+4 ")
A_DRIP = "@glock o4 l8 q8 v11 r1 | r2. >e16 a16< r8 | r1 | r4 >c16 e16< r8 r2 | r1 | r2. >c16 a16< r8 | r1 | r1 "
B_MEL = (K + "a4 >c8. e16 ^4 d4< | b4 >d8. e16 ^4< r4 | a4 >c8. f16 ^4 d4< | >e2< r8 >d8 c8< b-8 |"
         "a8 >c8 e8 d8 ^8< b8 >d4< | b8 >d8 e8 c8 ^8< a8 >c4< | >d8 d16 f16 ^8 a8 ^4 g4< | >g4. f8 ^4< r4 ")
B_PAD = "@strpad o4 l8 q8 v11 e2 d2 | d2 c2 | c2 <b2> | <b2 b-2> | e2 d2 | d2 c2 | c1 | c2 <b4> r4 "
L = "@fat o4 l8 q7 v15 E0 "
H = "@cho o4 l8 q7 v12 "
S_MEL7 = ("e4 a8 >c8 ^8< b8. a16 ^8 | d4 g8 b8 ^8 a8. g16 ^8 | c4 e8 a8 ^8 b8. >d16 ^8< | >e2 ^8 d8< b8 g+8 |"
          "e4 a8 >c8 ^8 e8. d16 ^8< | d4 g8 b8 ^8 >d8. c16 ^8< | >f8 f16 e16 ^8 d8 e8 e16 d16 ^8< b8 |")
S_HAR7 = ("c4 e8 a8 ^8 g8. e16 ^8 | <b4> d8 g8 ^8 e8. e16 ^8 | <a4> c8 c8 ^8 g8. b16 ^8 | b2 ^8 b8 g+8 e8 |"
          "c4 e8 a8 ^8 >c8.< a16 ^8 | <b4> d8 g8 ^8 b8. g16 ^8 | >d8 d16 c16 ^8< a8 b8 b16 b16 ^8 g+8 |")
C_MEL = "@koto o4 l8 q8 v14 E13,5 e2. a4 | >d2.< b4 | g2 b4 >e4< | >c1< | >e2. c4< | >d2< b4 >g4< | >f2 d2< | >e2.< r4 "
C_PAD = "@strpad o4 l8 q8 v10 c1 | <b1> | <b1> | e1 | c1 | <b1> | <a2 b2> | <b2 g+2> "

# ---------------------------------------------------------------- ドラム（16 ステップ/小節）
N_A = "h.hmh.hgh.hmh.hi"
D_A1, D_A2 = "k..k..k.s.....k.", "k.....k.s..k...."          # スネアは3拍目（ハーフ気味の16ビート）
DR_INTRO = dict(noi="m.....m...m....." * 3 + "m.....m.RRRRRRRR", dmc=Z16 * 3 + "........k...s.s.", tk=(Z16 + "..............z.") * 2)
DR_A = dict(noi=N_A * 3 + "h.hmh.hic...h.h." + N_A * 3 + "h.hmh.hiRRRRRRRR", dmc=(D_A1 + D_A2) * 3 + D_A1 + "k...s.k.s.sstmll")
DR_B = dict(noi="c...r...r...r.r." + "r...r...r...r.r." * 5 + "r...r...RRRRRRRR" + "c...c...c.......", dmc="k.....k.s......." * 6 + "k.....k.s.s.s.s." + "k...k...s.......")
N_S = "H.h.H.hmH.h.H.ho"
D_S1, D_S2 = "k...s.k.k...s.k.", "k.k.s..kk.k.s..."
DR_S = dict(noi="c.h.H.hmH.h.H.ho" + N_S * 5 + "H.h.H.hmH.h.H.ho" + "c...............", dmc=(D_S1 + D_S2) * 3 + "k.k.s.k.s.k.s.k." + "k...............")
DR_S2 = dict(noi="c.h.H.hmH.h.H.ho" + N_S * 5 + "H.h.H.hmH.h.H.ho" + "c.......c.......", dmc=(D_S1 + D_S2) * 3 + "k.k.s.k.s.k.s.k." + "k.......k..k.s.s")
DR_STOP = dict(noi="........", dmc="s.s.tmll")
DR_C = dict(noi="m...m...m...m.m." * 7 + "m...m...RRRRRRRR", dmc="k..............." * 7 + "k.......s.s.ssss", tk=(Z16 + "............z...") * 4)
FS, AM = -3, 0          # 移調量: Aメロ・Bメロ = 嬰ヘ短調，サビ・間の部 = イ短調
STOP2 = ['X4 r4 ', 'r2 ']

SONG = dict(
    title="SUISHOU NO MEIRO", name='stage3', fpb=26, dmc_kit='band', victim='m2',
    seq="intro A B S stop C S2", loop_from='A', roles=dict(lead='p1', sub='p2', bass='tri'), key='F#m', chords=CH,
    design=dict(scene='ステージ3 CRYSTAL CAVE（クリスタルの洞くつ）', mood='ひんやり・少し緊張', key='Aメロ・Bメロ 嬰ヘ短調／サビ イ短調', feel='ストレートの16ビート．ベースは付点で食う',
                entry='ベースのリフとしずくだけの 4 小節', mod='短3度上へ（iv7 = 新しい調の ii7）／V7 で戻る', drums='金属音まじりの16分ハットと16分裏のキック／ライドのハーフ／8分で押すサビ／電子タム',
                lead='箏のような撥弦（1チャンネルエコー）→ サビは太いリード', diff='唯一の短調のステージ曲．歌ではなく撥弦が主役．こだま',
                idioms='下がるベースの短調クリシェ，#viø，♭VII/♭VI，ピボット転調，2/4 のストップ，声の入れ替え（撥弦 → 持続音）'),
    sections={
        'intro': sec(CH, 'intro', 4, None, A_DRIP.split('|')[0] + '|' + '|'.join(A_DRIP.split('|')[1:4]), (['hit'] * 4, 'cut', (10, 9)), 'synco', DR_INTRO, FS, binst='tstac'),
        'A': sec(CH, 'A', 8, A_MEL, A_DRIP, ('push', 'cut', (11, 10)), 'synco', DR_A, FS),
        'B': sec(CH, 'B', 8, B_MEL, B_PAD, (['two'] * 7 + [['X4 r4 ', 'X4 ', 'r4 ']], 'ep', (10, 9)), ['long'] * 7 + [['X4 r4 ', 'X4 ', 'r4 ']], DR_B, FS),
        'S': sec(CH, 'S', 8, L + S_MEL7 + "a4 r4 r2 ", H + S_HAR7 + "e4 r4 r2 ", (['pulse'] * 7 + [STOP2], 'cut', (11, 10)), ['drive'] * 7 + [STOP2], DR_S, AM),
        'stop': dict(bars=1, beats=2, steps=8, transpose=AM, **DR_STOP),
        'C': sec(CH, 'C', 8, C_MEL, C_PAD, ('pad', 'ep', (10, 9)), 'whole', DR_C, AM),
        'S2': sec(CH, 'S2', 8, L + S_MEL7 + "a4 r4 >c+4< g+4 ", H + S_HAR7 + "e4 r4 f4 f4 ", (['pulse'] * 7 + [['X4 r4 ', 'X4 X4 ']], 'cut', (11, 10)), ['drive'] * 7 + [['X4 r4 ', 'X4 X4 ']], DR_S2, AM),
    })
