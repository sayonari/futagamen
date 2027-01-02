# KIRAKIRA SEQ（自作曲）．作曲用の譜面から，このゲームの声部へ置き換えて書き出したもの
# 声部の置き換え: 歌とハモリ = キー音，白玉・合いの手 = 自動で鳴るキー音，内声の上 = 伴奏パルス，内声の下とパルス2の刻み = 捨てた（7 セクション分・0 音）
# ---------------------------------------------------------------- 譜面（書き方は tools/songc.py の頭．1=左 2=下 3=B 4=A）
# 同じ音の付点の連打（2・2・4 / 3・3・1）を1つの鍵で打つ，打ち込みの気持ちよさの曲．サビは 4 4 3 2 3 の細かい返し
_A = ["2 2 4 3 3 1", "1 1 2 1 3 4", "4 4 2 3 3 1", "2 4 3 2 1 3", "2 2 4 3 3 1", "1 1 2 1 3 4", "4 4 2 3 3 1", "2 1 3 2"]
_An = ["@3,6,8,11,14", "@0,3,6,8,12", "@0,3,6,8,11,14", "@0,4,8,10,12", "@0,3,6,8,11,14", "@0,3,6,8,12", "@0,3,6,8,11,14", "@0,6,8,14"]
_Ae = ["@6,11", "@0,6,12", "@0,6,11", "@0,4,8,12", "@0,6,11", "@0,6,12", "@0,6,11", "@0,8"]
def _j(a): return ' | '.join(a)
_Sn = ["@6,10,12", "@0,6,10,12", "@0,6,10,12", "@0,6,8", "@0,6,10,12", "@0,6,10,12", "@0,6,10,12", "@0"]
_Se = ["@6,12", "@0,6,12", "@0,6,12", "@0,8", "@0,6,12", "@0,6,12", "@0,6,12", "@0"]
CHART = {
    'S2_A': (_j(_Ae), _j(_An), _j(_A)),
    'S3_B': ("@8,12 | @0,4,8,12 | @0,4,8 | @0", "@4,8,10,12 | @0,4,8,10,12 | @0,2,4,8,14 | @0", "3 3 2 2 3 4 | 14 3 2 3 2 1 | 13 2 4 23 4 | 23"),
    'S4_S': (_j(_Se), _j(_Sn), "4 4 3 2 3 | 12 2 3 1 3 | 13 1 4 2 4 | 24 3 2 | 34 4 3 2 3 | 13 3 4 2 4 | 24 4 3 3 1 | 13"),
    'S5_S3': (_j(["@0,6,12"] + _Se[1:]), _j(_Sn), "4 4 3 2 3 | 12 2 3 1 3 | 13 1 4 2 4 | 24 3 2 | 34 4 3 2 3 | 13 3 4 2 4 | 24 4 3 2 1 | 13"),
    'S7_A2': (_j(_Ae[:4]), _j(_An[:4]), _j(_A[:4])),
    'S8_end': ("@0,6,12 | @0", "@0,6,10,12 | @0", "4 4 3 2 3 | 4"),
}

