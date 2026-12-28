# そよかぜステップ（SOYOKAZE STEP）— ステージ1 BREEZY SKY．新曲・オリジナル 2026-12-27
#
# 設計
#   場面   : 最初のステージ．そよかぜの空．軽く，さわやかに．急がせない
#   入り方 : イントロなし．Aメロの歌い出しから（ステージ名カードのあとすぐ歌）
#   調     : Aメロ・Bメロ・Dメロ = ニ長調／サビ・間奏 = ヘ長調（短3度上．Bメロ末の iv7–♭VII7 が新しい調の ii7–V7）／間奏末の III7 でニ長調へ戻る
#   テンポ : 1拍 22 フレーム（164BPM）
#   和音   : Aメロは I–♭VII/I–IV/I のペダル（ミクソリディアの色）とセカンダリードミナント，Bメロは下がるクリシェ，
#            サビは主和音から始めてベースが半音で上がる（I–I/III–IV–#iv°7–V–III7/#V–vi），後半に分数オーギュメント（#IV の形）
#   声部   : パルス1 = 歌（25%），パルス2 = Aメロは歌の休みに入るギター風の合いの手／Bメロ前半はクリシェをなぞる白玉／サビは3度下のハモリ／間奏は歌のエコー，
#            MMC5 2声 = 内声（Aメロは 3-3-2 のカッティング），三角波 = ベース
#   ドラム : Aメロ = シェイカーとリム（スネアなし）／Bメロ = ライドのハーフタイム／サビ = 16ビート／間奏 = 4つ打ちと手拍子／Dメロ = リムとライドだけ
#   聴きどころ: サビ頭「（休）ソドミ〜 レド」（頭を8分休んでから駆け上がり，3拍目をまたいで伸ばす）．2小節目は同じ形を別の高さで
#   高速アルペジオ: 使わない
from common import *

S_1 = ['Cadd9 C/E', 'FM7 F#dim7', 'G E7/G#', 'Am7:2 Gm7:1 C7:1', 'FM7 G/F', 'Em7 A7', 'Dm7:2 G7sus4:1 G7:1', 'C G/B']
S_2 = ['Cadd9 C/E', 'FM7 F#dim7', 'G E7/G#', 'Am7 D7', 'Dm7 Em7', 'FM7 G#aug/F#', 'G7sus4 G7']
CH = dict(
    A=['Cadd9 Bb/C', 'F/C C', 'Am7 D7', 'Dm7 G7sus4', 'Cadd9 Bb/C', 'F/C E7/G#', 'Am7 D7', 'FM7 G7sus4'],
    B=['Am7 AmM7/G#', 'Am7/G F#m7-5', 'FM7 Em7', 'Dm7 G7', 'Em7 A7', 'Dm7 G7sus4', 'Fm7', 'Bb7sus4:2 Bb7:1 N.C.:1'],
    S=S_1 + S_2 + ['C:2 N.C.:2'],
    inter=['FM7 Em7', 'Dm7 C/E', 'FM7 F#m7-5', 'E7sus4 E7'],
    C=['Cadd9', 'G/B', 'Am7', 'Em/G', 'FM7', 'Em7 A7', 'Fm7', 'Bb7sus4:2 Bb7:1 N.C.:1'],
    S2=S_2 + ['C:2 E7:2'],
)
V = "@vox25 o4 l8 q7 v15 "
H = "@cho o4 l8 q7 v12 "
GT = "@pluck12 o4 l8 q7 v12 "
A_VOX = (V + "g8 >c8 e8. d16 ^4 c8< b-8 | a8 >c8 f8. e16 ^4< r4 | r8 e8 a8 >c8 ^8< a8 f+8 a8 | >d4. c8 ^4< r8 g8 |"
         ">e8 d8 c8. d16 ^4 f8 d8< | >c8< a8 >c8.< b16 ^4 g+8 b8 | >c8 e8 ^8 d8 ^8 c8< a8 >d8< | >e2 ^8 d8< r4 ")
A_GT = GT + "r1 | r2. >c16 d16 e8< | r1 | r2 r8 >g8 f8 d8< | r1 | r1 | r1 | r2 r8 >c16 d16 g8 f8< "
B_VOX = (V + ">c2 ^8< b8 >c8 e8< | >e4. d8 c4< a4 | a2 ^8 g8 b8 >d8< | >d4. c8< b4 r4 |"
         "g8 g16 b16 ^8 >e8 ^8 c+8 e8 g8< | >f8 f16 e16 ^8 d8 ^4< r4 | >e-4. c8 f4 e-4< | >e-4. d8 ^4< r4 ")
