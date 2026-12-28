# ゆうやけさんぽ（YUUYAKE SANPO）— ステージ2 SUNSET TOWN．新曲・オリジナル 2026-12-27
#
# 設計
#   場面   : 夕焼けの街．敵が出はじめる．少し大人びた，跳ねる16分のシティポップ寄り
#   入り方 : ドラムだけの2拍（2/4 の1小節）から，すぐ Aメロ
#   調     : Aメロ・Bメロ・間奏 = 変ロ長調／サビ = 変ホ長調（下属調．Bメロは ii–V を5度ずつ下げていき，サビの調の I7 からサビ頭の IVM7 へ）
#   テンポ : 1拍 30 フレーム（120BPM），16分を 58% に跳ねさせる
#   和音   : Aメロは経過ディミニッシュ（I–#i°7–ii7），裏コード（♭II7），半音下の平行（iii7–♭iii7–ii7），サビは IVM7–III7–vi7–v7 I7 の型，
#            サビ終わりは裏コードから I69 へ
#   声部   : パルス1 = 歌，パルス2 = Aメロは内声の下の刻み／サビはブラスの合いの手 → 2回目は3度下のハモリ，MMC5-1 = 内声の上，
#            MMC5-2 = Aメロはスラップの「引っぱる音」／サビは内声の下，三角波 = Aメロはスラップの「叩く音」／サビは根音・5度・オクターブで動く
#   ドラム : Aメロ = 2・4拍スネアと16分の裏のキック，ゴースト／Bメロ = ライドのハーフ → ロール／サビ = 開いたハットを 1・3 拍の裏に／間奏 = カウベル入り
#   聴きどころ: Aメロ 7 小節目，同じ形を半音下げてくり返す所（iii7 → ♭iii7）
#   高速アルペジオ: 使わない
from common import *

A_CH = ['CM7 C#dim7', 'Dm7 G7', 'Em7 A7', 'Dm7 Db7', 'CM7 C#dim7', 'Dm7 G7', 'Em7 Ebm7', 'Dm7 G7sus4']
B_CH = ['Am7 D7', 'Dm7 G7', 'Gm7 C7', 'F7:3 N.C.:1']
S_CH = ['FM7 E7', 'Am7:2 Gm7:1 C7:1', 'FM7 E7', 'Am7 D7', 'Dm7 G7', 'Em7 A7', 'Dm7 Dm7/G', 'G7sus4 G7']
T_CH = ['Dm7 Db7', 'C69:3 N.C.:1']
CH = dict(pick=['N.C.'], A=A_CH, B=B_CH, S=S_CH, tag=T_CH, inter=A_CH[:3] + ['Dm7 G7sus4'], B2=B_CH, S2=S_CH, tag2=T_CH)

V = "@vox o4 l8 q7 v15 "
A_VOX = (V + "e8. g16 ^8 e8 d16 e16 ^8 r8 e16 g16 | a8. f16 ^8 a8 g4 r8 d16 e16 | g8. b16 ^8 g8 a16 g16 ^8 e8 c+8 | d4 r8 f16 a16 a-4 r4 |"
         "e8. g16 ^8 b8 a16 g16 ^8 r8 e16 g16 | a8. >c16 ^8< a8 b4 r8 >d16 c16< | b8. g16 ^8 b8 b-8. g-16 ^8 b-8 | a4. f8 g4 r4 ")
B_VOX = V + ">c8 c16< a16 ^8 >c8 d4< r8 a8 | >d8 d16< a16 ^8 >d8< b4 r8 g8 | b-8 b-16 >d16 ^8 f8 e4< r8 >c8< | >e-4. c8 ^4< r4 "
B_HAR = "@cho o4 l8 q7 v11 r1 | r1 | g8 g16 b-16 ^8 >d8 c4< r8 g8 | >c4.< a8 ^4 r4 "
S_VOX = (V + "a8. >c16 ^8 e8 ^8 d16< b16 ^8 g+8 | >c4.< a8 b-8. g16 ^8 r8 | a8. >c16 ^8 e8 ^8 f16 e16 ^8 d8< | >c4< r8 a16 >c16 ^8 d8 ^8< a8 |"
         "f8. a16 ^8 >d8 ^8 c16< b16 ^8 g8 | g8. b16 ^8 >e8 ^8 d16 c+16 ^8< a8 | >d8 f8 ^8 e8 d8. c16 ^8< a8 | g2 ^8 >d8< b8 g8 ")
S_HIT = "@hitbrs o4 l8 q7 v13 r1 | r2. >e16 e16< r8 | r1 | r1 | r1 | r1 | r1 | r4 >d16 d16< r8 r2 "
S_HAR = ("@cho o4 l8 q7 v11 f8. a16 ^8 >c8 ^8< b16 g+16 ^8 e8 | a4. e8 g8. d16 ^8 r8 | f8. a16 ^8 >c8 ^8 d16< b16 ^8 g+8 | a4 r8 e16 a16 ^8 a8 ^8 f+8 |"
         "d8. f16 ^8 a8 ^8 g16 g16 ^8 d8 | e8. g16 ^8 b8 ^8 b16 a16 ^8 e8 | a8 >d8 ^8 c8< a8. a16 ^8 f8 | d2 ^8 b8 g8 d8 ")
