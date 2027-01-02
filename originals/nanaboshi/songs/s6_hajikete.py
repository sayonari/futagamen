# HAJIKETE PRISM（自作曲）．作曲用の譜面から，このゲームの声部へ置き換えて書き出したもの
# 声部の置き換え: 歌とハモリ = キー音，白玉・合いの手 = 自動で鳴るキー音，内声の上 = 伴奏パルス，内声の下とパルス2の刻み = 捨てた（11 セクション分・0 音）
# ---------------------------------------------------------------- 譜面（書き方は tools/songc.py の頭．1=左 2=下 3=B 4=A）
# サビは「12 23 34」の右へずれる2つ押しと，歌の跳ね（4→3→2→1 の下り）．Aメロの早口は右・左・右の16分（3 2 4）で打つ
# サビの頭の円盤は，右手が弾くまで4分あるので，左手の歌い出しと同時に SELECT
_C = ["13 2 4 3 2 1 2", "14 3 1 24 13", "4 1 2 3", "14 4 2 2 1", "13 2 4 3 2 1 2", "14 3 1 2 24", "1 2 2 3 4", "12 23 34"]
_CD = ["1 2 4 3 2 1 2"] + _C[1:]
_Cn = ["1 - 4 3 2 - 2", "4 - 1 3 2", "4 1 - -", "4 4 - 2 -", "1 - 4 3 2 - 2", "4 - 1 2 4", "1 2 2 3 4", "1 13 24"]
_CnD = ["- - 4 3 2 - 2"] + _Cn[1:]
_Ce = ["1 - 4 - 2 - -", "4 - 1 - 3", "2 - 4 -", "1 4 - 2 -", "1 - 4 - 2 - -", "4 - 1 - 3", "1 - 3 - 4", "1 - 4"]
_CeD = ["- - - 3 2 - -"] + _Ce[1:]
_I = ["1 2 4 3 2", "1 2 24 3 2", "1 2 24 24 13", "13 2 3 1 24"]
_In = ["- 2 4 3 1", "1 3 4 2 -", "1 2 4 4 2", "13 24 - - 13"]
_Ie = ["- - - 3 -", "1 - 4 - 3", "1 - 4 - -", "1 - - - 4"]
_V = ["24 3 1 4 3 2 1", "24 3 1 4 3 2 1", "2 3 4 4 13"]
_Vn = ["4 - 1 4 3 - 1", "4 - 1 4 3 - -", "1 - 3 4 2"]
_Ve = ["4 - 1 - 3 - -", "4 - 1 - 3 - -", "1 - 4 - 2"]
def _j(*a): return ' | '.join(x for y in a for x in ([y] if isinstance(y, str) else y))
CHART = {
    'S0_S0': (_j(_CeD), _j(_CnD), _j(_CD)),
    'S1_intro': (_j(_Ie), _j(_In), _j(_I)),
    'S2_A': (_j("- - - - - 2 - 4 -", "2 - - 4 - 2 - 4 -", "1 - - 3 - 2 -", "4 - - 2 - - 4", "2 - - 4 - 2 - - 4 -", "2 - - 4 - 2 - 4 -", "2 4 2", "4 - - - 1"),
             _j("2 - 4 1 - 2 - 4 -", "2 - 4 1 - 1 - 3 2", "3 - 4 2 - 1 -", "4 - 3 2 - 1 4", "2 - 4 1 - 2 - 4 1 -", "2 - 4 1 4 2 - 4 1", "4 13 24", "13 24 - - 13"),
             _j("3 2 4 3 1 3 2 4 1", "3 2 4 3 1 1 3 2 4", "3 2 4 3 2 1 3", "4 3 2 2 1 3 4", "3 2 4 3 1 3 2 4 3 1", "3 2 4 3 4 3 2 4 3", "24 13 24", "13 2 3 1 24")),
    'S3_B': (_j("3 - 1 -", "3 - 1 -", "3 1 - 3 -", "1 - 4", "1 - - - 3 -", "1 - - - 3 -", "1 - - 3 - - - - 2 -", "4 - - - 1"),
             _j("3 1 - 4", "2 3 - 4", "2 1 - 3 -", "3 - 2", "3 - 4 2 4 2", "3 - 4 2 4 2", "1 - - 4 2 - - 1 4 2", "3 1 - 4 1"),
             _j("3 1 2 4", "3 1 2 4", "3 2 1 3 4", "3 1 2", "3 1 4 1 24 13", "3 2 4 1 24 13", "1 3 2 4 2 1 3 2 4 2", "3 1 3 4 13")),
    'S4_S': (_j(_CeD, _Ce[:3], "1 - - 4 -", _Ve, "4"), _j(_CnD, _Cn[:3], "4 2 - 4 -", _Vn, "4"), _j(_CD, _C[:3], "14 2 3 4 3", _V, "24")),
    'S5_inter': (_j(_Ie), _j(_In), _j(_I)),
    'S7_D': (_j("4 - -", "2 - -", "4 1 -", "4", "1 - - 3", "1 - - 4", "2 4", "1"),
             _j("4 2 -", "3 1 -", "3 1 2", "4", "3 1 3 4", "3 1 3 4", "4 2", "4"),
             _j("4 2 1", "3 2 1", "3 1 2", "4", "2 1 2 4", "3 2 3 4", "4 2", "4")),
    'S8_S2a': (_j(_CeD), _j(_CnD), _j(_CD)),
    'S9_S2b': (_j(_CeD[:3], "1 - - 4 -", _Ve, "4"), _j(_CnD[:3], "4 2 - 4 -", _Vn, "4"), _j(_CD[:3], "14 2 3 4 3", _V, "24")),
    'S10_out': (_j("- - - 3 -", "1 - 4 - 3", "1 - 4 - - 2", "4"), _j("- 2 4 3 1", "1 3 4 2 -", "1 2 4 - 2 4", "4"), _j("1 2 4 3 2", "1 3 24 3 2", "1 2 4 2 3 14", "4")),
}