B_SUB = ("@strpad o4 l8 q8 v11 a2 g+2 | g2 f+2 | e2 d2 | c2 <b2> |"
         + H + "e8 e16 g16 ^8 b8 ^8 a8 >c+8 e8< | >d8 d16 c16 ^8< a8 ^4 r4 | >c4.< a-8 >c4 c4< | a-4. a-8 ^4 r4 ")
HOOK = "r8 g8 >c8 e8 ^4 d8 c8< | r8 a8 >d8 c8 ^4< a8 >e-8< |"
HOOK_H = "r8 e8 g8 >c8 ^4< b8 g8 | r8 f8 a8 a8 ^4 f+8 >c8< |"
S1_VOX = (HOOK + ">d2< r8 b8 >d8 e8< | >c4.< a8 b-4 r8 g8 |"
          "r8 a8 >c8 d8 ^4< b8 g8 | r8 g8 b8 >e8 ^4 c+8< a8 | a4. >c8 d4< b4 | >c2< r4 g8 a8 |")
S1_HAR = (HOOK_H + "b2 ^8 g+8 b8 b8 | a4. e8 g4 r4 |"
          "r8 e8 a8 b8 ^4 g8 d8 | r8 e8 g8 >c+8 ^4< a8 e8 | f4. a8 g4 g4 | g2 r2 |")
S2_VOX = (HOOK + ">d4. e8 ^4 d8< b8 | >c4< a8. >d16 ^4 c8< a8 |"
          "a8 >d8 ^8 d8< b8 >e8 ^8 e8< | >c8 c16 e16 ^8 e8 ^4 c4< | >d2< r8 >c8< b8 >d8< |")
S2_HAR = (HOOK_H + "b4. b8 ^4 g+8 e8 | a4 e8. a16 ^4 f+8 f+8 |"
          "f8 a8 ^8 a8 g8 b8 ^8 b8 | a8 a16 >c16 ^8 c8 ^4< g+4 | g2 ^8 f8 d8 f8 |")
S_END_V, S_END_H = ">c4< r4 r2 ", "e4 r4 r2 "
S2_END_V, S2_END_H = ">c4< r4 b8 >d8 e4< ", "e4 r4 g+8 b8 b4 "
RIFF = GT + "v14 a8 >c8 e8< b8 ^8 >d8< g4 | f8 a8 >d8< e8 ^8 g8 >c4< | a8 >c8 e8< a8 ^8 >c8 e4< | >e4. d8 ^4< g+4 "
C_VOX = (V + "v13 >e2. d8 c8< | >d2< r4 b8 >d8< | >c2.< b8 a8 | b2. r4 |"
         "a4 >c4 e4 d4< | >d4.< b8 >c+2< | v15 >e-4. c8 f4 e-4< | >e-4. d8 ^4< r4 ")
C_PAD = "@strpad o4 l8 q8 v10 g1 | g1 | e1 | e1 | c1 | b2 a2 | a-1 | a-2. r4 "

# ---------------------------------------------------------------- ドラム（16 ステップ/小節）
N_A = "a.h.x.h.a.h.x.hi"
DR_A = dict(noi=N_A * 3 + "a.h.x.h.a.h.x.gg" + N_A * 3 + "a.h.x.h.R.R.RRRR",
            dmc=("k.......k.k....." + "k.....k.....k...") * 3 + "k.......k.k....." + "k.....k.....s.s.")
DR_B = dict(noi="c...r...r...r.r." + "r...r...r...r.r." * 3 + "H.h.H.h.H.h.H.h." * 2 + "H.h.H.h.RRRRRRRR" + "c...c...c.......",
            dmc="k.......s.....k." * 4 + "k...k.s.k...k.s." * 2 + "k...k...s.s.s.s." + "k..k..k.s.......")
N_S = "H.hgH.hiH.hgH.ho"
D_S1, D_S2 = "k..ks...k.k.s...", "k...s..kk...s.k."
DR_S = dict(noi="c.hiH.hiH.hiH.ho" + N_S * 2 + "H.hiH.hih.h.h..." + N_S * 3 + "H.hiH.hiH.h.c..."
                + "c.hiH.hiH.hiH.ho" + N_S * 3 + "H.h.H.h.H.h.H.h." + N_S + "H.hiH.hic...RRRR" + "c...............",
            dmc=(D_S1 + D_S2) + D_S1 + "k...s...k.s.s.tm" + (D_S1 + D_S2) + D_S1 + "k...s...k.k.s.s."
                + (D_S1 + D_S2) * 2 + "k.s.k.s.k.s.k.s." + D_S2 + "k..k..s.k...sstl" + "k...............")
