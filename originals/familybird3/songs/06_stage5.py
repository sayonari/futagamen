# なないろダッシュ（NANAIRO DASH）— ステージ5 RAINBOW SKY．新曲・オリジナル 2026-12-27
#
# 設計
#   場面   : 最後のステージ．にじの空を高速で抜ける．全曲でいちばん速く，高揚する
#   入り方 : 全員のキメ 2 小節（IV–V–♭VI–♭VII → I）→ Aメロ（ループは Aメロから）
#   調     : Aメロ・Bメロ・落としたDメロ = ハ長調／サビ = 変ホ長調（短3度上．♭VII7 を新しい調の V7 に）／2回目のサビは後半だけホ長調（半音上げ）／
#            その最後の ♭III7 でハ長調へ戻る
#   テンポ : 1拍 18 フレーム（200BPM）
#   和音   : Aメロはベースが半音・全音で下がる（I–III7/VII–vi7–I7/V–IVM7–#ivø），Bメロは ii–V の連鎖と経過ディミニッシュ，
#            サビは IVM7–V–III7/#V–vi7 と ♭VI–♭VII–I のキメ
#   声部   : パルス1 = 25% のリード，パルス2 = ブラス風のハモリ（Aメロ後半は「1〜4小節目の旋律」がそのまま下のハモリになる），MMC5 2声 = 内声，三角波 = ベース
#   ドラム : Aメロ = スネア3拍目（ハーフ気味）／Bメロ = タム回し → 連打／サビ = 8分で踏み続けるキック／半音上げたサビの 5〜6 小節目だけ 2ビート（8分ごとにキックとスネア）／Dメロ = ライドとリム
#   聴きどころ: サビ頭「ミー・レ〜 シレソ」（付点4分のあと 8分で食って伸ばし，最後に上へ抜ける）
#   高速アルペジオ: 使わない
from common import *

S_CH = ['FM7 G', 'E7/G# Am7', 'Dm7 G7', 'C C7/E', 'FM7 G', 'E7/G# Am7', 'Ab Bb']
CH = dict(
    intro=['F G Ab Bb', 'C:3 N.C.:1'],
    A=['C E7/B', 'Am7 C7/G', 'FM7 F#m7-5', 'G7sus4 G7', 'C E7/B', 'Am7 C7/G', 'FM7 Bb7', 'Em7 A7'],
    B=['Dm7 G7', 'Em7 A7', 'Dm7 G7', 'CM7 C7', 'FM7 F#dim7', 'G7sus4 Bb7'],
    stop=['N.C.'],
    S1=S_CH + ['C:3 N.C.:1'], S2=S_CH + ['C:2 Eb7:2'],          # S2（ホ長調）の最後の ♭III7（実音 G7）でハ長調の Aメロへ戻る
    inter=['Dm7 G', 'Bb CM7', 'Dm7 G', 'Db7:3 N.C.:1'],          # 最後の ♭II7（実音 E7）は Dメロの頭（vi7 = 実音 Am7）への属七
    D=['Am7', 'FM7', 'G', 'Em7', 'Am7', 'FM7', 'Dm7', 'G7sus4 Bb7'],
    stop2=['N.C.'],
    S3=S_CH + ['C:3 N.C.:1'],
)
L = "@lead25 o4 l8 q7 v15 "
BR = "@brass o4 l8 q7 v11 "
A_1 = "e16 e16 g16 g16 >c4< b16 b16 g+16 g+16 e4 | a16 a16 >c16 c16 e4< b-16 b-16 g16 g16 e8 r8 |"
A_MEL = (L + A_1 + "a4 >c8. e16 ^4< r4 | >d2 ^8< b8 >d8< r8 |"
         "g16 g16 >c16 c16 e4 d16 d16< b16 b16 g+4 | >c16 c16 e16 e16 a4 g16 g16 e16 e16 c8< r8 | a8 >c8 e8. d16 ^8 c8< a-8 >c8< | b4 >d8. e16 ^4 c+4< ")
A_SUB = (BR + "r1 | r1 | r1 | r4 g16 g16 r8 r2 |"
         "e16 e16 g16 g16 >c4< b16 b16 g+16 g+16 e4 | a16 a16 >c16 c16 e4 e16 e16 c16 c16< g8 r8 | f8 a8 >c8.< a-16 ^8 a-8 f8 a-8 | g4 b8. >c+16 ^4< a4 ")
B_MEL = (L + ">d4. c8< b4 r4 | >e4. d8 c+4< r4 | >f8 f16 e16 ^8 d8 ^8< b8 >d8 f8< | >e4. g8 ^4 e8< b-8 |"
         "a8 a16 >c16 ^8 f8 e-8 e-16 c16 ^8< a8 | >d4. c8 d4< r4 ")
