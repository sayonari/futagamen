# おんぷの星（ONPU NO HOSHI）— タイトル画面．新曲・オリジナル 2026-12-27
#
# 設計（先に決めたこと）
#   場面   : タイトル画面．電源を入れて最初に聞く曲．明るく，これから出かける感じ
#   入り方 : イントロなし．サビから始まる（頭サビ 8 小節）→ 全員のキメ 2 小節 → Aメロ．ループはキメから
#   調     : サビ = 変ロ長調／Aメロ = 変ト長調（長3度下）／Bメロ = 変ホ長調（サビの下属調．Bメロの主和音がサビ頭の IVM7 になる）
#   テンポ : 1拍 20 フレーム（180BPM）．旋律は 2拍目の終わりの16分で次の音を先取りする「食い」を核にする
#   和音   : 1小節に2つが基本．分数コード（V/IV，III7/#V），セカンダリードミナント，サブドミナントマイナー，経過のディミニッシュ，
#            上がるクリシェ（Aメロ 5〜6 小節目），下がるクリシェ（サビ後半），♭VI–♭VII–I のキメ
#   声部   : パルス1 = 歌1，パルス2 = 歌2（Aメロは2小節ずつ歌い分け，サビは3度下のハモリ），MMC5 2声 = 内声（3度と7度），三角波 = ベース
#   ドラム : サビ = 4つ打ち寄りで裏に開いたハット（食いの位置にキック）／Aメロ = スネア3拍目の16ビートとゴースト／Bメロ = タム回しのハーフ → ロール
#   聴きどころ: サビ頭「ミー ソ・レ〜 シソラ」（長7度で始まり，3拍目を16分先取りする）．エンディングでこの形を別の和声で再現する
#   高速アルペジオ: 使わない
from common import *

S_A = ['FM7 G/F', 'Em7 A7', 'Dm7 Fm6', 'C/E Ebdim7', 'Dm7 G/F', 'E7/G# Am7', 'Dm7 Em7 FM7 F#m7-5']
S_B = ['FM7 G/F', 'E7/G# Am7', 'Dm7 G7', 'CM7:2 Bm7-5:1 E7:1', 'Am7 AmM7/G#', 'Am7/G F#m7-5', 'FM7:2 G7sus4:1 G7:1', 'C:2 N.C.:2']
CH = dict(
    S0=S_A + ['G7sus4:2 G7:1 N.C.:1'],
    kime=['Ab Bb', 'C:2 Eb7:1 N.C.:1'],          # 最後の ♭III7（実音 D♭7）は Aメロの調（変ト長調）の V7
    A=['Cadd9 G/B', 'Am7 Em/G', 'FM7 C/E', 'Dm7 G7sus4', 'Cadd9 Caug', 'C6 C7', 'FM7 Fm6', 'G7sus4 A7'],          # 最後の A7 は Bメロ頭の IVM7 へ向かう属七（実音 E♭7 → A♭M7）
    B=['FM7 G/F', 'Em7 Am7', 'Dm7 E7/G#', 'Am7 D7', 'Dm7 Em7 FM7 F#dim7', 'G7sus4 G7'],                           # 最後の V7（実音 B♭7）がサビ頭の IVM7（実音 E♭M7）へ解決する
    pick=['N.C.'],
    S=S_A + ['G7sus4 G7'] + S_B,
)

V1 = "@vox o4 l8 q7 v15 "
V2 = "@vox25 o4 l8 q7 v12 "
HOOK = "e4 g8. >d16 ^8 <b8 g8 a8 |"
HOOK2 = "f4 a8. >d16 ^8 <b8 g8 a8 |"          # 5小節目は ii7 の上なので3度から（9度のミは内声のファと半音でぶつかる）
S_MEL = (HOOK + "g4 b8. >e16 ^8 c+8 <a4 | >f4. e8 d4 <a-8 >c8< | >e4. c8 e-4< r8 a8 |"
         + HOOK2 + "g+4 b8. >e16 ^8 d8 c4< | a8 a16 b16 ^8 b16 >c16 ^8 c8 e4< |")
S_HAR = ("c4 e8. b16 ^8 g8 e8 f8 | e4 g8. >c+16 ^8 <a8 e4 | a4. g8 f4 r4 | >c4. <g8 a4 r4 |"
         "d4 f8. b16 ^8 g8 e8 f8 | e4 g+8. >c16 ^8 <b8 a4 | f8 f16 g16 ^8 g16 a16 ^8 a8 >c4< |")