DR_S2 = dict(noi="c.hiH.hiH.hiH.ho" + N_S * 3 + "H.h.H.h.H.h.H.h." + N_S + "H.hiH.hic...RRRR" + "c.......c.......",
             dmc=(D_S1 + D_S2) * 2 + "k.s.k.s.k.s.k.s." + D_S2 + "k..k..s.k...sstl" + "k.......k..k.s.s")
DR_INTER = dict(noi="c.o.p.o...o.p.o." + "..o.p.o...o.p.o." * 2 + "..o.p.o.RRRRRRRR", dmc="k...k...k...k..." * 3 + "k...k...k.k.k.k.")
DR_C = dict(noi="r...x...r...x..." * 6 + "r...x...r.x.r.x." + "c...c...c.......", dmc="k..............." * 6 + "k.......k...k..." + "k..k..k.s.......")

SI1 = ['kui', 'pulse', 'two', 'push', 'kui', 'pulse', 'four', 'two']
SI2 = ['kui', 'pulse', 'push', 'pulse', 'four', 'two', 'pulse']
SB1 = ['drive', 'drive', 'eight', 'move', 'drive', 'drive', 'eight', 'long']
SB2 = ['drive', 'drive', 'move', 'drive', 'drive', 'eight', 'drive']
STOP3 = ['X4 r4 ', 'X8 r8 ', 'r4 ']
D_, F_ = 2, 5          # 移調量: Aメロ・Bメロ・Dメロ = ニ長調，サビ・間奏 = ヘ長調

SONG = dict(
    title="SOYOKAZE STEP", name='stage1', fpb=22, dmc_kit='band', victim='m2',
    seq="A B S inter C S2", roles=dict(lead='p1', sub='p2', bass='tri'), key='D', chords=CH,
    design=dict(scene='ステージ1 BREEZY SKY（そよかぜの空）', mood='さわやか・軽い', key='Aメロ・Bメロ ニ長調／サビ ヘ長調', feel='ストレート．Aメロは 3-3-2 のカッティング',
                entry='Aメロの歌い出しから', mod='短3度上へ（iv7–♭VII7 をピボット）／III7 で戻る', drums='シェイカーとリム／ライドのハーフ／16ビート／4つ打ちと手拍子',
                lead='歌の代わりのパルス（25%）＋ギター風の合いの手', diff='タイトルより遅く軽い．サビが主和音始まり（タイトルは IV 始まり）．スネアの無い Aメロ',
                idioms='♭VII/I のペダル，上がる半音ベース（I/III–IV–#iv°7–V–III7/#V），下がるクリシェ，分数オーギュメント，2チャンネルエコーの間奏，落ちの Dメロ'),
    sections={
        'A': sec(CH, 'A', 8, A_VOX, A_GT, (['push'] * 7 + ['two'], 'cut', (11, 10)), ['eight'] * 7 + ['long'], DR_A, D_),
        'B': sec(CH, 'B', 8, B_VOX, B_SUB, (['two'] * 4 + ['pulse', 'pulse', 'four', STOP3], 'ep', (10, 9)), ['long'] * 4 + ['drive', 'drive', 'eight', STOP3], DR_B, D_),
        'S': sec(CH, 'S', 16, V + S1_VOX + S2_VOX + S_END_V, H + S1_HAR + S2_HAR + S_END_H, (SI1 + SI2 + [['X4 r4 ', 'r2 ']], 'cut', (11, 10)), SB1 + SB2 + [['X4 r4 ', 'r2 ']], DR_S, F_),
        'inter': sec(CH, 'inter', 4, RIFF, None, ('off', 'cut', (11, 10)), 'synco', DR_INTER, F_, echo=[dict(src='p1', dst='p2', frames=11, vol=5, det=1)]),
        'C': sec(CH, 'C', 8, C_VOX, C_PAD, (['pad'] * 7 + [STOP3], 'ep', (10, 9)), ['whole'] * 7 + [STOP3], DR_C, D_),
        'S2': sec(CH, 'S2', 8, V + S2_VOX + S2_END_V, H + S2_HAR + S2_END_H, (SI2 + [['X4 r4 ', 'X4 X4 ']], 'cut', (11, 10)), SB2 + [['X4 r4 ', 'X4 X4 ']], DR_S2, F_),
    })
