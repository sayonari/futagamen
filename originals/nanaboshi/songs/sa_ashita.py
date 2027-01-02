# ASHITA WA SKIP（自作曲）．作曲用の譜面から，このゲームの声部へ置き換えて書き出したもの
# 声部の置き換え: 歌とハモリ = キー音，白玉・合いの手 = 自動で鳴るキー音，内声の上 = 伴奏パルス，内声の下とパルス2の刻み = 捨てた（7 セクション分・0 音）
# ---------------------------------------------------------------- 譜面（書き方は tools/songc.py の頭．1=左 2=下 3=B 4=A）
# スキップの曲．「ター・タ｜ター」を左足・左足・右足のつもりで 2 1 2 | 34 と踏む．Aメロは裏から入って 1 2 3 2 1 と跳ねて戻る
_S = ["2 1 2 34 2", "34 2 1 2 3", "24 1 2 34 3", "24 3 2", "3 1 3 24 3", "2 3 2 3 24", "1 3 4 2 3", "24 24 13 4"]
_Sn = ["@4,6,8*,14", "@0,4,8,14", "@0,4,8*,14", "@0,4,6", "@0,4,8,14", "@0,4,8,12*", "@0,4,8,14", "@0*,4,8"]
_Se = ["@8", "@0,4,8", "@0,4,8", "@0,6", "@0,4,8", "@0,4,8,12", "@0,4,8", "@0,4,8"]
def _j(a): return ' | '.join(a)
CHART = {
    'S0_S0': (_j(_Se[:7] + ["@0,4"]), _j(_Sn), _j(_S)),
    'S1_A': ("@6,12 | @2,6,12 | @2,6,12 | @0,4 | @2,6,12 | @2,6,12 | @0,4,8,12 | @0,4,8",
             "@4,6,10,12 | @2,6,10,12 | @2,6,10,12 | @0,4,6 | @2,6,10,12 | @2,6,10,12 | @0,4,8,12 | @0,4,8",
             "1 2 3 2 1 | 1 2 4 3 2 | 1 2 4 3 2 | 3 2 1 | 1 2 4 3 2 | 3 4 3 2 1 | 1 3 1 2 3 | 3 4 3 4"),
    'S2_B': ("@8,12 | @0,4,8,12 | @0,4,8,12 | @0,4,8", "@4,6,8,12 | @0,4,8,10,12 | @0,4,8,12 | @0,4,8", "2 4 3 2 1 2 | 2 3 4 3 2 1 | 4 2 1 3 3 2 | 4 3 2 3"),
    'S3_S': (_j(_Se), _j(_Sn), _j(_S)),
    'S4_inter': ("@0,4,8,12 | @0,6,12 | @0,4,8,12 | @0,8", "@4,8,12 | @0,4,6,10 | @0,4,8*,12 | @0,8", "2 1 3 1 2 13 | 2 3 24 3 1 | 2 3 2 34 13 | 4 12"),
    'S5_S2': (_j(_Se[:7] + ["@0,4"]), _j(_Sn), _j(_S)),
    'S6_out': ("@0,4,8", "@0,4,8", "12 12 3 4"),
}

