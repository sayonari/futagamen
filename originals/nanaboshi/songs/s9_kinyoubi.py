# KINYOUBI LAYER（自作曲）．作曲用の譜面から，このゲームの声部へ置き換えて書き出したもの
# 声部の置き換え: 歌とハモリ = キー音，白玉・合いの手 = 自動で鳴るキー音，内声の上 = 伴奏パルス，内声の下とパルス2の刻み = 捨てた（9 セクション分・0 音）
# ---------------------------------------------------------------- 譜面（書き方は tools/songc.py の頭．1=左 2=下 3=B 4=A）
# 金曜の夜のミドルテンポ．付点8分のもたれ（0 3 6 と 8 11）を右から左への下り坂で弾く．伸ばす音を反対の手で支えて，片手ずつゆっくり入れ替える
_I = ("@0,6,11 | @0,8", "@0,3,6,8,11 | @0,3,6,8", "13 2 4 3 12 | 34 3 24 1")
_S = ["4 12 13", "13 24 3 12", "1 2 4 3 1 3", "24 3 1", "34 2 1 12 3 4", "34 13 12 24", "24 13 12 24", "13"]
_Sn = ["@0,12", "@0,6,8,12", "@0,3,8,11", "@0,6,8", "@0,3,8,11", "@0,6,8,14", "@0,6,8,14", "@0"]
_Se = ["@0,12", "@0,6,12", "@0,8", "@0,8", "@0,8", "@0,8", "@0,8", "@0"]
def _j(a): return ' | '.join(a)
_A = ["4 4 3 2 1 3", "2 3 2 3 1 4", "2 3 2 1 3 4", "4 2", "4 4 3 2 1 3", "2 3 2 3 1 2", "3 4 3 2 2 4", "3 1 4"]
_An = ["@0,3,6,8,11", "@0,3,6,8,11", "@0,3,6,8,11", "@0,6", "@0,3,6,8,11", "@0,3,6,8,11", "@0,3,6,8,11", "@0,6,8"]
_Ae = ["@0,6,11", "@0,6,11", "@0,6,11", "@0,6", "@0,6,11", "@0,6,11", "@0,6,11", "@0,8"]
_B = ("@6,12 | @0,4,8 | @0,8 | @0,8", "@4,6,8,12,14 | @0,4,6,8 | @0,6,8,14 | @0,8", "1 1 3 1 2 2 4 2 | 3 3 4 3 2 | 4 3 2 1 | 4 2")
CHART = {
    'S0_kime': _I,
    'S1_A': (_j(_Ae), _j(_An), _j(_A)),
    'S2_B': _B,
    'S3_S': (_j(_Se), _j(_Sn), _j(_S)),
    'S4_inter': _I,
    'S5_A2': (_j([_Ae[0]] + _Ae[5:]), _j([_An[0]] + _An[5:]), _j([_A[0]] + _A[5:])),
    'S6_B2': _B,
    'S7_S2': (_j(_Se), _j(_Sn), _j(_S)),
    'S8_out': ("@0,6,11 | @0,6 | @0", "@0,3,6,8,11 | @0,3,6,8 | @0", "13 2 4 3 12 | 34 3 24 1 | 24"),
}