SONG = dict(
    chart=CHART,
    parts=[('はじめ', 6), ('Aメロ', 8), ('Bメロ', 4), ('サビ', 8), ('転調', 8), ('Aメロ2', 4.5), ('おわり', 2)],      # 七つの区間：名前と小節数（4拍で1）
    sparkle=dict(inst='glock', pat=[0, 2, 1, 3, 2, 1], div=24, low=77), pad='strpad', hat=3,
    title='KIRAKIRA SEQ', bpm=138, stage=3, kit='lab', dmc_kit='band',
    max_silence=1.0,          # キメのあとの全休止（意図した無音）の長さの上限（秒）
    seq='S0_kick S1_build S2_A S3_B S4_S S5_S3 S6_brk S7_A2 S8_end',
    sections={
        'S0_kick': dict(
            bars=2,
            noi='..............................RR',
            dmc='k...k...k...k...k...k...k...k...',
        ),
        'S1_build': dict(
            bars=4,
            key=['r1 r1 r1 r2 r8 @glock q8 !o5e16 !o5g16 !o6c8 !o6d8 ', 'S4 r2. r1 r1 r1 '],
            p1b='@cut l8 q5 r8 o4 a8 r8 o4 a8 r8 o5 d8 r8 o5 d8 | r8 o4 g8 r8 o4 g8 r8 o4 b-8 r8 o4 b-8 | r8 o4 a8 r8 o4 a8 r8 o5 d8 r8 o5 d8 | r8 o4 g8 r8 o4 g8 r8 o4 b-8 r8 o4 b-8 | ',
            p1a='@pad25 l8 q8 o4 a2 o5 d2 | o4 g2 o4 b-4 o4 b-4 | o4 a2 o5 d2 | o4 g2 o4 b-2 | ',
            tri='@tri l8 q7 o2 f4 o2 f8 o2 f8 o2 e4 o2 e8 o2 e8 | o2 a4 o2 a8 o2 a8 o2 g8 o2 g8 o2 c8 o2 c8 | o2 f4 o2 f8 o2 f8 o2 e4 o2 e8 o2 e8 | o2 a4 o2 a8 o2 a8 o2 c4 o2 c8 o2 c8 | ',
            noi='..o...o...o...o...o...o...o...o...o...o...o...o...o...o...o.RRRR',
            dmc='k...k...k...k...k...k...k...k...k...k...k...k...k...k...k...k.kk',
        ),
        'S2_A': dict(
            bars=8,
            key=['@pwm q7 o4a8. o4a8. o5c8 o4b8. o4b8. o4g+8 o4a8. o4a8. o5c8 o4a+8 o5d8 o5e4 o5e8. o5e8. o5c8 o5d8. o5d8. o4b8 o5c8 o5e8 o5d4 o4a8 o4g8 o4a+4 o4a8. o4a8. o5c8 o4b8. o4b8. o4g+8 o4a8. o4a8. o5c8 o4a+8 o5d8 o5e4 o5e8. o5e8. o5c8 o5d8. o5d8. o4b8 o5c4. o4a8 o5d4. o5f+8 ', 'S4 r2. r1 r1 r1 r1 r1 r1 r1 '],
            p1b='@cut l8 q5 r8 o4 a8 r8 o4 a8 r8 o5 d8 r8 o5 d8 | r8 o4 g8 r8 o4 g8 r8 o4 b-8 r8 o4 b-8 | r8 o4 a8 r8 o4 a8 r8 o5 d8 r8 o5 d8 | r8 o4 g8 r8 o4 g8 r8 o4 b-8 r8 o4 b-8 | r8 o4 a8 r8 o4 a8 r8 o5 d8 r8 o5 d8 | r8 o4 g8 r8 o4 g8 r8 o4 b-8 r8 o4 b-8 | r8 o4 a8 r8 o4 a8 r8 o5 d8 r8 o5 d8 | r8 o4 g8 r8 o4 g8 r8 o5 c8 r8 o5 c8 | ',
            p1a='@pad25 l8 q8 o4 a2 o5 d2 | o4 g2 o4 b-4 o4 b-4 | o4 a2 o5 d2 | o4 g2 o4 b-2 | o4 a2 o5 d2 | o4 g2 o4 b-4 o4 b-4 | o4 a2 o5 d2 | o4 g2 o5 c2 | ',
            tri='@tri l8 q7 o2 f8. o2 f8. o2 f8 o2 e8. o2 e8. o2 e8 | o2 a8. o2 a8. o2 a8 o2 g8 o2 g8 o2 c8 o2 c8 | o2 f8. o2 f8. o2 f8 o2 e8. o2 e8. o2 e8 | o2 a8. o2 a8. o2 a8 o2 c8. o2 c8. o2 c8 | o2 f8. o2 f8. o2 f8 o2 e8. o2 e8. o2 e8 | o2 a8. o2 a8. o2 a8 o2 g8 o2 g8 o2 c8 o2 c8 | o2 f8. o2 f8. o2 f8 o2 e8. o2 e8. o2 e8 | o2 a8. o2 a8. o2 a8 o2 d8. o2 d8. o2 d8 | ',
            noi='..o.p.o...o.p.o...o.p.o...o.p.o...o.p.o...o.p.o...o.p.o...o.p.o...o.p.o...o.p.o...o.p.o...o.p.o...o.p.o...o.p.o...o.p.o...o.p.RR',
            dmc='k...k...k...k...k...k...k...k..kk...k...k...k...k...k...k...k..kk...k...k...k...k...k...k...k..kk...k...k...k...k...k...k...k..k',
        ),
        'S3_B': dict(
            bars=4,
            key=['@pwm q7 o5d8 o4a8 o4f4 o4g8 o4b8 o5d4 o5e8 o5d8 o4b4 o5c8 o4a8 o4e4 o4f8 o4a8 o5d4 o5c4. o5d8 q8 ~o5d2. r4 ', '@strpad q8 !o4a1 !o4g1 !o4f2 !o4f2 !o4g2 r2 ', 'S4 r2. r1 r1 r1 '],
            p1b='@ep l8 q8 o5 c2 o4 b2 | o5 d2 o4 g2 | o5 c8 o5 c8 o5 c8 o5 c8 o5 c8 o5 c8 o5 c8 o5 c8 | o4 b2. r4 | ',
            p1a='@pad25 l8 q8 o5 c2 o4 b2 | o5 d2 o4 g2 | o5 c2 o5 c2 | o4 b2 o4 b4 r4 | ',
            tri='@tri l8 q7 o2 d2 o2 g2 | o2 e2 o2 a2 | o2 d8 o2 d8 o2 d8 o3 d8 o2 g8 o2 g8 o2 g8 o3 g8 | o2 g2. r4 | ',
            noi='r...r...r...r...r...r...r...r...RRRRRRRRRRRRRRRRc.......c.......',
            dmc='k.......k.......k.......k.......k...k...k...k...k.......s.......',
        ),
        'S4_S': dict(
            bars=8,
            key=['@pwm q7 o5e4 r8 o5e16 o5d8. o5c8 o5d4 o4b4 r8 o4b16 o5c8. o4a8 o5c4 o4a4 r8 o4a16 o5d8. o4b8 o5d4 o5e4. o5d8 q8 ~o4a+2 q7 o5e4 r8 o5e16 o5d8. o5c8 o5d4 o5d4 r8 o5d16 o5e8. o5c8 o5e4 o5f4 r8 o5f16 o5d+8. o5d+8 o4b4 q8 ~o5c2. r4 ', '@strpad q8 !o4a1 !o4g1 !o4f1 !o4e2 !o4e2 !o4a1 !o4g+2 !o4e2 !o4f2 !o4g2 !o4g2. r4 ', 'S4 r2. r1 r1 r1 r1 r1 r1 r1 '],
            p1b='@cut l8 q5 o4 a8 r4 o4 a8 o5 d8 r4 o5 d8 | o5 d8 r4 o5 d8 o4 g8 r4 o4 g8 | o5 c8 r4 o5 c8 o4 b8 r4 o4 b8 | o4 b8 r4 o4 b8 o4 b-8 r4 o4 b-8 | o4 a8 r4 o4 a8 o5 d8 r4 o5 d8 | o5 d8 r4 o5 d8 o4 g8 r4 o4 g8 | o5 c8 r4 o5 c8 o4 b8 r4 o4 b8 | o4 g8 r4 o4 g8 r4 o4 g8 r8 | ',
            p1a='@pad25 l8 q8 o4 a2 o5 d2 | o5 d2 o4 g2 | o5 c2 o4 b2 | o4 b2 o4 b-2 | o4 a2 o5 d2 | o5 d2 o4 g2 | o5 c2 o4 b2 | o4 g1 | ',
            tri='@tri l8 q7 o2 f8 o2 f8 o2 f8 o3 f8 o2 f8 o2 f8 o2 f8 o3 f8 | o2 e8 o2 e8 o2 e8 o3 e8 o2 a8 o2 a8 o2 a8 o3 a8 | o2 d8 o2 d8 o2 d8 o3 d8 o2 g8 o2 g8 o2 g8 o3 g8 | o2 c8 o2 c8 o2 c8 o3 c8 o2 c8 o2 c8 o2 c8 o3 c8 | o2 f8 o2 f8 o2 f8 o3 f8 o2 f8 o2 f8 o2 f8 o3 f8 | o2 a-8 o2 a-8 o2 a-8 o3 a-8 o2 a8 o2 a8 o2 a8 o3 a8 | o2 d8 o2 d8 o2 d8 o3 d8 o2 c+8 o2 c+8 o2 c+8 o3 c+8 | o2 c8 o2 c8 o2 c8 o2 c8 o2 c8 o2 c8 o2 c8 o3 c8 | ',
            noi='c.o.p.ohh.o.p.ohh.o.p.ohh.o.p.ohh.o.p.ohh.o.p.ohh.o.p.ohh.o.p.ohh.o.p.ohh.o.p.ohh.o.p.ohh.o.p.ohh.o.p.ohh.o.p.ohh.o.p.ohc.......',
            dmc='k...k...k...k...k...k..kk...k...k...k...k...k...k...k..kk...k...k...k...k...k...k...k..kk...k...k...k...k...k...k...k...k.sstmml',
        ),
        'S5_S3': dict(
            bars=8,
            transpose=3,
            key=['@pwm q7 o5e4 r8 o5e16 o5d8. o5c8 o5d4 o4b4 r8 o4b16 o5c8. o4a8 o5c4 o4a4 r8 o4a16 o5d8. o4b8 o5d4 o5e4. o5d8 q8 ~o4a+2 q7 o5e4 r8 o5e16 o5d8. o5c8 o5d4 o5d4 r8 o5d16 o5e8. o5c8 o5e4 o5f4 r8 o5f16 o5d+8. o5d+8 o4b4 q8 ~o5c2. r4 ', '@strpad q8 !o4a1 !o4g1 !o4f1 !o4e2 !o4e2 !o4a1 !o4g+2 !o4e2 !o4f2 !o4g2 !o4g2. r4 ', 'S4 r2. r1 r1 r1 r1 r1 r1 r1 '],
            p1b='@cut l8 q5 o4 a8 o4 a8 o4 a8 o4 a8 o5 d8 o5 d8 o5 d8 o5 d8 | o5 d8 o5 d8 o5 d8 o5 d8 o4 g8 o4 g8 o4 g8 o4 g8 | o5 c8 o5 c8 o5 c8 o5 c8 o4 b8 o4 b8 o4 b8 o4 b8 | o4 b8 o4 b8 o4 b8 o4 b8 o4 b-8 o4 b-8 o4 b-8 o4 b-8 | o4 a8 o4 a8 o4 a8 o4 a8 o5 d8 o5 d8 o5 d8 o5 d8 | o5 d8 o5 d8 o5 d8 o5 d8 o4 g8 o4 g8 o4 g8 o4 g8 | o5 c8 o5 c8 o5 c8 o5 c8 o4 b8 o4 b8 o4 b8 o4 b8 | o4 g8 o4 g8 o4 g8 o4 g8 o4 g8 o4 g8 o4 g8 o4 g8 | ',
            p1a='@pad25 l8 q8 o4 a2 o5 d2 | o5 d2 o4 g2 | o5 c2 o4 b2 | o4 b2 o4 b-2 | o4 a2 o5 d2 | o5 d2 o4 g2 | o5 c2 o4 b2 | o4 g1 | ',
            tri='@tri l8 q7 o2 f8 o2 f8 o2 f8 o3 f8 o2 f8 o2 f8 o2 f8 o3 f8 | o2 e8 o2 e8 o2 e8 o3 e8 o2 a8 o2 a8 o2 a8 o3 a8 | o2 d8 o2 d8 o2 d8 o3 d8 o2 g8 o2 g8 o2 g8 o3 g8 | o2 c8 o2 c8 o2 c8 o3 c8 o2 c8 o2 c8 o2 c8 o3 c8 | o2 f8 o2 f8 o2 f8 o3 f8 o2 f8 o2 f8 o2 f8 o3 f8 | o2 a-8 o2 a-8 o2 a-8 o3 a-8 o2 a8 o2 a8 o2 a8 o3 a8 | o2 d8 o2 d8 o2 d8 o3 d8 o2 c+8 o2 c+8 o2 c+8 o3 c+8 | o2 c8 o2 c8 o2 c8 o2 c8 o2 c8 o2 c8 o2 c8 o3 c8 | ',
            noi='c.o.p.ohh.o.p.ohh.o.p.ohh.o.p.ohh.o.p.ohh.o.p.ohh.o.p.ohh.o.p.ohh.o.p.ohh.o.p.ohh.o.p.ohh.o.p.ohh.o.p.ohh.o.p.ohh.o.p.ohc.......',
            dmc='k...k...k...k...k...k..kk...k...k...k...k...k...k...k..kk...k...k...k...k...k...k...k..kk...k...k...k...k...k...k...k...k.sstmml',
        ),
        'S6_brk': dict(
            bars=1,
            beats=2,
            steps=8,
            noi='........',
            dmc='k.s.tmll',
        ),
        'S7_A2': dict(
            bars=4,
            key=['@pwm q7 o4a8. o4a8. o5c8 o4b8. o4b8. o4g+8 o4a8. o4a8. o5c8 o4a+8 o5d8 o5e4 o5e8. o5e8. o5c8 o5d8. o5d8. o4b8 o5c8 o5e8 o5d4 o4a8 o4g8 o4a+4 ', '@glock q8 !o6e4 r1 r2. !o6e4 r1 r2. ', 'S4 r2. r1 r1 r1 '],
            p1b='@cut l8 q5 r8 o4 a8 r8 o4 a8 r8 o5 d8 r8 o5 d8 | r8 o4 g8 r8 o4 g8 r8 o4 b-8 r8 o4 b-8 | r8 o4 a8 r8 o4 a8 r8 o5 d8 r8 o5 d8 | r8 o4 g8 r8 o4 g8 r8 o4 b-8 r8 o4 b-8 | ',
            p1a='@pad25 l8 q8 o4 a2 o5 d2 | o4 g2 o4 b-4 o4 b-4 | o4 a2 o5 d2 | o4 g2 o4 b-2 | ',
            tri='@tri l8 q7 o2 f8. o2 f8. o2 f8 o2 e8. o2 e8. o2 e8 | o2 a8. o2 a8. o2 a8 o2 g8 o2 g8 o2 c8 o2 c8 | o2 f8. o2 f8. o2 f8 o2 e8. o2 e8. o2 e8 | o2 a8. o2 a8. o2 a8 o2 c8. o2 c8. o2 c8 | ',
            noi='..o.p.o...o.p.o...o.p.o...o.p.o...o.p.o...o.p.o...o.p.o...o.p.o.',
            dmc='k...k...k...k...k...k...k...k..kk...k...k...k...k...k...k...k..k',
        ),
        'S8_end': dict(
            bars=2,
            key=['@pwm q7 o5e4 r8 o5e16 o5d8. o5c8 o5d4 q8 ~o5e1 ', 'r1 @glock q8 !o6g1 '],
            p1b='@cut l8 q5 o4 a8 r4 o4 a8 o5 c8 r4 o5 c8 | o5 d1 | ',
            p1a='@pad25 l8 q8 o4 a2 o5 c2 | o5 d1 | ',
            tri='@tri l8 q7 o2 f8 o2 f8 o2 f8 o3 f8 o2 g8 o2 g8 o2 g8 o3 g8 | o2 c1 | ',
            noi='c.o.p.o...o.p.o.c...............',
            dmc='k...k...k...k...k...............',
        ),
    })