SONG = dict(
    chart=CHART,
    parts=[('はじめ', 8), ('Aメロ', 8), ('Bメロ', 4), ('サビ', 8), ('間奏', 4), ('大サビ', 8), ('おわり', 1)],      # 七つの区間：名前と小節数（4拍で1）
    sparkle=dict(inst='pluck', pat=[3, 2, 1, 2], div=24, low=74), pad='strpad', hat=3,
    title='ASHITA WA SKIP', bpm=150, stage=4, kit='lab', dmc_kit='band',
    swing=0.66, swing_unit=8,
    seq='S0_S0 S1_A S2_B S3_S S4_inter S5_S2 S6_out',
    sections={
        'S0_S0': dict(
            bars=8,
            steps=8,
            transpose=2,
            key=['@vox25 q6 o4g4 o4e8 o4g8 o5c4. o4a8 o5d4 o4a8 o4f8 o4g4. o4b8 o4b4 o4g8 o4b8 o5e4. o5c+8 o5d4 o5c8 q8 ~o4b2^8 q6 o4g4 o4e8 o4g8 o5c4. o4a+8 o4a4 o5c8 o4a8 o5c4 o5d+4 o4g4 o5c8 o5e8 o4a4. o5c+8 o5d8 o5d8 o4b4 q8 ~o5c2 ', '@cho q6 o4e4 o4c8 o4e8 o4a4. o4e8 o4a4 o4f8 o4d8 o4d4. o4g8 o4g4 o4e8 o4g8 o5c+4. o4a8 o4f4 o4a8 q8 ~o4g2^8 q6 o4e4 o4c8 o4e8 o4g4. o4g8 o4f4 o4a8 o4f8 o4a4 o5c4 o4e4 o4g8 o5c8 o4e4. o4a8 o4a8 o4a8 o4g4 q8 ~o4e2 ', 'S4 r2. r1 r1 r1 r1 r1 r1 r1 '],
            p1b='@cut l8 q5 r8 o4 g8 r8 o4 g8 r8 o4 g8 r8 o4 g8 | r8 o5 c8 r8 o5 c8 r8 o4 b8 r8 o4 b8 | r8 o5 d8 r8 o5 d8 r8 o5 c+8 r8 o5 c+8 | r8 o5 c8 r8 o5 c8 r8 o4 b8 r8 o4 b8 | r8 o4 g8 r8 o4 g8 r8 o4 b-8 r8 o4 b-8 | r8 o5 c8 r8 o5 c8 r8 o5 e-8 r8 o5 e-8 | r8 o4 g8 r8 o4 g8 r8 o5 c+8 r8 o5 c+8 | o5 c4 o4 b4 o4 g2 | ',
            p1a='@pad25 l8 q8 o4 g2 o4 g2 | o5 c2 o4 b2 | o5 d2 o5 c+2 | o5 c2 o4 b2 | o4 g2 o4 b-2 | o5 c2 o5 e-2 | o4 g2 o5 c+2 | o5 c4 o4 b4 o4 g2 | ',
            tri='@tri l8 q7 o2 c4 o2 c8 o2 c8 o2 a4 o2 a8 o2 a8 | o2 d4 o2 d8 o2 d8 o2 g4 o2 g8 o2 g8 | o2 e4 o2 e8 o2 e8 o2 a4 o2 a8 o2 a8 | o2 d4 o2 d8 o2 d8 o2 g4 o2 g8 o2 g8 | o2 c4 o2 c8 o2 c8 o2 c4 o2 c8 o2 c8 | o2 f4 o2 f8 o2 f8 o2 f+4 o2 f+8 o2 f+8 | o2 g4 o2 g8 o2 g8 o2 a4 o2 a8 o2 a8 | o2 d4 o2 g4 o2 c2 | ',
            noi='chShhhSohhShhhSohhShhhSohhShhhSohhShhhSohhShhhSohhShhhSoc.S.c...',
            dmc='k.s.kks.k.s.k.skk.s.kks.k.s.k.skk.s.kks.k.s.k.skk.s.kks.k.k.k.tl',
        ),
        'S1_A': dict(
            bars=8,
            steps=8,
            transpose=-2,
            key=['r8 @vox25 q6 o4e8 o4e8 o4g4 o4e8 o4d4 r8 o4f8 o4f8 o4a4 o4g8 o4f4 r8 o4g8 o4g8 o5c4 o4a8 o4g4 o4a4 o4f8 o4d4. r4. o4g+8 o4b8 o5d4 o5c8 o4a4 r8 o4a8 o5c8 o4a4 o4g+8 o4f4 o4g4 o5c8 o4g8 o4a4 o5c4 o5d4 o5d8 o5d8 o5d4 r4 ', 'S4 r2. r1 r1 r1 r1 r1 r1 r1 '],
            p1b='@cut l8 q5 r8 o4 g8 r8 o4 g8 r8 o5 d8 r8 o5 d8 | r8 o5 c8 r8 o5 c8 r8 o4 b8 r8 o4 b8 | r8 o4 g8 r8 o4 g8 r8 o4 g8 r8 o4 g8 | r8 o5 c8 r8 o5 c8 r8 o4 b8 r8 o4 b8 | r8 o5 d8 r8 o5 d8 r8 o4 g8 r8 o4 g8 | r8 o5 c8 r8 o5 c8 r8 o5 d8 r8 o5 d8 | r8 o4 g8 r8 o4 g8 r8 o4 g8 r8 o4 g8 | o5 c2 o4 b4 r4 | ',
            p1a='@pad25 l8 q8 o4 g2 o5 d2 | o5 c2 o4 b2 | o4 g2 o4 g2 | o5 c2 o4 b2 | o5 d2 o4 g2 | o5 c2 o5 d2 | o4 g2 o4 g2 | o5 c2 o4 b4 r4 | ',
            tri='@tri l8 q7 o2 c4. o2 c8 o2 e4. o2 e8 | o2 f4. o2 f8 o2 g4. o2 g8 | o2 c4. o2 c8 o2 a4. o2 a8 | o2 d4. o2 d8 o2 g4. o2 g8 | o2 e4. o2 e8 o2 a4. o2 a8 | o2 f4. o2 f8 o2 f4. o2 f8 | o2 g4. o2 g8 o2 a4. o2 a8 | o2 d2 o2 g4 r4 | ',
            noi='hixihixihixihixihixihixihixihixihixihixihixihixihixihixic.x.RRRR',
            dmc='k...k.k.k..kk...k...k.k.k..kk...k...k.k.k..kk...k...k.k.k.k.s.ml',
        ),
        'S2_B': dict(
            bars=4,
            steps=8,
            transpose=-2,
            key=['@vox25 q6 o4a4 o5c8 o4b8 o4a8 o4g8 o4a4 o4g4 o4b8 o5e8 o5e8 o5c+8 o4a4 o5d4 o4a8 o4f8 o4g+8 o5c8 o4g+4 o5d4 o5c8 o4a8 o4b4 r4 ', '@strpad q8 !o4a2 !o4b2 !o4b2 !o5c+2 !o5d2 !o5c2 !o4a2 !o4g4 r4 ', 'S4 r2. r1 r1 r1 '],
            p1b='@ep l8 q8 o4 a2 o4 b2 | o5 d2 o5 c+2 | o5 c2 o5 d2 | o5 c2 o4 a4 r4 | ',
            p1a='@pad25 l8 q8 o4 a2 o4 b2 | o5 d2 o5 c+2 | o5 c2 o5 d2 | o5 c2 o4 a4 r4 | ',
            tri='@tri l8 q7 o2 f2 o2 g2 | o2 e2 o2 a2 | o2 d2 o2 f2 | o2 g2 o2 b4 r4 | ',
            noi='r.r.r.rgr.r.r.rgr.r.r.rgc...c...',
            dmc='k..ts.mlk..ts.mlk.k.k.kkk...s...',
        ),
        'S3_S': dict(
            bars=8,
            steps=8,
            transpose=2,
            key=['@vox25 q6 o4g4 o4e8 o4g8 o5c4. o4a8 o5d4 o4a8 o4f8 o4g4. o4b8 o4b4 o4g8 o4b8 o5e4. o5c+8 o5d4 o5c8 q8 ~o4b2^8 q6 o4g4 o4e8 o4g8 o5c4. o4a+8 o4a4 o5c8 o4a8 o5c4 o5d+4 o4g4 o5c8 o5e8 o4a4. o5c+8 o5d8 o5d8 o4b4 q8 ~o5c2 ', '@cho q6 o4e4 o4c8 o4e8 o4a4. o4e8 o4a4 o4f8 o4d8 o4d4. o4g8 o4g4 o4e8 o4g8 o5c+4. o4a8 o4f4 o4a8 q8 ~o4g2^8 q6 o4e4 o4c8 o4e8 o4g4. o4g8 o4f4 o4a8 o4f8 o4a4 o5c4 o4e4 o4g8 o5c8 o4e4. o4a8 o4a8 o4a8 o4g4 q8 ~o4e2 ', 'S4 r2. r1 r1 r1 r1 r1 r1 r1 '],
            p1b='@cut l8 q5 r8 o4 g8 r8 o4 g8 r8 o4 g8 r8 o4 g8 | r8 o5 c8 r8 o5 c8 r8 o4 b8 r8 o4 b8 | r8 o5 d8 r8 o5 d8 r8 o5 c+8 r8 o5 c+8 | r8 o5 c8 r8 o5 c8 r8 o4 b8 r8 o4 b8 | r8 o4 g8 r8 o4 g8 r8 o4 b-8 r8 o4 b-8 | r8 o5 c8 r8 o5 c8 r8 o5 e-8 r8 o5 e-8 | r8 o4 g8 r8 o4 g8 r8 o5 c+8 r8 o5 c+8 | o5 c4 o4 b4 o4 g2 | ',
            p1a='@pad25 l8 q8 o4 g2 o4 g2 | o5 c2 o4 b2 | o5 d2 o5 c+2 | o5 c2 o4 b2 | o4 g2 o4 b-2 | o5 c2 o5 e-2 | o4 g2 o5 c+2 | o5 c4 o4 b4 o4 g2 | ',
            tri='@tri l8 q7 o2 c4 o2 c8 o2 c8 o2 a4 o2 a8 o2 a8 | o2 d4 o2 d8 o2 d8 o2 g4 o2 g8 o2 g8 | o2 e4 o2 e8 o2 e8 o2 a4 o2 a8 o2 a8 | o2 d4 o2 d8 o2 d8 o2 g4 o2 g8 o2 g8 | o2 c4 o2 c8 o2 c8 o2 c4 o2 c8 o2 c8 | o2 f4 o2 f8 o2 f8 o2 f+4 o2 f+8 o2 f+8 | o2 g4 o2 g8 o2 g8 o2 a4 o2 a8 o2 a8 | o2 d4 o2 g4 o2 c2 | ',
            noi='chShhhSohhShhhSohhShhhSohhShhhSohhShhhSohhShhhSohhShhhSoc.S.c...',
            dmc='k.s.kks.k.s.k.skk.s.kks.k.s.k.skk.s.kks.k.s.k.skk.s.kks.k.k.k.tl',
        ),
        'S4_inter': dict(
            bars=4,
            steps=8,
            transpose=2,
            key=['@brass q6 o5c4 o4b8 o5c4 o4b8 o4g+4 o4a4 o5c8 o5e4 o5d8 o4a+4 o4a4 o5c8 o4a8 o5d+4 o5c4 q8 ~o5d2 q6 o4b4 r4 ', '@brass q6 o4g4 o4g8 o4g8 o4g+4 o4e4 o4e4 o4a8 o5c4 o4a+8 o4g4 o4f4 o4a8 o4f8 o4a4 o4a4 q8 ~o4a2 q6 o4g4 r4 ', 'S4 r2. r1 r1 r1 '],
            p1b='@cut l8 q5 o4 g8 r4 o4 g8 o5 d8 r4 o5 d8 | o4 g8 r4 o4 g8 o4 b-8 r4 o4 b-8 | o5 c8 r4 o5 c8 o5 e-8 r4 o5 e-8 | o5 c8 r4 o5 c8 o4 b8 r4 o4 b8 | ',
            p1a='@pad25 l8 q8 o4 g2 o5 d2 | o4 g2 o4 b-2 | o5 c2 o5 e-2 | o5 c2 o4 b2 | ',
            tri='@tri l8 q7 o2 c8 o2 g8 o3 c8 o2 g8 o2 e8 o2 b8 o3 e8 o2 b8 | o2 a8 o3 e8 o3 a8 o3 e8 o2 c8 o2 g8 o3 c8 o2 g8 | o2 f8 o3 c8 o3 f8 o3 c8 o2 f+8 o3 c+8 o3 f+8 o3 c+8 | o2 g8 o3 d8 o3 g8 o3 d8 o2 g8 o3 d8 o3 g8 o3 d8 | ',
            noi='hhShhhSohhShhhSohhShhhSohhShRRRR',
            dmc='k.s.kks.k.s.kks.k.s.kks.k.s.sstl',
        ),
        'S5_S2': dict(
            bars=8,
            steps=8,
            transpose=2,
            key=['@vox25 q6 o4g4 o4e8 o4g8 o5c4. o4a8 o5d4 o4a8 o4f8 o4g4. o4b8 o4b4 o4g8 o4b8 o5e4. o5c+8 o5d4 o5c8 q8 ~o4b2^8 q6 o4g4 o4e8 o4g8 o5c4. o4a+8 o4a4 o5c8 o4a8 o5c4 o5d+4 o4g4 o5c8 o5e8 o4a4. o5c+8 o5d8 o5d8 o4b4 q8 ~o5c2 ', '@cho q6 o4e4 o4c8 o4e8 o4a4. o4e8 o4a4 o4f8 o4d8 o4d4. o4g8 o4g4 o4e8 o4g8 o5c+4. o4a8 o4f4 o4a8 q8 ~o4g2^8 q6 o4e4 o4c8 o4e8 o4g4. o4g8 o4f4 o4a8 o4f8 o4a4 o5c4 o4e4 o4g8 o5c8 o4e4. o4a8 o4a8 o4a8 o4g4 q8 ~o4e2 ', 'S4 r2. r1 r1 r1 r1 r1 r1 r1 '],
            p1b='@cut l8 q5 o4 g8 o4 g8 o4 g8 o4 g8 o4 g8 o4 g8 o4 g8 o4 g8 | o5 c8 o5 c8 o5 c8 o5 c8 o4 b8 o4 b8 o4 b8 o4 b8 | o5 d8 o5 d8 o5 d8 o5 d8 o5 c+8 o5 c+8 o5 c+8 o5 c+8 | o5 c8 o5 c8 o5 c8 o5 c8 o4 b8 o4 b8 o4 b8 o4 b8 | o4 g8 o4 g8 o4 g8 o4 g8 o4 b-8 o4 b-8 o4 b-8 o4 b-8 | o5 c8 o5 c8 o5 c8 o5 c8 o5 e-8 o5 e-8 o5 e-8 o5 e-8 | o4 g8 o4 g8 o4 g8 o4 g8 o5 c+8 o5 c+8 o5 c+8 o5 c+8 | o5 c4 o4 b4 o4 g2 | ',
            p1a='@pad25 l8 q8 o4 g2 o4 g2 | o5 c2 o4 b2 | o5 d2 o5 c+2 | o5 c2 o4 b2 | o4 g2 o4 b-2 | o5 c2 o5 e-2 | o4 g2 o5 c+2 | o5 c4 o4 b4 o4 g2 | ',
            tri='@tri l8 q7 o2 c8 o2 c8 o2 c8 o3 c8 o2 a8 o2 a8 o2 a8 o3 a8 | o2 d8 o2 d8 o2 d8 o3 d8 o2 g8 o2 g8 o2 g8 o3 g8 | o2 e8 o2 e8 o2 e8 o3 e8 o2 a8 o2 a8 o2 a8 o3 a8 | o2 d8 o2 d8 o2 d8 o3 d8 o2 g8 o2 g8 o2 g8 o3 g8 | o2 c8 o2 c8 o2 c8 o3 c8 o2 c8 o2 c8 o2 c8 o3 c8 | o2 f8 o2 f8 o2 f8 o3 f8 o2 f+8 o2 f+8 o2 f+8 o3 f+8 | o2 g8 o2 g8 o2 g8 o3 g8 o2 a8 o2 a8 o2 a8 o3 a8 | o2 d4 o2 g4 o2 c2 | ',
            noi='chShhhSohhShhhSohhShhhSohhShhhSohhShhhSohhShhhSohhShhhSoc.S.c...',
            dmc='k.s.kks.k.s.k.skk.s.kks.k.s.k.skk.s.kks.k.s.k.skk.s.kks.k.k.k.tl',
        ),
        'S6_out': dict(
            bars=1,
            steps=8,
            transpose=2,
            key=['@vox25 q6 o5d8 o5d8 o4b4 q8 ~o5c2 ', '@cho q6 o4a8 o4a8 o4g4 q8 ~o4e2 '],
            p1b='@cut l8 q5 o5 c4 o5 d4 o4 g2 | ',
            p1a='@pad25 l8 q8 o5 c4 o5 d4 o4 g2 | ',
            tri='@tri l8 q7 o2 f4 o2 g4 o2 c2 | ',
            noi='c.c.c...',
            dmc='k.k.k.sl',
        ),
    })