SONG = dict(
    chart=CHART,
    parts=[('Aメロ', 10), ('Bメロ', 4), ('サビ', 8), ('Aメロ2', 6), ('Bメロ2', 4), ('大サビ', 8), ('おわり', 3)],      # 七つの区間：名前と小節数（4拍で1）
    sparkle=dict(inst='piano', pat=[0, 1, 2, 3], div=24, low=72), pad='strpad', hat=3,
    title='KINYOUBI LAYER', bpm=128, stage=0, kit='lab', dmc_kit='band',
    max_silence=0.5,          # キメのあとの全休止（意図した無音）の長さの上限（秒）
    seq='S0_kime S1_A S2_B S3_S S4_inter S5_A2 S6_B2 S7_S2 S8_out',
    sections={
        'S0_kime': dict(
            bars=2,
            key=['@brass q7 o4a8. o5c8. o5e8 o5d8. o4b4^16 o5f8. o5e8. o5d8 q8 ~o4b2 ', '@brass q7 o4e8. o4a8. o5c8 o4b8. o4g4^16 o5d8. o5c8. o4a8 q8 ~o4g2 '],
            p1b='@cut l8 q5 o4 a8. o4 a16 ^8 o4 a8 o5 d8. o5 d16 ^4 | o5 c8. o5 c16 ^8 o5 c8 o4 b2 | ',
            p1a='@pad25 l8 q8 o4 a2 o5 d2 | o5 c2 o4 b2 | ',
            tri='@tri l8 q7 o2 f8. o2 f16 ^8 o2 f8 o2 e8. o2 e16 ^4 | o2 d8. o2 d16 ^8 o2 d8 o2 g2 | ',
            noi='c..c..h.c..c....c..c..h.c...RRRR',
            dmc='k..k....k..s....k..k....k.s.tmtl',
        ),
        'S1_A': dict(
            bars=8,
            key=['@vox q7 o4e8 o4g16 o4e8. o4d8 o4c8. o4e4^16 o4f8 o4a16 o4f8. o4a8 o4d8. o4b4^16 o4g8 o4b16 o4g8. o4e8 o4a8. o5c+4^16 o5d4. q8 ~o5c2^8 q7 o4e8 o4g16 o4e8. o4d8 o4c8. o4e4^16 o4f8 o4a16 o4f8. o4a8 o4d8. o4g4^16 o4a8 o5c16 o4a8. o4g8 o4g+8. o5c4^16 o4b4. o4g8 o5c4 r4 ', '@strpad q8 !o4g1 !o4f1 !o4g2 !o4g2 !o4a1 !o4g1 !o4f1 !o4a2 !o4g+2 !o4g2 !o4e2 ', 'S4 r2. r1 r1 r1 r1 r1 r1 r1 '],
            p1b='@ep l8 q8 o4 b4. o4 b8 o4 g4. o4 g8 | o5 c4. o5 c8 o4 b4. o4 b8 | o5 d4. o5 d8 o5 c+4. o5 c+8 | o5 c4. o5 c8 o5 c4. o5 c8 | o4 b4. o4 b8 o4 g4. o4 g8 | o5 c4. o5 c8 o4 b4. o4 b8 | o4 a4. o4 a8 o5 d4. o5 d8 | o5 d4. o5 d8 o4 g4. o4 g8 | ',
            p1a='@pad25 l8 q8 o4 b2 o4 g2 | o5 c2 o4 b2 | o5 d2 o5 c+2 | o5 c2 o5 c2 | o4 b2 o4 g2 | o5 c2 o4 b2 | o4 a2 o5 d2 | o5 d2 o4 g2 | ',
            tri='@tri l8 q7 o2 c8. o2 c8. o2 c8 o2 a8. o2 a8. o2 a8 | o2 d8. o2 d8. o2 d8 o2 g8. o2 g8. o2 g8 | o2 e8. o2 e8. o2 e8 o2 a8. o2 a8. o2 a8 | o2 d8. o2 d8. o2 d8 o2 g8. o2 g8. o2 g8 | o2 c8. o2 c8. o2 c8 o2 a8. o2 a8. o2 a8 | o2 d8. o2 d8. o2 d8 o2 g8. o2 g8. o2 g8 | o2 f8. o2 f8. o2 f8 o2 f8. o2 f8. o2 f8 | o2 e8. o2 e8. o2 e8 o2 a8. o2 a8. o2 a8 | ',
            noi='H.hih.hgH.hih.hoH.hih.hgH.hih.hoH.hih.hgH.hih.hoH.hih.hgH.hih.hoH.hih.hgH.hih.hoH.hih.hgH.hih.hoH.hih.hgH.hih.hoH.hih.hgH.h.c...',
            dmc='k.....k.s.k.....k..k....s....k..k.....k.s.k.....k..k....s....k..k.....k.s.k.....k..k....s....k..k.....k.s.k.....k..k....s.k.s.sl',
        ),
        'S2_B': dict(
            bars=4,
            key=['@vox q7 o4f8 o4f8 o4a8 o4f8 o4g8 o4g8 o4b8 o4g8 o4a8 o4a8 o5c8 o4a8 q8 ~o4b2 q7 o5e4. o5d8 o5c+4. o4a8 q8 ~o5d2 q7 o4a+4 r4 ', 'S4 r2. r1 r1 r1 '],
            p1b='@ep l8 q8 o5 c2 o5 d2 | o4 a2 o4 b2 | o5 d4 o5 d4 o5 c+4 o5 c+4 | o5 c2 o5 c+4 r4 | ',
            p1a='@pad25 l8 q8 o5 c2 o5 d2 | o4 a2 o4 b2 | o5 d2 o5 c+2 | o5 c2 o5 c+4 r4 | ',
            tri='@tri l8 q7 o2 d2 o2 e2 | o2 f2 o2 g2 | o2 e8 o2 b8 o3 e8 o2 b8 o2 a8 o3 e8 o3 a8 o3 e8 | o2 d2 o2 e-4 r4 | ',
            noi='r...r...r...r.g.r...r...r...r.g.r...r...r...r.g.c.......c.......',
            dmc='k...s...k.k.s...k...s...k.k.s...k...s...k.k.s...k.......k.s.....',
        ),
        'S3_S': dict(
            bars=8,
            transpose=3,
            key=['@vox q8 ~o5e2^8 q7 o5d8 o4b4 o5c4. o5e8 o5d4 o4a+4 o4a8 o5c16 o5e4^16 o5d8 o4b16 o5d4^16 o4b4. o4g8 q8 ~o4a2 q7 o5d8 o4a16 o4f4^16 o4g8 o4b16 o5d4^16 o5e4. o5d8 o5c+4. o5e8 o5d4. o5c8 o4b4. o5d8 q8 ~o5c2. r4 ', '@cho q8 ~o5c2^8 q7 o4b8 o4g+4 o4a4. o5c8 o4a+4 o4g4 r1 o4g4. o4e8 q8 ~o4e2 q7 o4a8 o4f16 o4d4^16 o4d8 o4g16 o4b4^16 o4g4. o4g8 o4a4. o5c+8 o4a4. o4a8 o4g4. o4b8 q8 ~o4e2. r4 ', 'S4 r2. r1 r1 r1 r1 r1 r1 r1 '],
            p1b='@cut l8 q5 o4 a8 r16 o4 a16 r8 o4 a8 o5 d8 r16 o5 d16 r8 o5 d8 | o4 g8 r16 o4 g16 r8 o4 g8 o4 b-16 r16 o4 b-8 o4 b-16 r16 o4 b-8 | o4 a8 r16 o4 a16 r8 o4 a8 o5 d8 r16 o5 d16 r8 o5 d8 | o5 d8 r16 o5 d16 r8 o5 d8 o4 g8 r16 o4 g16 r8 o4 g8 | o5 c8 r16 o5 c16 r8 o5 c8 o4 b8 r16 o4 b16 r8 o4 b8 | o4 b8 r16 o4 b16 r8 o4 b8 o5 c+8 r16 o5 c+16 r8 o5 c+8 | o5 c8 r16 o5 c16 r8 o5 c8 o4 b8 r16 o4 b16 r8 o4 b8 | o4 g8 r16 o4 g16 r8 o4 g8 r16 o4 g16 o4 g8 r8 o4 g8 | ',
            p1a='@pad25 l8 q8 o4 a2 o5 d2 | o4 g2 o4 b-4 o4 b-4 | o4 a2 o5 d2 | o5 d2 o4 g2 | o5 c2 o4 b2 | o4 b2 o5 c+2 | o5 c2 o4 b2 | o4 g1 | ',
            tri='@tri l8 q7 o2 f8 o3 c8 o3 f8 o3 c8 o2 e8 o2 b8 o3 e8 o2 b8 | o2 a8. o2 a8. o2 a8 o2 g8 o2 g8 o2 c8 o2 c8 | o2 f8 o3 c8 o3 f8 o3 c8 o2 f8 o3 c8 o3 f8 o3 c8 | o2 e8. o2 e8. o2 e8 o2 a8. o2 a8. o2 a8 | o2 d8 o2 a8 o3 d8 o2 a8 o2 g8 o3 d8 o3 g8 o3 d8 | o2 c8. o2 c8. o2 c8 o2 a8. o2 a8. o2 a8 | o2 d8 o2 a8 o3 d8 o2 a8 o2 g8 o3 d8 o3 g8 o3 d8 | o2 c8. o2 c8. o2 c8 ^8 o2 c8 r8 o2 c8 | ',
            noi='c.hiH.hgH.hiH.hoH.hiH.hgH.hiH.hoH.hiH.hgH.hiH.hoH.hiH.hgH.hiH.hoH.hiH.hgH.hiH.hoH.hiH.hgH.hiH.hoH.hiH.hgH.hiH.hoH.hiH.hgc.......',
            dmc='k..ks.k...k.s..kk..ks..k.k..s...k..ks.k...k.s..kk..ks..k.k..s...k..ks.k...k.s..kk..ks..k.k..s...k..ks.k...k.s.tmk...s...k.ks.ll.',
        ),
        'S4_inter': dict(
            bars=2,
            key=['@brass q7 o4a8. o5c8. o5e8 o5d8. o4b4^16 o5f8. o5e8. o5d8 q8 ~o4b2 ', '@brass q7 o4e8. o4a8. o5c8 o4b8. o4g4^16 o5d8. o5c8. o4a8 q8 ~o4g2 '],
            p1b='@cut l8 q5 o4 a8. o4 a16 ^8 o4 a8 o5 d8. o5 d16 ^4 | o5 c8. o5 c16 ^8 o5 c8 o4 b2 | ',
            p1a='@pad25 l8 q8 o4 a2 o5 d2 | o5 c2 o4 b2 | ',
            tri='@tri l8 q7 o2 f8. o2 f16 ^8 o2 f8 o2 e8. o2 e16 ^4 | o2 d8. o2 d16 ^8 o2 d8 o2 g2 | ',
            noi='c..c..h.c..c....c..c..h.c...RRRR',
            dmc='k..k....k..s....k..k....k.s.tmtl',
        ),
        'S5_A2': dict(
            bars=4,
            key=['@vox q7 o4e8 o4g16 o4e8. o4d8 o4c8. o4e4^16 o4f8 o4a16 o4f8. o4a8 o4d8. o4g4^16 o4a8 o5c16 o4a8. o4g8 o4g+8. o5c4^16 o4b4. o4g8 o5c4 r4 ', '@strpad q8 !o4g1 !o4f1 !o4a2 !o4g+2 !o4g2 !o4e2 ', 'S4 r2. r1 r1 r1 '],
            p1b='@ep l8 q8 o4 b4. o4 b8 o4 g4. o4 g8 | o5 c4. o5 c8 o4 b4. o4 b8 | o4 a4. o4 a8 o5 d4. o5 d8 | o5 d4. o5 d8 o4 g4. o4 g8 | ',
            p1a='@pad25 l8 q8 o4 b2 o4 g2 | o5 c2 o4 b2 | o4 a2 o5 d2 | o5 d2 o4 g2 | ',
            tri='@tri l8 q7 o2 c8. o2 c8. o2 c8 o2 a8. o2 a8. o2 a8 | o2 d8. o2 d8. o2 d8 o2 g8. o2 g8. o2 g8 | o2 f8. o2 f8. o2 f8 o2 f8. o2 f8. o2 f8 | o2 e8. o2 e8. o2 e8 o2 a8. o2 a8. o2 a8 | ',
            noi='H.hih.hgH.hih.hoH.hih.hgH.hih.hoH.hih.hgH.hih.hoH.hih.hgH.h.c...',
            dmc='k.....k.s.k.....k..k....s....k..k.....k.s.k.....k..k....s.k.s.sl',
        ),
        'S6_B2': dict(
            bars=4,
            key=['@vox q7 o4f8 o4f8 o4a8 o4f8 o4g8 o4g8 o4b8 o4g8 o4a8 o4a8 o5c8 o4a8 q8 ~o4b2 q7 o5e4. o5d8 o5c+4. o4a8 q8 ~o5d2 q7 o4a+4 r4 ', 'S4 r2. r1 r1 r1 '],
            p1b='@ep l8 q8 o5 c2 o5 d2 | o4 a2 o4 b2 | o5 d4 o5 d4 o5 c+4 o5 c+4 | o5 c2 o5 c+4 r4 | ',
            p1a='@pad25 l8 q8 o5 c2 o5 d2 | o4 a2 o4 b2 | o5 d2 o5 c+2 | o5 c2 o5 c+4 r4 | ',
            tri='@tri l8 q7 o2 d2 o2 e2 | o2 f2 o2 g2 | o2 e8 o2 b8 o3 e8 o2 b8 o2 a8 o3 e8 o3 a8 o3 e8 | o2 d2 o2 e-4 r4 | ',
            noi='r...r...r...r.g.r...r...r...r.g.r...r...r...r.g.c.......c.......',
            dmc='k...s...k.k.s...k...s...k.k.s...k...s...k.k.s...k.......k.s.....',
        ),
        'S7_S2': dict(
            bars=8,
            transpose=3,
            key=['@vox q8 ~o5e2^8 q7 o5d8 o4b4 o5c4. o5e8 o5d4 o4a+4 o4a8 o5c16 o5e4^16 o5d8 o4b16 o5d4^16 o4b4. o4g8 q8 ~o4a2 q7 o5d8 o4a16 o4f4^16 o4g8 o4b16 o5d4^16 o5e4. o5d8 o5c+4. o5e8 o5d4. o5c8 o4b4. o5d8 q8 ~o5c2. r4 ', '@cho q8 ~o5c2^8 q7 o4b8 o4g+4 o4a4. o5c8 o4a+4 o4g4 r1 o4g4. o4e8 q8 ~o4e2 q7 o4a8 o4f16 o4d4^16 o4d8 o4g16 o4b4^16 o4g4. o4g8 o4a4. o5c+8 o4a4. o4a8 o4g4. o4b8 q8 ~o4e2. r4 ', 'S4 r2. r1 r1 r1 r1 r1 r1 r1 '],
            p1b='@cut l8 q5 o4 a8 r16 o4 a16 r8 o4 a8 o5 d8 r16 o5 d16 r8 o5 d8 | o4 g8 r16 o4 g16 r8 o4 g8 o4 b-16 r16 o4 b-8 o4 b-16 r16 o4 b-8 | o4 a8 r16 o4 a16 r8 o4 a8 o5 d8 r16 o5 d16 r8 o5 d8 | o5 d8 r16 o5 d16 r8 o5 d8 o4 g8 r16 o4 g16 r8 o4 g8 | o5 c8 r16 o5 c16 r8 o5 c8 o4 b8 r16 o4 b16 r8 o4 b8 | o4 b8 r16 o4 b16 r8 o4 b8 o5 c+8 r16 o5 c+16 r8 o5 c+8 | o5 c8 r16 o5 c16 r8 o5 c8 o4 b8 r16 o4 b16 r8 o4 b8 | o4 g8 r16 o4 g16 r8 o4 g8 r16 o4 g16 o4 g8 r8 o4 g8 | ',
            p1a='@pad25 l8 q8 o4 a2 o5 d2 | o4 g2 o4 b-4 o4 b-4 | o4 a2 o5 d2 | o5 d2 o4 g2 | o5 c2 o4 b2 | o4 b2 o5 c+2 | o5 c2 o4 b2 | o4 g1 | ',
            tri='@tri l8 q7 o2 f8 o3 c8 o3 f8 o3 c8 o2 e8 o2 b8 o3 e8 o2 b8 | o2 a8. o2 a8. o2 a8 o2 g8 o2 g8 o2 c8 o2 c8 | o2 f8 o3 c8 o3 f8 o3 c8 o2 f8 o3 c8 o3 f8 o3 c8 | o2 e8. o2 e8. o2 e8 o2 a8. o2 a8. o2 a8 | o2 d8 o2 a8 o3 d8 o2 a8 o2 g8 o3 d8 o3 g8 o3 d8 | o2 c8. o2 c8. o2 c8 o2 a8. o2 a8. o2 a8 | o2 d8 o2 a8 o3 d8 o2 a8 o2 g8 o3 d8 o3 g8 o3 d8 | o2 c8. o2 c8. o2 c8 ^8 o2 c8 r8 o2 c8 | ',
            noi='c.hiH.hgH.hiH.hoH.hiH.hgH.hiH.hoH.hiH.hgH.hiH.hoH.hiH.hgH.hiH.hoH.hiH.hgH.hiH.hoH.hiH.hgH.hiH.hoH.hiH.hgH.hiH.hoH.hiH.hgc.......',
            dmc='k..ks.k...k.s..kk..ks..k.k..s...k..ks.k...k.s..kk..ks..k.k..s...k..ks.k...k.s..kk..ks..k.k..s...k..ks.k...k.s.tmk...s...k.ks.ll.',
        ),
        'S8_out': dict(
            bars=3,
            transpose=3,
            key=['@brass q7 o4a8. o5c8. o5e8 o5d8. o4b4^16 o5f8. o5e8. o5d8 o4b4 r4 @vox q8 ~o5d1 ', '@brass q7 o4e8. o4a8. o5c8 o4b8. o4g4^16 o5d8. o5c8. o4a8 o4g4 r4 @cho q8 ~o4g1 '],
            p1b='@cut l8 q5 o4 a8. o4 a16 ^8 o4 a8 o5 d8. o5 d16 ^4 | o5 c8. o5 c16 ^8 o5 c8 o4 b4 r4 | o5 d1 | ',
            p1a='@pad25 l8 q8 o4 a2 o5 d2 | o5 c2 o4 b4 r4 | o5 d1 | ',
            tri='@tri l8 q7 o2 f8. o2 f16 ^8 o2 f8 o2 e8. o2 e16 ^4 | o2 d8. o2 d16 ^8 o2 d8 o2 g4 r4 | o2 c1 | ',
            noi='c..c..h.c..c....c..c..h.c.......c...............',
            dmc='k..k....k..s....k..k....k.s.....k...............',
        ),
    })