B_SUB = BR + "q8 f2 d2 | g2 e2 | a2 g2 | g2 g2 | c2 c2 | g2 f4 r4 "
PICK = L + ">g8. e16 ^8 d8< "
S_M7 = (">e4. d8 ^8< b8 >d8 g8< | >e4. c8 ^8< b8 a8 r8 | >f4. e8 ^8 d8< b8 >d8< | >e2< r8 g8 >c8 e8< |"
        ">e4. d8 ^8< b8 >d8 g8< | >e4. e8 ^8 c8< a8 r8 | >e-4. c8 f4 d4< |")
S_H7 = (">c4.< b8 ^8 g8 b8 >d8< | b4. a8 ^8 e8 e8 a8 | >d4. c8 ^8< b8 g8 b8 | >c2 ^8< e8 g8 b-8 |"
        ">c4.< b8 ^8 g8 b8 >d8< | b4. >c8 ^8< a8 e8 >c8< | >c4.< a-8 >d4< b-4 |")
R_MEL = "@brass o4 l8 q7 v14 a8 a16 >c16 ^8 e8< g8 g16 b16 ^8 >d8< | f8 f16 b-16 ^8 >d8< e8 e16 g16 ^8 b8 | a8 a16 >c16 ^8 e8< g8 g16 b16 ^8 >d8< | >d-4< b8 >d-8 f4< r4 "
R_HAR = "@brass o4 l8 q7 v11 f8 f16 a16 ^8 >c8< e8 e16 g16 ^8 b8 | d8 d16 f16 ^8 b-8 c8 c16 e16 ^8 g8 | f8 f16 a16 ^8 >c8< e8 e16 g16 ^8 b8 | a-4 f8 a-8 b4 r4 "
R_R = [['X8 X16 X16 ^8 X8 ', 'X8 X16 X16 ^8 X8 ']] * 3 + [['X4 X8 X8 X4 ', 'r4 ']]
D_MEL = L + "v13 q8 >c2.< b8 >c8< | a2. r4 | b2. a8 b8 | g2. r8 e8 | >c2. d8 e8< | >e2. c4< | >d4. e8 f4 d4< | v15 >d2 f4< r4 "
D_PAD = "@strpad o4 l8 q8 v10 e1 | e1 | d1 | <b1> | e1 | c1 | a1 | g2 a-4 r4 "
I_MEL = "@brass o4 l8 q7 v14 >c8 c16 c16 ^8 d8 e-8 e-16 e-16 ^8 f8< | >g4 e8 d8 e4< r4 "
I_HAR = "@brass o4 l8 q7 v11 a8 a16 a16 ^8 b8 >c8 c16 c16 ^8 d8< | >e4 c8< b8 >c4< r4 "
I_R = [['X8 X16 X16 ', 'X8 X8 ', 'X8 X16 X16 ', 'X8 X8 '], ['X4 X8 X8 X4 ', 'r4 ']]

# ---------------------------------------------------------------- ドラム（16 ステップ/小節）
DR_INTRO = dict(noi="c..h..c.c..h..c." + "c...h.h.c.......", dmc="k..k..s.k..k..s." + "k...s.s.k...tmll")
N_A = "H.h.h.hgH.h.h.hg"
D_A1, D_A2 = "k.....k.s.....k.", "k..k..k.s..k...."
DR_A = dict(noi=N_A * 3 + "H.h.h.hic...h.h." + N_A * 3 + "H.h.h.hiRRRRRRRR", dmc=(D_A1 + D_A2) * 3 + D_A1 + "k..k..k.s.s.s.s.")
DR_B = dict(noi="e...h...e...h..." * 4 + "H.h.H.h.H.h.H.h." + "RRRRRRRRc.......", dmc="k..k..t.s..k..m." * 4 + "k.k.s.s.k.k.s.s." + "k.k.k.k.k.......")
DR_STOP = dict(noi="........", dmc="....sstl")
N_S = "H.h.o.h.H.h.o.h."
D_S1, D_S2 = "k.k.s.k.k.k.s.k.", "k.k.s.kkk.k.s..k"          # 8分で踏み続けるキック
DR_S1 = dict(noi="c.o.h.o.h.o.h.o." + N_S * 5 + "c...h.h.c...h.h." + "c...............", dmc=(D_S1 + D_S2) * 3 + "k...k.s.k...k.s." + "k...s.s.k.......")
DR_S2 = dict(noi="c.h.h.h.h.h.h.h." + "h.h.h.h.h.h.h.h." * 5 + "c...h.h.c...h.h." + "c.......c.......", dmc=(D_S1 + D_S2) * 2 + "k.s.k.s.k.s.k.s." * 2 + "k...k.s.k...k.s." + "k.......k.k.s.s.")
DR_S3 = dict(noi="c.o.h.o.h.o.h.o." + N_S * 5 + "c...h.h.c...h.h." + "c.......c...RRRR", dmc=(D_S1 + D_S2) * 3 + "k...k.s.k...k.s." + "k...s.s.k...tmll")
DR_INTER = dict(noi="c..h..c.c..h..c." * 3 + "c...h.h.c.......", dmc="k..k..s.k..k..s." * 3 + "k...s.s.k...tmll")
DR_D = dict(noi="r...r...x...r..." * 6 + "r...r...x...RRRR" + "c...c...c.......", dmc="k.........k....." * 6 + "k.........k.s.s." + "k...k...k.......")
C_, EB, E_ = 0, 3, 4          # 移調量: Aメロ・Bメロ・Dメロ = ハ長調，サビ1・3 = 変ホ長調，サビ2・間奏 = ホ長調
SI = ['kui', 'pulse', 'push', 'two', 'kui', 'pulse', ['X4. X8 ', 'X4 X4 ']]
GAL = ['X8 X16 X16 X8 X8 ', 'X8 X16 X16 X8 X8 ']          # サビのベース: タッタタ・タッ・タッ（ギャロップ）
SB_ = [GAL] * 6 + [['X4. X8 ', 'X4 X4 ']]
END1 = ['X2. ', 'r4 ']