S0_END_M = ">g4. f8 d4< r4 "
S0_END_H = ">d4. c8 <b4 r4 "
S_MID_M = ">g4. f8 d8 e8< r8 b8 |"
S_MID_H = ">d4. c8 <b8 >c8< r4 |"
SB_MEL = (HOOK + "g+4 b8. >e16 ^8 d8 c8< r8 | a8 >d8 ^8 f8 ^8 e8 d8< b8 | >e2< r8 >d8< b8 g+8 |"
          "a4 >c8. e16 ^4 e8 d8< | >c4 e8. a16 ^4 e8 c8< | a8 >c8 d8. e16 ^4 d4< | >c4< r4 r2 ")
SB_HAR = ("c4 e8. b16 ^8 g8 e8 f8 | e4 g+8. >c16 ^8 <b8 a8 g8 | f8 a8 ^8 >d8 ^8 c8< b8 g8 | g2 r8 f8 d8 e8 |"
          "e4 a8. >c16 ^4 c8 <b8 | a4 >c8. e16 ^4 c8 <a8 | f8 a8 b8. >c16 ^4 <b4 | g4 r4 r2 ")
# キメ（♭VI–♭VII–I）: 全員が同じリズム
KIME_M = "@brass o4 l8 q7 v14 >c8. c16 ^8 e-8 d8. d16 ^8 f8< | >e4 c8 e8 g4< r4 "
KIME_H = "@brass o4 l8 q7 v11 a-8. a-16 ^8 >c8< b-8. b-16 ^8 >d8< | >c4 <g8 >c8 e-4< r4 "
KIME_R = [['X8. X16 ^8 X8 ', 'X8. X16 ^8 X8 '], ['X4 X8 X8 ', 'X4 ', 'r4 ']]
# Aメロ: 16分の同音で言葉数を増やす．2小節ずつ歌い分け（歌1 → 歌2 → 歌1（歌2はクリシェの線をなぞる）→ 2人）
A_V1 = (V1 + ">e16 e16 d8 e8 g8 ^8 d16 d16 ^8 <b8 | >c16 c16 <b8 >c8 e8 ^4< r4 | r1 | r1 |"
        ">e8. e16 ^8 d8 e4< r8 >c8< | >e8. e16 ^8 g8 ^8 a8 g8 e8< | >c8 c16 d16 ^8 e8 d4 <a-8 >c8< | >d4. c8 c+4< r4 ")
A_V2 = (V2 + "r1 | r1 | a16 a16 g8 a8 >c8 ^8 <g16 g16 ^8 e8 | f16 f16 g8 f8 a8 ^4 g4 |"
        "@strpad v12 q8 g2 g+2 | a2 b-2 | @vox25 v12 q7 a8 a16 b16 ^8 >c8 <a-4 f8 a-8 | g4. g8 a4 r4 ")
# Bメロ: 長い音から始めて，だんだん細かく
B_V1 = (V1 + "a2 ^8 g8 a8 b8 | r1 | >d4. c8 <b4 g+8 b8 | >c2 ^8 <a8 >d8 c8< |"
        "a16 a16 >d8 <b16 b16 >e8 c16 c16 g8 e-8 f+8< | >g4< r8 >f8 ^4< r4 ")
B_V2 = (V2 + "r1 | b2 ^8 >c8 <b8 a8 | r1 | a2 ^8 f+8 a8 f+8 |"
        "f16 f16 a8 g16 g16 b8 a16 a16 >c8 c8 <a8 | >d4< r8 >c8 <b4 r4 ")
PICK = V1 + "r8 g16 >c16 d8 c16 d16< "

# ---------------------------------------------------------------- ドラム（16 ステップ/小節）
N_S, N_S2 = "c.o.h.o.h.o.h.o.", "h.o.h.o.h.o.h.o."
D_S1, D_S2 = "k...s..k.k..s...", "k..ks..k..k.s.k."
DR_S0 = dict(noi=N_S + N_S2 * 5 + "h.o.h.o.h.o.h.o." + "c...c...c.......", dmc=(D_S1 + D_S2) * 3 + "k..k..s.k.s.s.s." + "k...k...k.s.....")
DR_S = dict(noi=N_S + N_S2 * 5 + "h.o.h.o.h.o.h.o." + "c.o.h.o.h.o.h.o." + N_S + N_S2 * 3 + "H.h.H.h.H.h.H.h." * 2 + "h.o.h.o.h.o.h..." + "c...............",
            dmc=(D_S1 + D_S2) * 3 + "k..k..s.k.s.s.s." + D_S1 + (D_S2 + D_S1) * 2 + "k.s.k.s.k.s.k.s." * 2 + "k..k..s.k...k.k." + "k.......s.s.tmll")