SONG = dict(
    chart=CHART,
    parts=[('はじめ', 12), ('Aメロ', 8), ('Bメロ', 8), ('サビ', 16), ('Cメロ', 12.5), ('大サビ', 8), ('おわり', 12)],      # 七つの区間：名前と小節数（4拍で1）
    sparkle=dict(inst='pluck12', pat=[0, 2, 1, 3], div=24, low=77), pad='strpad', hat=3,
    title='HAJIKETE PRISM', bpm=184, stage=3, kit='lab', dmc_kit='band',
    max_silence=1.0,          # キメのあとの全休止（意図した無音）の長さの上限（秒）
    seq='S0_S0 S1_intro S2_A S3_B S4_S S5_inter S6_stop S7_D S8_S2a S9_S2b S10_out',
    sections={
        'S0_S0': dict(
            bars=8,
            key=['@vox q7 o4a8 o5c8 o5e8. o5d8. o5c8 o4b8 o5c8 o5d8 o4b8 o4g8. o5c+4^16 o4a8 r8 q8 ~o5d2^8 q7 o4a8 o5c8 o5d+8 o5e4 r8 o5e16 o5d8. o5c8 o4a8 r8 o4a8 o5c8 o5e8. o5d8. o5c8 o4b8 o5c8 o5d8 o4b8 o4g+8. o5c4^16 o5e8 r8 o4f8. o4a4^16 o4a8. o5c8. o5d8 o5d+8 r8 o5f8 r8 o5g4 r4 ', '@vox25 q7 o4f8 o4a8 o5c8. o4b8. o4a8 o4g8 o4a8 o4b8 o4g8 o4e8. o4a4^16 o4e8 r8 q8 ~o4a2^8 q7 o4f+8 o4a8 o5c8 o5c4 r2. o4f8 o4a8 o5c8. o4b8. o4a8 o4g8 o4a8 o4b8 o4g+8 o4e8. o4a4^16 o5c8 r1 r8 o5c8 r8 o5d8 r8 o5e4 r4 ', 'S4 r2. r1 r1 r1 r1 r1 r1 r1 '],
            p1b='@cut l8 q5 o4 a8 r4 o4 a8 o5 d8 r4 o5 d8 | o5 d8 o5 d8 o5 d8 o5 d8 o5 c+8 o5 c+8 o5 c+8 o5 c+8 | o5 c8 r4 o5 c8 o5 c8 r4 o5 c8 | o5 d8 o5 d8 o5 d8 o5 d8 o4 g8 o4 g8 o4 g8 o4 g8 | o4 a8 r4 o4 a8 o5 d8 r4 o5 d8 | o5 d8 o5 d8 o5 d8 o5 d8 o4 g8 o4 g8 o4 g8 o4 g8 | o5 c4 o5 d4 o4 a4 o5 c4 | o5 c4 o5 d4 o4 g4 r4 | ',
            p1a='@pad25 l8 q8 o4 a2 o5 d2 | o5 d2 o5 c+2 | o5 c2 o5 c2 | o5 d2 o4 g2 | o4 a2 o5 d2 | o5 d2 o4 g2 | o5 c4 o5 d4 o4 a4 o5 c4 | o5 c4 o5 d4 o4 g2 | ',
            tri='@tri l8 q7 o2 f8 o2 f8 o2 f8 o3 f8 o2 f8 o2 f8 o2 f8 o3 f8 | o2 e8 o2 e8 o2 e8 o3 e8 o2 a8 o2 a8 o2 a8 o3 a8 | o2 d8 o2 d8 o2 d8 o3 d8 o2 e-8 o2 e-8 o2 e-8 o3 e-8 | o2 e8 o2 e8 o2 e8 o3 e8 o2 a8 o2 a8 o2 a8 o3 a8 | o2 f8 o2 f8 o2 f8 o3 f8 o2 f8 o2 f8 o2 f8 o3 f8 | o2 a-8 o2 a-8 o2 a-8 o3 a-8 o2 a8 o2 a8 o2 a8 o3 a8 | o2 d8 o2 a8 o2 e8 o2 b8 o2 f8 o3 c8 o2 g8 o3 d8 | o2 a-4 o2 b-4 o2 c4 r4 | ',
            noi='c.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.........c...c...c.......',
            dmc='k...s..k..k.s...k...s..kk.k.s.k.k...s..k..k.s...k...s..kk.k.s.k.k...s..k..k.s...k...s..kk.k.s.k.k..k..s.ssttmmllk...k...k.s.....',
        ),
        'S1_intro': dict(
            bars=4,
            key=['@brass q7 o4e8. o4g8. o5c8 r8 o4b8 o4g+4 o4g8. o5c8. o5e8 r8 o5d8 o4a+4 o4a8. o5c8. o5e8 r8 o5e8 o5c4 o5g8 r8 o5g16 o5g16 o5g8 o5b4 r4 ', '@brass q7 o4c8. o4e8. o4a8 r8 o4g+8 o4e4 o4e8. o4g8. o5c8 r8 o4a+8 o4g4 o4e8. o4a8. o5c8 r8 o5c8 o4g+4 o5d8 r8 o5d16 o5d16 o5d8 o5f4 r4 ', 'S4 r2. r1 r1 r1 '],
            p1b='@cut l8 q5 o4 a8. o4 a8. o4 a8 r8 o5 d8 o5 d4 | o4 g8. o4 g8. o4 g8 r8 o4 b-8 o4 b-4 | o4 a8. o4 a8. o4 a8 r8 o5 c8 o5 c4 | o5 c8 r8 o5 c16 o5 c16 o5 c8 o4 b4 r4 | ',
            p1a='@pad25 l8 q8 o4 a2 o5 d2 | o4 g2 o4 b-4 o4 b-4 | o4 a2 o5 c2 | o5 c2 o4 b2 | ',
            tri='@tri l8 q7 o2 f8. o2 f8. o2 f8 r8 o2 e8 o2 e4 | o2 a8. o2 a8. o2 a8 r8 o2 g8 o2 c4 | o2 f8. o2 f8. o2 f8 r8 o2 f+8 o2 f+4 | o2 g8 r8 o2 g16 o2 g16 o2 g8 o2 g4 r4 | ',
            noi='c.....c....ih...c.....c....ih...c.....c....ih...c...ggH.c.......',
            dmc='k..k..k...k.s...k..k..k...k.s...k..k..k...k.s...k...sss.k...tmll',
        ),
        'S2_A': dict(
            bars=8,
            transpose=-3,
            key=['@vox q7 o4e16 o4e16 o4g8 o4e16 o4d8. r8 o4d16 o4e16 o4g8 o4d8 o4c16 o4c16 o4e8 o4c16 o3a8. r8 o3a+16 o4c16 o4e8 o4g8 r1 r1 o4f16 o4f16 o4a8 o4f16 o4e8. o4g16 o4g16 o4b8 o4g16 o4e8. o4a16 o4a16 o5c8 o4a8 o5e8 r8 o5c16 o5c16 o5e8 o5c8 o5d4. o5c4. o5d4 o5d+8 r8 o5d+16 o5d+16 o5d+8 o5f+4 r4 ', 'r1 r1 @vox25 q7 o4a8 o4a16 o5c8. o4a8 o4g+8 o4g+16 o4b8. r8 o5c8 o5c16 o4b8. o4a8 o4f+8 o4a8 o5d4 r1 r1 o4a4. o4g4. o4a4 o5c8 r8 o5c16 o5c16 o5c8 o5d+4 r4 ', 'S4 r2. r1 r1 r1 r1 r1 r1 r1 '],
            p1b='@cut l8 q5 o4 b16 o4 b16 r16 o4 b16 r16 o4 b16 o4 b16 r16 o4 g16 o4 g16 r16 o4 g16 r16 o4 g16 o4 g16 r16 | o4 g16 o4 g16 r16 o4 g16 r16 o4 g16 o4 g16 r16 o4 b-16 r16 o4 b-16 o4 b-16 o4 b-16 r16 o4 b-16 o4 b-16 | o4 a16 o4 a16 r16 o4 a16 r16 o4 a16 o4 a16 r16 o5 d16 o5 d16 r16 o5 d16 r16 o5 d16 o5 d16 r16 | o4 g16 o4 g16 r16 o4 g16 r16 o4 g16 o4 g16 r16 o5 c16 o5 c16 r16 o5 c16 r16 o5 c16 o5 c16 r16 | o5 c16 o5 c16 r16 o5 c16 r16 o5 c16 o5 c16 r16 o5 d16 o5 d16 r16 o5 d16 r16 o5 d16 o5 d16 r16 | o4 a16 o4 a16 r16 o4 a16 r16 o4 a16 o4 a16 r16 o5 c16 o5 c16 r16 o5 c16 r16 o5 c16 o5 c16 r16 | o5 c2 o5 c2 | o5 c4 r8 o5 c16 o5 c16 o5 c4 r4 | ',
            p1a='@pad25 l8 q8 o4 b2 o4 g2 | o4 g2 o4 b-4 o4 b-4 | o4 a2 o5 d2 | o4 g2 o5 c2 | o5 c2 o5 d2 | o4 a2 o5 c2 | o5 c1 | o5 c2 o5 c4 r4 | ',
            tri='@tri l8 q7 o2 c8. o2 c8. o2 c8 o2 b8. o2 b8. o2 b8 | o2 a8. o2 a8. o2 a8 o2 g8 o2 g8 o2 c8 o2 c8 | o2 f8. o2 f8. o2 f8 o2 e8. o2 e8. o2 e8 | o2 a8. o2 a8. o2 a8 o2 d8. o2 d8. o2 d8 | o2 d8. o2 d8. o2 d8 o2 e8. o2 e8. o2 e8 | o2 f8. o2 f8. o2 f8 o2 f+8. o2 f+8. o2 f+8 | o2 g4 o2 g8 o2 g8 r8 o2 g8 o2 g8 o2 g8 | o2 a-4 r8 o2 a-16 o2 a-16 o2 a-4 r4 | ',
            noi='H.hgh.hiH.hgh.hiH.hgh.hiH.hgh.hiH.hgh.hiH.hgh.hiH.hgh.hiH.hgh.hiH.hgh.hiH.hgh.hiH.hgh.hiH.hgh.hiH.h.H.h.H.h.H.hRc...RRH.c.......',
            dmc='k.....k.s..k....k..k....s.....k.k.....k.s..k....k..k....s.....k.k.....k.s..k....k..k....s.....k.k.......k...s.s.k...sss.k.......',
        ),
        'S3_B': dict(
            bars=8,
            transpose=-7,
            key=['@vox q8 ~o4a2^8 q7 o4g8 o4a8 o5c8 r1 o5d4. o5c4 o4a8 o5d8 o5f8 r1 o4a8 o4a8 o5c8 o4a8 o5e8. o5d4^16 o4b8 o4b8 o5d8 o4b8 o5e8. o5c4^16 o4f16 o4f16 o4a8 o5d8 o4a8 o4g16 o4g16 o4b8 o5e8 o4b8 o5c8 o5c8 o5c8 o5d+8 o5d4 r4 ', 'r1 @vox25 q8 ~o4b2^8 q7 o4a8 o5c+8 o5e8 r1 o5d4. o4b8 q8 ~o5c2 q7 o4c8 o4c8 o4a8 o4c8 o5c8. o4b4^16 o4g+8 o4g+8 o4b8 o4g+8 o5c8. o4a4^16 o4d16 o4d16 o4f8 o4a8 o4f8 o4e16 o4e16 o4g8 o4b8 o4g8 o4a8 o4a8 o4a8 o5c8 o4b4 r4 ', 'S4 r2. r1 r1 r1 r1 r1 r1 r1 '],
            p1b='@ep l8 q8 o4 a2 o4 a2 | o5 d2 o5 c+2 | o5 c2 o5 c2 | o4 b2 o4 g2 | o4 a8 o4 a8 o4 a8 o4 a8 o4 a8 o4 a8 o4 a8 o4 a8 | o5 d8 o5 d8 o5 d8 o5 d8 o4 g8 o4 g8 o4 g8 o4 g8 | o5 c8 o5 c8 o5 c8 o5 c8 o5 d8 o5 d8 o5 d8 o5 d8 | o5 c4 o5 e-4 o4 b4 r4 | ',
            p1a='@pad25 l8 q8 o4 a1 | o5 d2 o5 c+2 | o5 c1 | o4 b2 o4 g2 | o4 a1 | o5 d2 o4 g2 | o5 c2 o5 d2 | o5 c4 o5 e-4 o4 b4 r4 | ',
            tri='@tri l8 q7 o2 f2. r8 o2 f8 | o2 e2 o2 a2 | o2 d2. r8 o2 d8 | o2 g2 o2 c2 | o2 f8 o2 f8 o2 f8 o2 f8 o2 f8 o2 f8 o2 f8 o3 f8 | o2 e8 o2 e8 o2 e8 o3 e8 o2 a8 o2 a8 o2 a8 o3 a8 | o2 d8 o2 a8 o3 d8 o2 a8 o2 e8 o2 b8 o3 e8 o2 b8 | o2 f4 o2 f+4 o2 g4 r4 | ',
            noi='e.......e.......e.......e.......e.......e.......e.......e.......H.h.S.h.H.h.S.hoH.h.S.h.H.h.S.hoRRRRRRRRRRRRRRRRc...c...c.......',
            dmc='k.....t.s...m.l.k.....t.s...m.l.k.....t.s...m.l.k.....t.s...m.l.k...k...k...k...k...k...k...k...k...k...k.k.k.k.k...k...s.......',
        ),
        'S4_S': dict(
            bars=16,
            key=['@vox q7 o4a8 o5c8 o5e8. o5d8. o5c8 o4b8 o5c8 o5d8 o4b8 o4g8. o5c+4^16 o4a8 r8 q8 ~o5d2^8 q7 o4a8 o5c8 o5d+8 o5e4 r8 o5e16 o5d8. o5c8 o4a8 r8 o4a8 o5c8 o5e8. o5d8. o5c8 o4b8 o5c8 o5d8 o4b8 o4g+8. o5c4^16 o5e8 r8 o4f8. o4a4^16 o4a8. o5c8. o5d8 o5d+8 r8 o5f8 r8 o5g4 r4 o4a8 o5c8 o5e8. o5d8. o5c8 o4b8 o5c8 o5d8 o4b8 o4g8. o5c+4^16 o4a8 r8 q8 ~o5d2^8 q7 o4a8 o5c8 o5d+8 o5e4 r8 o5e16 o5f8. o5g8 o5e4 o5f8 o5f8 o5d8. o5f8. o5e8 o5d8 o4b8 o5e8 o5e8 o5c8. o5e8. o5d8 o5c8 o4a8 o4f8 o4a8 o5d8. o5d+4^16 o4b4 q8 ~o5c2 r2 ', '@vox25 q7 o4f8 o4a8 o5c8. o4b8. o4a8 o4g8 o4a8 o4b8 o4g8 o4e8. o4a4^16 o4e8 r8 q8 ~o4a2^8 q7 o4f+8 o4a8 o5c8 o5c4 r2. o4f8 o4a8 o5c8. o4b8. o4a8 o4g8 o4a8 o4b8 o4g+8 o4e8. o4a4^16 o5c8 r1 r8 o5c8 r8 o5d8 r8 o5e4 r4 o4f8 o4a8 o5c8. o4b8. o4a8 o4g8 o4a8 o4b8 o4g8 o4e8. o4a4^16 o4e8 r8 q8 ~o4a2^8 q7 o4f+8 o4a8 o5c8 o5c4 r2. o5d8 o5d8 o4a8. o5d8. o5c8 o4b8 o4g8 o5c8 o5c8 o4g8. o5c8. o4b8 o4a8 o4e8 o4d8 o4f8 o4a8. o4b4^16 o4g4 q8 ~o4g2 r2 ', 'S4 r2. r1 r1 r1 r1 r1 r1 r1 r1 r1 r1 r1 r1 r1 r1 r1 '],
            p1b='@cut l8 q5 o4 a8 r4 o4 a8 o5 d8 r4 o5 d8 | o5 d8 o5 d8 o5 d8 o5 d8 o5 c+8 o5 c+8 o5 c+8 o5 c+8 | o5 c8 r4 o5 c8 o5 c8 r4 o5 c8 | o5 d8 o5 d8 o5 d8 o5 d8 o4 g8 o4 g8 o4 g8 o4 g8 | o4 a8 r4 o4 a8 o5 d8 r4 o5 d8 | o5 d8 o5 d8 o5 d8 o5 d8 o4 g8 o4 g8 o4 g8 o4 g8 | o5 c4 o5 d4 o4 a4 o5 c4 | o5 c4 o5 d4 o4 g4 r4 | o4 a8 r4 o4 a8 o5 d8 r4 o5 d8 | o5 d8 o5 d8 o5 d8 o5 d8 o5 c+8 o5 c+8 o5 c+8 o5 c+8 | o5 c8 r4 o5 c8 o5 c8 r4 o5 c8 | o5 d8 o5 d8 o5 d8 o5 d8 o5 c+8 o5 c+8 o5 c+8 o5 c+8 | o5 c8 o5 c8 o5 c8 o5 c8 o4 b8 o4 b8 o4 b8 o4 b8 | o5 d8 o5 d8 o5 d8 o5 d8 o4 g8 o4 g8 o4 g8 o4 g8 | o5 c2 o4 b2 | o4 g4 r4 r2 | ',
            p1a='@pad25 l8 q8 o4 a2 o5 d2 | o5 d2 o5 c+2 | o5 c2 o5 c2 | o5 d2 o4 g2 | o4 a2 o5 d2 | o5 d2 o4 g2 | o5 c4 o5 d4 o4 a4 o5 c4 | o5 c4 o5 d4 o4 g2 | o4 a2 o5 d2 | o5 d2 o5 c+2 | o5 c2 o5 c2 | o5 d2 o5 c+2 | o5 c2 o4 b2 | o5 d2 o4 g2 | o5 c2 o4 b2 | o4 g2 r2 | ',
            tri='@tri l8 q7 o2 f8 o2 f8 o2 f8 o3 f8 o2 f8 o2 f8 o2 f8 o3 f8 | o2 e8 o2 e8 o2 e8 o3 e8 o2 a8 o2 a8 o2 a8 o3 a8 | o2 d8 o2 d8 o2 d8 o3 d8 o2 e-8 o2 e-8 o2 e-8 o3 e-8 | o2 e8 o2 e8 o2 e8 o3 e8 o2 a8 o2 a8 o2 a8 o3 a8 | o2 f8 o2 f8 o2 f8 o3 f8 o2 f8 o2 f8 o2 f8 o3 f8 | o2 a-8 o2 a-8 o2 a-8 o3 a-8 o2 a8 o2 a8 o2 a8 o3 a8 | o2 d8 o2 a8 o2 e8 o2 b8 o2 f8 o3 c8 o2 g8 o3 d8 | o2 a-4 o2 b-4 o2 c4 r4 | o2 f8 o2 f8 o2 f8 o3 f8 o2 f8 o2 f8 o2 f8 o3 f8 | o2 e8 o2 e8 o2 e8 o3 e8 o2 a8 o2 a8 o2 a8 o3 a8 | o2 d8 o2 d8 o2 d8 o3 d8 o2 e-8 o2 e-8 o2 e-8 o3 e-8 | o2 e8 o2 e8 o2 e8 o3 e8 o2 a8 o2 a8 o2 a8 o3 a8 | o2 d8 o2 a8 o3 d8 o2 a8 o2 g8 o3 d8 o3 g8 o3 d8 | o2 e8 o2 b8 o3 e8 o2 b8 o2 a8 o3 e8 o3 a8 o3 e8 | o2 d8 o2 d8 o2 d8 o3 d8 o2 c+8 o2 c+8 o2 c+8 o3 c+8 | o2 c4 r4 r2 | ',
            noi='c.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.........c...c...c.......c.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.RRRRh.o.h.o.........c.......gggggggg',
            dmc='k...s..k..k.s...k...s..kk.k.s.k.k...s..k..k.s...k...s..kk.k.s.k.k...s..k..k.s...k...s..kk.k.s.k.k..k..s.ssttmmllk...k...k.s.....k...s..kk.k.s.k.k...s..k..k.s...k...s..kk.k.s.k.k...s..k..k.s...k...s..kk.k.s.k.k...s..k..k.s...k..k..s.k.s.tmllk.s.....ssssssss',
        ),
        'S5_inter': dict(
            bars=4,
            key=['@brass q7 o4e8. o4g8. o5c8 r8 o4b8 o4g+4 o4g8. o5c8. o5e8 r8 o5d8 o4a+4 o4a8. o5c8. o5e8 r8 o5e8 o5c4 o5g8 r8 o5g16 o5g16 o5g8 o5b4 r4 ', '@brass q7 o4c8. o4e8. o4a8 r8 o4g+8 o4e4 o4e8. o4g8. o5c8 r8 o4a+8 o4g4 o4e8. o4a8. o5c8 r8 o5c8 o4g+4 o5d8 r8 o5d16 o5d16 o5d8 o5f4 r4 ', 'S4 r2. r1 r1 r1 '],
            p1b='@cut l8 q5 o4 a8. o4 a8. o4 a8 r8 o5 d8 o5 d4 | o4 g8. o4 g8. o4 g8 r8 o4 b-8 o4 b-4 | o4 a8. o4 a8. o4 a8 r8 o5 c8 o5 c4 | o5 c8 r8 o5 c16 o5 c16 o5 c8 o4 b4 r4 | ',
            p1a='@pad25 l8 q8 o4 a2 o5 d2 | o4 g2 o4 b-4 o4 b-4 | o4 a2 o5 c2 | o5 c2 o4 b2 | ',
            tri='@tri l8 q7 o2 f8. o2 f8. o2 f8 r8 o2 e8 o2 e4 | o2 a8. o2 a8. o2 a8 r8 o2 g8 o2 c4 | o2 f8. o2 f8. o2 f8 r8 o2 f+8 o2 f+4 | o2 g8 r8 o2 g16 o2 g16 o2 g8 o2 g4 r4 | ',
            noi='c.....c....ih...c.....c....ih...c.....c....ih...c...ggH.c.......',
            dmc='k..k..k...k.s...k..k..k...k.s...k..k..k...k.s...k...sss.k...tmll',
        ),
        'S6_stop': dict(
            bars=1,
            beats=2,
            steps=8,
            p1b='@cut l8 q5 r2 | ',
            p1a='@pad25 l8 q8 r2 | ',
            tri='@tri l8 q7 r2 | ',
            noi='........',
            dmc='sstmtmll',
        ),
        'S7_D': dict(
            bars=8,
            transpose=-3,
            key=['r1 r1 r1 r1 @vox q7 o4f4. o4e8 o4f4 o4a4 o4g+4. o4g8 o4g+4 o5c4 q8 ~o5d+2 ~o5d2 q7 o5d+4 r2. ', '@vox25 q8 ~o4e2. q7 o4d8 o4c8 q8 ~o4d2. q7 o4c8 o3b8 q8 ~o4b2 q7 o4g4 o4b4 q8 ~o5c2. r1 r1 r4 ~o5c2 ~o4a+2 q7 o4a+4 r2. ', 'S4 r2. r1 r1 r1 r1 r1 r1 r1 '],
            p1b='@ep l8 q8 o4 a1 | o5 d1 | o5 d1 | o4 g1 | o5 c1 | o5 d1 | o5 e-2 o5 d2 | o5 c+2 r2 | ',
            p1a='@pad25 l8 q8 o4 a1 | o5 d1 | o5 d1 | o4 g1 | o5 c1 | o5 d1 | o5 e-2 o5 d2 | o5 c+2 r2 | ',
            tri='@tri l8 q7 o2 f1 | o2 f1 | o2 e1 | o2 a1 | o2 d1 | o2 f1 | o2 f2 o2 b-2 | o2 e-2 r2 | ',
            noi='r...x...r...x...r...x...r...x...r...x...r...x...r...x...r...x...r...x...r...x...r...x...r...x...r...x...RRRRRRRRc...............',
            dmc='k...............k...............k...............k...............k...............k...............k.......ssssssssk...............',
        ),
        'S8_S2a': dict(
            bars=8,
            key=['@vox q7 o4a8 o5c8 o5e8. o5d8. o5c8 o4b8 o5c8 o5d8 o4b8 o4g8. o5c+4^16 o4a8 r8 q8 ~o5d2^8 q7 o4a8 o5c8 o5d+8 o5e4 r8 o5e16 o5d8. o5c8 o4a8 r8 o4a8 o5c8 o5e8. o5d8. o5c8 o4b8 o5c8 o5d8 o4b8 o4g+8. o5c4^16 o5e8 r8 o4f8. o4a4^16 o4a8. o5c8. o5d8 o5d+8 r8 o5f8 r8 o5g4 r4 ', '@vox25 q7 o4f8 o4a8 o5c8. o4b8. o4a8 o4g8 o4a8 o4b8 o4g8 o4e8. o4a4^16 o4e8 r8 q8 ~o4a2^8 q7 o4f+8 o4a8 o5c8 o5c4 r2. o4f8 o4a8 o5c8. o4b8. o4a8 o4g8 o4a8 o4b8 o4g+8 o4e8. o4a4^16 o5c8 r1 r8 o5c8 r8 o5d8 r8 o5e4 r4 ', 'S4 r2. r1 r1 r1 r1 r1 r1 r1 '],
            p1b='@cut l8 q5 o4 a8 r4 o4 a8 o5 d8 r4 o5 d8 | o5 d8 o5 d8 o5 d8 o5 d8 o5 c+8 o5 c+8 o5 c+8 o5 c+8 | o5 c8 r4 o5 c8 o5 c8 r4 o5 c8 | o5 d8 o5 d8 o5 d8 o5 d8 o4 g8 o4 g8 o4 g8 o4 g8 | o4 a8 r4 o4 a8 o5 d8 r4 o5 d8 | o5 d8 o5 d8 o5 d8 o5 d8 o4 g8 o4 g8 o4 g8 o4 g8 | o5 c4 o5 d4 o4 a4 o5 c4 | o5 c4 o5 d4 o4 g4 o4 b4 | ',
            p1a='@pad25 l8 q8 o4 a2 o5 d2 | o5 d2 o5 c+2 | o5 c2 o5 c2 | o5 d2 o4 g2 | o4 a2 o5 d2 | o5 d2 o4 g2 | o5 c4 o5 d4 o4 a4 o5 c4 | o5 c4 o5 d4 o4 g4 o4 b4 | ',
            tri='@tri l8 q7 o2 f8 o2 f8 o2 f8 o3 f8 o2 f8 o2 f8 o2 f8 o3 f8 | o2 e8 o2 e8 o2 e8 o3 e8 o2 a8 o2 a8 o2 a8 o3 a8 | o2 d8 o2 d8 o2 d8 o3 d8 o2 e-8 o2 e-8 o2 e-8 o3 e-8 | o2 e8 o2 e8 o2 e8 o3 e8 o2 a8 o2 a8 o2 a8 o3 a8 | o2 f8 o2 f8 o2 f8 o3 f8 o2 f8 o2 f8 o2 f8 o3 f8 | o2 a-8 o2 a-8 o2 a-8 o3 a-8 o2 a8 o2 a8 o2 a8 o3 a8 | o2 d8 o2 a8 o2 e8 o2 b8 o2 f8 o3 c8 o2 g8 o3 d8 | o2 a-4 o2 b-4 o2 c4 o2 c+4 | ',
            noi='c.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.h.o.........c...c...c.......',
            dmc='k...s..k..k.s...k...s..kk.k.s.k.k...s..k..k.s...k...s..kk.k.s.k.k...s..k..k.s...k...s..kk.k.s.k.k..k..s.ssttmmllk...k...k.s.....',
        ),
        'S9_S2b': dict(
            bars=8,
            transpose=1,
            key=['@vox q7 o4a8 o5c8 o5e8. o5d8. o5c8 o4b8 o5c8 o5d8 o4b8 o4g8. o5c+4^16 o4a8 r8 q8 ~o5d2^8 q7 o4a8 o5c8 o5d+8 o5e4 r8 o5e16 o5f8. o5g8 o5e4 o5f8 o5f8 o5d8. o5f8. o5e8 o5d8 o4b8 o5e8 o5e8 o5c8. o5e8. o5d8 o5c8 o4a8 o4f8 o4a8 o5d8. o5d+4^16 o4b4 q8 ~o5c2 r2 ', '@vox25 q7 o4f8 o4a8 o5c8. o4b8. o4a8 o4g8 o4a8 o4b8 o4g8 o4e8. o4a4^16 o4e8 r8 q8 ~o4a2^8 q7 o4f+8 o4a8 o5c8 o5c4 r2. o5d8 o5d8 o4a8. o5d8. o5c8 o4b8 o4g8 o5c8 o5c8 o4g8. o5c8. o4b8 o4a8 o4e8 o4d8 o4f8 o4a8. o4b4^16 o4g4 q8 ~o4g2 r2 ', 'S4 r2. r1 r1 r1 r1 r1 r1 r1 '],
            p1b='@cut l8 q5 o4 a8 r4 o4 a8 o5 d8 r4 o5 d8 | o5 d8 o5 d8 o5 d8 o5 d8 o5 c+8 o5 c+8 o5 c+8 o5 c+8 | o5 c8 r4 o5 c8 o5 c8 r4 o5 c8 | o5 d8 o5 d8 o5 d8 o5 d8 o5 c+8 o5 c+8 o5 c+8 o5 c+8 | o5 c8 o5 c8 o5 c8 o5 c8 o4 b8 o4 b8 o4 b8 o4 b8 | o5 d8 o5 d8 o5 d8 o5 d8 o4 g8 o4 g8 o4 g8 o4 g8 | o5 c2 o4 b2 | o4 g4 r4 r2 | ',
            p1a='@pad25 l8 q8 o4 a2 o5 d2 | o5 d2 o5 c+2 | o5 c2 o5 c2 | o5 d2 o5 c+2 | o5 c2 o4 b2 | o5 d2 o4 g2 | o5 c2 o4 b2 | o4 g2 r2 | ',
            tri='@tri l8 q7 o2 f8 o2 f8 o2 f8 o3 f8 o2 f8 o2 f8 o2 f8 o3 f8 | o2 e8 o2 e8 o2 e8 o3 e8 o2 a8 o2 a8 o2 a8 o3 a8 | o2 d8 o2 d8 o2 d8 o3 d8 o2 e-8 o2 e-8 o2 e-8 o3 e-8 | o2 e8 o2 e8 o2 e8 o3 e8 o2 a8 o2 a8 o2 a8 o3 a8 | o2 d8 o2 a8 o3 d8 o2 a8 o2 g8 o3 d8 o3 g8 o3 d8 | o2 e8 o2 b8 o3 e8 o2 b8 o2 a8 o3 e8 o3 a8 o3 e8 | o2 d8 o2 d8 o2 d8 o3 d8 o2 c+8 o2 c+8 o2 c+8 o3 c+8 | o2 c4 r4 r2 | ',
            noi='c.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.RRRRh.h.h.h.........c...............',
            dmc='k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k...s..k..k.s...k..k..s.k.s.tmllk.s.............',
        ),
        'S10_out': dict(
            bars=4,
            transpose=1,
            key=['@brass q7 o4e8. o4g8. o5c8 r8 o4b8 o4g+4 o4g8. o5c8. o5e8 r8 o5d8 o4a+4 o4g8. o4b8. o5e8 o5d16 r16 o5f8 o5g16 r8. @strpad q8 ~o5e1 ', '@brass q7 o4c8. o4e8. o4a8 r8 o4g+8 o4e4 o4e8. o4g8. o5c8 r8 o4a+8 o4g4 o4e8. o4g8. o4b8 o4b16 r16 o5d8 o5d16 r8. @strpad q8 !o5c1 ', 'S4 r2. r1 r1 r1 '],
            p1b='@cut l8 q5 o4 a8. o4 a8. o4 a8 r8 o5 d8 o5 d4 | o4 g8. o4 g8. o4 g8 r8 o4 b-8 o4 b-4 | o5 d8. o5 d8. o5 d8 o5 c16 r16 o5 c8 o4 b16 r16 r8 | o4 g1 | ',
            p1a='@pad25 l8 q8 o4 a2 o5 d2 | o4 g2 o4 b-4 o4 b-4 | o5 d2 o5 c4 o4 b4 | o4 g1 | ',
            tri='@tri l8 q7 o2 f8. o2 f8. o2 f8 r8 o2 e8 o2 e4 | o2 a8. o2 a8. o2 a8 r8 o2 g8 o2 c4 | o2 e8. o2 e8. o2 e8 o2 f16 r16 o2 f8 o2 g16 r16 r8 | o2 c1 | ',
            noi='c.....c....ih...c.....c....ih...c.....c...c.c...c...............',
            dmc='k..k..k...k.s...k..k..k...k.s...k..k..k.s.s.s.mlk...............',
        ),
    })