SONG = dict(
    title="NANAIRO DASH", name='stage5', fpb=18, dmc_kit='band', victim='m2',
    seq="intro A B stop S1 inter D stop2 S3 S2", loop_from='A', roles=dict(lead='p1', sub='p2', bass='tri'), key='C', chords=CH,
    design=dict(scene='ステージ5 RAINBOW SKY（にじの空・最終面）', mood='高揚・全速力', key='Aメロ ハ長調／サビ 変ホ長調（2回目の後半だけホ長調）', feel='ストレート．全曲で最速',
                entry='全員のキメ 2 小節', mod='短3度上（♭VII7 = V7）→ 2回目のサビ後半で半音上 → ♭III7 を属七にして戻る', drums='ハーフ気味の Aメロ／タム回し／8分で踏むキック／山場だけ 2ビート',
                lead='25% のリード＋ブラス風のハモリ', diff='最速．2回目のサビの後半だけ半音上げる．2/4 の助走が2回',
                idioms='半音で下がるベース，#ivø，ii–V の連鎖，♭VI–♭VII–I，サビ途中の半音上げ，2ビート，落としたDメロ'),
    sections={
        'intro': sec(CH, 'intro', 2, I_MEL, I_HAR, (I_R, 'cut', (12, 11)), I_R, DR_INTRO, C_),
        'A': sec(CH, 'A', 8, A_MEL, A_SUB, (['cut'] * 3 + ['two'] + ['cut'] * 3 + ['kui'], 'cut', (11, 10)), [['X8 r16 X16 X8 X8 ', 'X8 r16 X16 X8 X8 ']] * 3 + ['eight'] + [['X8 r16 X16 X8 X8 ', 'X8 r16 X16 X8 X8 ']] * 3 + ['drive'], DR_A, C_),
        'B': sec(CH, 'B', 6, B_MEL, B_SUB, (['two'] * 4 + ['pulse', ['X4 r4 ', 'X4 r4 ']], 'ep', (10, 9)), ['long'] * 4 + ['drive', ['X4 r4 ', 'X4 r4 ']], DR_B, C_),
        'stop': dict(bars=1, beats=2, steps=8, transpose=EB, p1=PICK, **DR_STOP),
        'S1': sec(CH, 'S1', 8, L + S_M7 + ">g2.< r4 ", BR + S_H7 + ">e2.< r4 ", (SI + [END1], 'cut', (11, 10)), SB_ + [END1], DR_S1, EB),
        'S2': sec(CH, 'S2', 8, L + S_M7 + ">g2 g4 b-4< ", BR + S_H7 + ">e2 e-4 g4< ", (SI + [['X2 ', 'X4 X4 ']], 'cut', (11, 10)), SB_ + [['X2 ', 'X4 X4 ']], DR_S2, E_),
        'inter': sec(CH, 'inter', 4, R_MEL, R_HAR, (R_R, 'cut', (12, 11)), R_R, DR_INTER, EB),
        'D': sec(CH, 'D', 8, D_MEL, D_PAD, (['pad'] * 7 + [['X4 r4 ', 'X4 r4 ']], 'ep', (10, 9)), ['whole'] * 7 + [['X4 r4 ', 'X4 r4 ']], DR_D, C_),
        'stop2': dict(bars=1, beats=2, steps=8, transpose=EB, p1=PICK, **DR_STOP),
        'S3': sec(CH, 'S3', 8, L + S_M7 + ">g2.< r4 ", BR + S_H7 + ">e2.< r4 ", (SI + [END1], 'cut', (11, 10)), SB_ + [END1], DR_S3, EB),
    })