DR_KIME = dict(noi="c..c..c.c..c..c." + "c...h.h.c.......", dmc="k..k..s.k..k..s." + "k...s.s.k...tmll")
N_A = "H.hgh.hiH.hgh.hi"
D_A1, D_A2 = "k.....k.s..k....", "k..k....s.....k."
DR_A = dict(noi=N_A * 4 + "H.h.h.h.H.h.h.hi" * 2 + N_A + "H.h.H.h.c...RRRR", dmc=(D_A1 + D_A2) * 2 + "k.......s.k....." * 2 + D_A1 + "k...k...s...ssss")
DR_B = dict(noi="e.......e......." * 4 + "H.h.S.h.H.h.S.ho" + "RRRRRRRRc.......", dmc="k.....t.s...m.l." * 4 + "k...k...k...k..." + "k.k.k.k.k.......")
DR_PICK = dict(noi="........", dmc="....sstl")

SI = ['kui', 'pulse', 'two', 'push', 'kui', 'pulse', 'four']
SB_ = ['drive', 'drive', 'eight', 'drive', 'drive', 'drive', 'move']
E_, A_, B_ = -2, -6, 3          # 移調量: サビ = 変ロ長調，Aメロ = 変ト長調，Bメロ = 変ホ長調

SONG = dict(
    title="ONPU NO HOSHI", name='title', fpb=20, dmc_kit='band', victim='m2',
    seq="S0 kime A B pick S", loop_from='kime', roles=dict(lead='p1', sub='p2', bass='tri'), key='Bb', chords=CH,
    design=dict(scene='タイトル画面', mood='明るい・出発', key='サビ 変ロ長調／Aメロ 変ト長調／Bメロ 変ホ長調', feel='ストレートの16分．2拍目終わりの食い',
                entry='サビ始まり（頭サビ 8 小節）→ キメ', mod='セクションごと（長3度下 → 短3度下 → 属七でサビへ）', drums='4つ打ち寄り＋裏の開いたハット／16ビートとゴースト／タム回し',
                lead='歌の代わりのパルス 2人（50% と 25%）', diff='全曲の基準．サビの形をエンディングで再現する',
                idioms='頭サビ，V/IV，III7/#V，サブドミナントマイナー，経過 dim，上がる・下がるクリシェ，♭VI–♭VII–I のキメ，歌だけの助走（2/4）'),
    sections={
        'S0': sec(CH, 'S0', 8, V1 + S_MEL + S0_END_M, V2 + S_HAR + S0_END_H, (SI + [['X4 r4 ', 'X8 r8 ', 'r4 ']], 'cut', (11, 10)), SB_ + [['X4 r4 ', 'X8 r8 ', 'r4 ']], DR_S0, E_),
        'kime': sec(CH, 'kime', 2, KIME_M, KIME_H, (KIME_R, 'cut', (12, 11)), KIME_R, DR_KIME, E_),
        'A': sec(CH, 'A', 8, A_V1, A_V2, (['off'] * 4 + ['two', 'two', 'off', ['X4 r4 ', 'X4 r4 ']], 'ep', (10, 9)), ['synco'] * 4 + ['long', 'long', 'synco', ['X4 r4 ', 'X4 r4 ']], DR_A, A_),
        'B': sec(CH, 'B', 6, B_V1, B_V2, (['two'] * 4 + ['pulse', ['X4 r8 X8 ', 'X4 r4 ']], 'ep', (10, 9)), ['long'] * 4 + ['drive', ['X4 r8 X8 ', 'X4 r4 ']], DR_B, B_),
        'pick': dict(bars=1, beats=2, steps=8, transpose=E_, p1=PICK, **DR_PICK),
        'S': sec(CH, 'S', 16, V1 + S_MEL + S_MID_M + SB_MEL, V2 + S_HAR + S_MID_H + SB_HAR,
                 (SI + ['pulse'] + ['kui', 'pulse', 'push', 'two', 'four', 'four', 'pulse', ['X4 r4 ', 'r2 ']], 'cut', (11, 10)),
                 SB_ + ['drive'] + ['drive', 'drive', 'move', 'eight', 'whole', 'whole', 'drive', ['X4 r4 ', 'r2 ']], DR_S, E_),
    })