T_VOX = V + ">f8. d16 ^8< a8 >e-8.< b16 ^8 a-8 | g4. e8 ^4 r4 "
T_HAR = "@cho o4 l8 q7 v11 >d8.< a16 ^8 f8 b8. a-16 ^8 f8 | e4. c8 ^4 r4 "

# ---------------------------------------------------------------- ドラム（16 ステップ/小節．16分は跳ねる）
N_A = "h.hgH.hih.hgH.he"
D_A1, D_A2 = "k...s..k.k..s...", "k.k.s.....kks..k"
DR_A = dict(noi=N_A * 3 + "h.hgH.hih.hgc..." + N_A * 3 + "h.hgH.hiRRRRRRRR", dmc=(D_A1 + D_A2) * 3 + D_A1 + "k.k.s...k..ks.s.")
DR_B = dict(noi="c...r.r.r...r.r." + "r...r.r.r...r.r." * 2 + "RRRRRRRRc.......", dmc="k.....k.s......." * 3 + "k.s.k.s.k.......")
N_S = "H.hoH.hiH.hoH.hi"
D_S1, D_S2 = "k...s.k.k..ks...", "k..ks...k.k.s.kk"
DR_S = dict(noi="c.hoH.hiH.hoH.hi" + N_S * 6 + "H.hoH.hiH.ho....", dmc=(D_S1 + D_S2) * 3 + D_S1 + "k..ks...k.s.k.k.")
DR_TAG = dict(noi="c..h..h.c..h..h." + "c...............", dmc="k..k..s.k..k..s." + "k...............")
DR_TAG2 = dict(noi="c..h..h.c..h..h." + "c...............", dmc="k..k..s.k..k..s." + "k.......k.k.s.s.")
N_I = "b.hgh.b.h.hgb.he"
DR_INTER = dict(noi=N_I * 3 + "b.hgh.b.RRRRRRRR", dmc=(D_A2 + D_A1) + D_A2 + "k...s..k.sstmmll")
DR_PICK = dict(noi="......RR", dmc="k.k.s.ml")
BB, EB = -2, 3          # 移調量: Aメロ・Bメロ・間奏 = 変ロ長調，サビ = 変ホ長調


def funk(name, bars, vox, drums, sub=None):
    """Aメロ・間奏の編成: 三角波 = 叩く音，MMC5-2 = 引っぱる音，MMC5-1 とパルス2 = 内声の16分カッティング"""
    up, lo = band.inner(CH[name], 'cut16', 'cut', (11, 10), q=5)
    d = dict(bars=bars, transpose=BB, m1=up, p2=sub or lo, tri=band.bass(CH[name], 'slapT', 'tstac'), m2=band.bass(CH[name], 'slapP', 'pluck12', vol=12), **drums)
    if vox:
        d['p1'] = vox
    return d


STOP = ['X4 X4 X4 ', 'r4 ']
SONG = dict(
    title="YUUYAKE SANPO", name='stage2', fpb=30, swing=0.58, swing_unit=16, dmc_kit='band', victim='m2',
    seq="pick A B S tag inter B2 S2 tag2", loop_from='A', roles=dict(lead='p1', sub='p2', bass='tri'), key='Bb', chords=CH,
    design=dict(scene='ステージ2 SUNSET TOWN（ゆうやけの街）', mood='夕方・少し大人びた・ほろ苦い', key='Aメロ・Bメロ 変ロ長調／サビ 変ホ長調', feel='跳ねる16分（58%）',
                entry='ドラムだけの2拍（2/4）→ Aメロ', mod='下属調へ（ii–V を5度ずつ下げ，新しい調の I7 から IVM7）', drums='2・4拍スネアと16分裏のキック，ゴースト／ライドのハーフ／カウベル',
                lead='歌の代わりのパルス（50%）＋ブラスの合いの手', diff='唯一の跳ねる16分．スラップ風ベース（三角波とパルスに分ける）．遅めのテンポ',
                idioms='経過ディミニッシュ，裏コード，半音下の平行移動，IVM7–III7–vi7–v7 I7，ii–V の連鎖，I69'),
    sections={
        'pick': dict(bars=1, beats=2, steps=8, transpose=BB, **DR_PICK),
        'A': funk('A', 8, A_VOX, DR_A),
        'B': sec(CH, 'B', 4, B_VOX, B_HAR, (['two'] * 3 + [STOP], 'ep', (10, 9)), ['long'] * 3 + [STOP], DR_B, BB),
        'S': sec(CH, 'S', 8, S_VOX, S_HIT, ('off', 'ep', (11, 10)), ['move'] * 6 + ['drive', 'eight'], DR_S, EB),
        'tag': sec(CH, 'tag', 2, T_VOX, T_HAR, (['two', STOP], 'ep', (11, 10)), ['long', STOP], DR_TAG, EB),
        'inter': funk('inter', 4, None, DR_INTER),
        'B2': sec(CH, 'B2', 4, B_VOX, B_HAR, (['two'] * 3 + [STOP], 'ep', (10, 9)), ['long'] * 3 + [STOP], DR_B, BB),
        'S2': sec(CH, 'S2', 8, S_VOX, S_HAR, ('off', 'ep', (11, 10)), ['move'] * 6 + ['drive', 'eight'], DR_S, EB),
        'tag2': sec(CH, 'tag2', 2, T_VOX, T_HAR, (['two', STOP], 'ep', (11, 10)), ['long', STOP], DR_TAG2, EB),
    })
