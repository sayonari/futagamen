# KOKUYOU COUNT（自作曲）．作曲用の譜面から，このゲームの声部へ置き換えて書き出したもの
# 声部の置き換え: 歌とハモリ = キー音，白玉・合いの手 = 自動で鳴るキー音，内声の上 = 伴奏パルス，内声の下とパルス2の刻み = 捨てた（7 セクション分・0 音）
# ---------------------------------------------------------------- 譜面（書き方は tools/songc.py の頭．1=左 2=下 3=B 4=A）
# 短調の早口．Aメロは左右の手が渡し合う「2 4 3 2」のカウントダウン．Bメロは全部の音が長い：右・左と手を入れ替えて，片手で支え続ける
# サビは低い音から高い音へ一息に駆け上がる（1 2 4）
_A = ["1 2 1 1 3 4 3 1", "2 4 3 2 3 4 3 2", "4 3 2 1 2", "2 1 2 3", "2 4 3 2 3 4 2 1", "2 4 3 2 3 4 3 2", "4 2 4 3 1 3", "4 1 2 3 4"]
_An = ["@3,6,8,10,14", "@0,2,6,8,10,14", "@0,3,6,8,11", "@0,6,8", "@0,2,6,8,10,14", "@0,2,6,8,10,14", "@0,3,6,8,11,14", "@0,11,14"]
_Ae = ["@8,14", "@0,6,10", "@0,6,11", "@0,8", "@0,6,10", "@0,6,10", "@0,6,11", "@0,12"]
_S = ["1 2 4 3 2", "1 2 4 3 2", "4 3 2 3 1", "2 1 2 3 4", "1 2 3 4 2", "1 2 4 3 1", "3 1 3 2 4", "4"]
_Sn = ["@3,6,8,11", "@0,3,6,8,11", "@0,3,6,8,11", "@0,6,8,12", "@0,3,6,8,11", "@0,3,6,8,11", "@0,3,6,8,11", "@0"]
_Se = ["@0,6,11", "@0,6,11", "@0,6,11", "@0,6,12", "@0,6,11", "@0,6,11", "@0,6,11", "@0"]
def _j(a): return ' | '.join(a)
CHART = {
    'S1_A': (_j(_Ae), _j(_An), _j(_A)),
    'S2_B': ("3 | 2 | 3 - | 2 | 3 - | 2 - | 3 | 2", "3 | 2 | 3 2 | 4 | 1 3 | 2 3 | 1 | 3", "3 | 2 | 3 2 | 4 | 1 3 | 2 3 | 1 | 3"),
    'S3_S': (_j(_Se), _j(_Sn), _j(_S)),
    'S5_A2': (_j(_Ae), _j(_An), _j(_A)),
    'S6_S2': (_j(_Se), _j(_Sn), _j(_S)),
    'S7_end': ("3", "3", "3"),
}

SONG = dict(
    chart=CHART,
    parts=[('Aメロ1', 6), ('Aメロ2', 4), ('Bメロ', 8), ('サビ', 8.5), ('Aメロ3', 8), ('大サビ1', 4), ('大サビ2', 5)],      # 七つの区間：名前と小節数（4拍で1）
    sparkle=dict(inst='harpsi', pat=[3, 2, 1, 0], div=24, low=76), pad='strpad', hat=3,
    title='KOKUYOU COUNT', bpm=172, stage=1, kit='lab', dmc_kit='band',
    seq='S0_intro S1_A S2_B S3_S S4_brk S5_A2 S6_S2 S7_end',
    sections={
        'S0_intro': dict(
            bars=2,
            transpose=-5,
            p1b='@cut l8 q5 r2 r2 | r2 r2 | ',
            p1a='@pad25 l8 q8 o4 g2 o4 g2 | o4 g2 o5 c2 | ',
            tri='@tri l8 q7 o2 a16 o2 a16 r16 o2 a16 o2 a16 r16 o2 a8 o2 b16 o2 b16 r16 o2 b16 o2 b16 r16 o2 b8 | o2 c16 o2 c16 r16 o2 c16 o2 c16 r16 o2 c8 o2 d16 o2 d16 r16 o2 d16 o2 d16 r16 o2 d8 | ',
            noi='H.hih.hiH.hih.hiH.hih.hiRRRRRRRR',
            dmc='k.k...k.k.k...k.k.k...k.s.s.sstl',
        ),
        'S1_A': dict(
            bars=8,
            transpose=-5,
            key=['@thin q6 o4a8 o5c16 o4b8. o4a8 o4b8 o5d16 o4b8. o4g8 o5c8 o5e16 o5d8. o5c8 o5d8 o5f16 o5e8. o5d8 o5e8. o5c8. o4a8 o4g+8. o4b4^16 o4a4 r8 o4e16 o4a16 o4b4 r4 o4a8 o5c16 o4b8. o4a8 o4b8 o5d16 o4b8. o4g8 o5c8 o5e16 o5d8. o5c8 o5d8 o5f16 o5e8. o5d8 o5e8. o5c8. o5e8 o5d8. o4b8. o5d8 q8 ~o5e2^8 q6 o5d16 o5e16 o5g+8 o5b8 ', 'S4 r2. r1 r1 r1 r1 r1 r1 r1 '],
            p1b='@cut l8 q5 o4 g8 r16 o4 g16 r8 o4 g8 o4 g8 r16 o4 g16 r8 o4 g8 | o4 g8 r16 o4 g16 r8 o4 g8 o5 c8 r16 o5 c16 r8 o5 c8 | o4 a8 r16 o4 a16 r8 o4 a8 o5 d8 r16 o5 d16 r8 o5 d8 | o4 g8 r16 o4 g16 r8 o4 g8 o4 a-8 r16 o4 a-16 r8 o4 a-8 | o4 g8 r16 o4 g16 r8 o4 g8 o4 g8 r16 o4 g16 r8 o4 g8 | o4 g8 r16 o4 g16 r8 o4 g8 o5 c8 r16 o5 c16 r8 o5 c8 | o4 a8 r16 o4 a16 r8 o4 a8 o5 d8 r16 o5 d16 r8 o5 d8 | o5 d8 r16 o5 d16 r8 o5 d8 o5 d8 r16 o5 d16 r8 o5 d8 | ',
            p1a='@pad25 l8 q8 o4 g2 o4 g2 | o4 g2 o5 c2 | o4 a2 o5 d2 | o4 g2 o4 a-2 | o4 g2 o4 g2 | o4 g2 o5 c2 | o4 a2 o5 d2 | o5 d2 o5 d2 | ',
            tri='@tri l8 q7 o2 a16 o2 a16 r16 o2 a16 o2 a16 r16 o2 a8 o2 b16 o2 b16 r16 o2 b16 o2 b16 r16 o2 b8 | o2 c16 o2 c16 r16 o2 c16 o2 c16 r16 o2 c8 o2 d16 o2 d16 r16 o2 d16 o2 d16 r16 o2 d8 | o2 f16 o2 f16 r16 o2 f16 o2 f16 r16 o2 f8 o2 e16 o2 e16 r16 o2 e16 o2 e16 r16 o2 e8 | o2 a16 o2 a16 r16 o2 a16 o2 a16 r16 o2 a8 o2 a-16 o2 a-16 r16 o2 a-16 o2 a-16 r16 o2 a-8 | o2 a16 o2 a16 r16 o2 a16 o2 a16 r16 o2 a8 o2 b16 o2 b16 r16 o2 b16 o2 b16 r16 o2 b8 | o2 c16 o2 c16 r16 o2 c16 o2 c16 r16 o2 c8 o2 d16 o2 d16 r16 o2 d16 o2 d16 r16 o2 d8 | o2 f16 o2 f16 r16 o2 f16 o2 f16 r16 o2 f8 o2 g16 o2 g16 r16 o2 g16 o2 g16 r16 o2 g8 | o2 e16 o2 e16 r16 o2 e16 o2 e16 r16 o2 e8 o2 e16 o2 e16 r16 o2 e16 o2 e16 r16 o2 e8 | ',
            noi='c.hih.hiH.hih.hiH.hih.hiH.hih.hiH.hih.hiH.hih.hiH.hih.hiH.hih.hiH.hih.hiH.hih.hiH.hih.hiH.hih.hiH.hih.hiH.hih.hiH.hih.hic...c...',
            dmc='k.k.s..kk.k.s...k.k.s.k..kk.s.k.k.k.s..kk.k.s...k.k.s.k..kk.s.k.k.k.s..kk.k.s...k.k.s.k..kk.s.k.k.k.s..kk.k.s...k.k.s.k.k...ssml',
        ),
        'S2_B': dict(
            bars=8,
            transpose=-5,
            key=['@lead25 q8 ~o5c1 ~o4b1 ~o4b2. o5d4 ~o5c+1 ~o4a2. o5d4 ~o5c2. o5d4 ~o4b1 ~o4g+2. r4 ', 'S4 r2. r1 r1 r1 r1 r1 r1 r1 '],
            p1b='@ep l8 q8 o4 a2 o4 a2 | o5 d2 o5 d2 | o5 d2 o5 d2 | o5 c+2 o5 c+2 | o5 c2 o5 c2 | o5 c2 o5 c2 | o5 d2 o5 d2 | o5 d2. r4 | ',
            p1a='@pad25 l8 q8 o4 a1 | o5 d1 | o5 d1 | o5 c+1 | o5 c1 | o5 c1 | o5 d1 | o5 d2 o5 d4 r4 | ',
            tri='@tri l8 q7 o2 f2. r8 o2 f8 | o2 f2. r8 o2 f8 | o2 e2. r8 o2 e8 | o2 a2. r8 o2 a8 | o2 d2. r8 o2 d8 | o2 g2. r8 o2 g8 | o2 e2. r8 o2 e8 | o2 e2. r4 | ',
            noi='e.......e.....g.e.......e.....g.e.......e.....g.e.......e.....g.e.......e.....g.e.......e.....g.e.......RRRRRRRRc.......c.......',
            dmc='k.....k.s.......k.....k.s.......k.....k.s.......k.....k.s...t.m.k.....k.s.......k.....k.s.......k.k.k.k.kkkkkkkkk.......s.......',
        ),
        'S3_S': dict(
            bars=8,
            transpose=-5,
            key=['@thin q6 o4e8. o4a8. o5c8 o5c8. o4a4^16 o4b8. o5d8. o5g8 o5e8. o5c4^16 o5f8. o5e8. o5d8 o5e8. o4b4^16 o5c4. o4a8 o4a+8 o5d8 o5f4 o4e8. o4a8. o5c8 o5f8. o5c4^16 o5d8. o5g8. o5b8 o5g8. o5e4^16 o5f8. o5d8. o5f8 o5e8. o5g+4^16 q8 ~o5a2. r4 ', '@pwm q8 !o4c2 !o4c2 !o4d2 !o4e2 !o4d2 !o4g+2 !o4e2 !o4d2 !o4c2 !o4c2 !o4d2 !o4e2 !o4d2 !o4e2 !o4e2. r4 ', 'S4 r2. r1 r1 r1 r1 r1 r1 r1 '],
            p1b='@cut l8 q5 o4 e8 o4 e8 o4 e8 o4 e8 o5 c8 o5 c8 o5 c8 o5 c8 | o5 d8 o5 d8 o5 d8 o5 d8 o4 g8 o4 g8 o4 g8 o4 g8 | o5 c8 o5 c8 o5 c8 o5 c8 o5 d8 o5 d8 o5 d8 o5 d8 | o4 e8 o4 e8 o4 e8 o4 e8 o5 d8 o5 d8 o5 d8 o5 d8 | o4 e8 o4 e8 o4 e8 o4 e8 o5 c8 o5 c8 o5 c8 o5 c8 | o5 d8 o5 d8 o5 d8 o5 d8 o4 g8 o4 g8 o4 g8 o4 g8 | o5 c8 o5 c8 o5 c8 o5 c8 o4 a-8 o4 a-8 o4 a-8 o4 a-8 | o4 e8 o4 e8 o4 e8 o4 e8 o4 e8 o4 e8 o4 e8 o4 e8 | ',
            p1a='@pad25 l8 q8 o4 e2 o5 c2 | o5 d2 o4 g2 | o5 c2 o5 d2 | o4 e2 o5 d2 | o4 e2 o5 c2 | o5 d2 o4 g2 | o5 c2 o4 a-2 | o4 e1 | ',
            tri='@tri l8 q7 o2 a8 o3 e8 o3 a8 o3 e8 o2 f8 o3 c8 o3 f8 o3 c8 | o2 g8 o3 d8 o3 g8 o3 d8 o2 e8 o2 b8 o3 e8 o2 b8 | o2 d8 o2 a8 o3 d8 o2 a8 o2 e8 o2 b8 o3 e8 o2 b8 | o2 a8 o3 e8 o3 a8 o3 e8 o2 b-8 o3 f8 o3 b-8 o3 f8 | o2 a8 o3 e8 o3 a8 o3 e8 o2 f8 o3 c8 o3 f8 o3 c8 | o2 g8 o3 d8 o3 g8 o3 d8 o2 e8 o2 b8 o3 e8 o2 b8 | o2 d8 o2 a8 o3 d8 o2 a8 o2 b-8 o3 f8 o3 b-8 o3 f8 | o2 a8 o2 a8 o3 e8 o3 a8 o3 g8 o3 a8 o3 e8 o2 a8 | ',
            noi='c.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.c...............',
            dmc='k.kks.k.k.kks.kkkk.ks.kkk.k.s.k.k.kks.k.k.kks.kkkk.ks.kkk.k.s.k.k.kks.k.k.kks.kkkk.ks.kkk.k.s.k.k.kks.k.k.kks.kkk.......s.sstmtl',
        ),
        'S4_brk': dict(
            bars=1,
            beats=2,
            steps=8,
            transpose=-5,
            noi='........',
            dmc='ssttmmll',
        ),
        'S5_A2': dict(
            bars=8,
            transpose=-5,
            key=['@thin q6 o4a8 o5c16 o4b8. o4a8 o4b8 o5d16 o4b8. o4g8 o5c8 o5e16 o5d8. o5c8 o5d8 o5f16 o5e8. o5d8 o5e8. o5c8. o4a8 o4g+8. o4b4^16 o4a4 r8 o4e16 o4a16 o4b4 r4 o4a8 o5c16 o4b8. o4a8 o4b8 o5d16 o4b8. o4g8 o5c8 o5e16 o5d8. o5c8 o5d8 o5f16 o5e8. o5d8 o5e8. o5c8. o5e8 o5d8. o4b8. o5d8 q8 ~o5e2^8 q6 o5d16 o5e16 o5g+8 o5b8 ', '@pwm q8 !o4e1 !o4e1 !o4e2 !o4e2 !o4e2 !o4e2 !o4e1 !o4e2 !o4d2 !o4a2 !o4g2 !o4e2 !o4e2 ', 'S4 r2. r1 r1 r1 r1 r1 r1 r1 '],
            p1b='@cut l8 q5 o4 g8 r16 o4 g16 r8 o4 g8 o4 g8 r16 o4 g16 r8 o4 g8 | o4 g8 r16 o4 g16 r8 o4 g8 o5 c8 r16 o5 c16 r8 o5 c8 | o4 a8 r16 o4 a16 r8 o4 a8 o5 d8 r16 o5 d16 r8 o5 d8 | o4 g8 r16 o4 g16 r8 o4 g8 o4 a-8 r16 o4 a-16 r8 o4 a-8 | o4 g8 r16 o4 g16 r8 o4 g8 o4 g8 r16 o4 g16 r8 o4 g8 | o4 g8 r16 o4 g16 r8 o4 g8 o5 c8 r16 o5 c16 r8 o5 c8 | o4 a8 r16 o4 a16 r8 o4 a8 o5 d8 r16 o5 d16 r8 o5 d8 | o5 d8 r16 o5 d16 r8 o5 d8 o5 d8 r16 o5 d16 r8 o5 d8 | ',
            p1a='@pad25 l8 q8 o4 g2 o4 g2 | o4 g2 o5 c2 | o4 a2 o5 d2 | o4 g2 o4 a-2 | o4 g2 o4 g2 | o4 g2 o5 c2 | o4 a2 o5 d2 | o5 d2 o5 d2 | ',
            tri='@tri l8 q7 o2 a16 o2 a16 r16 o2 a16 o2 a16 r16 o2 a8 o2 b16 o2 b16 r16 o2 b16 o2 b16 r16 o2 b8 | o2 c16 o2 c16 r16 o2 c16 o2 c16 r16 o2 c8 o2 d16 o2 d16 r16 o2 d16 o2 d16 r16 o2 d8 | o2 f16 o2 f16 r16 o2 f16 o2 f16 r16 o2 f8 o2 e16 o2 e16 r16 o2 e16 o2 e16 r16 o2 e8 | o2 a16 o2 a16 r16 o2 a16 o2 a16 r16 o2 a8 o2 a-16 o2 a-16 r16 o2 a-16 o2 a-16 r16 o2 a-8 | o2 a16 o2 a16 r16 o2 a16 o2 a16 r16 o2 a8 o2 b16 o2 b16 r16 o2 b16 o2 b16 r16 o2 b8 | o2 c16 o2 c16 r16 o2 c16 o2 c16 r16 o2 c8 o2 d16 o2 d16 r16 o2 d16 o2 d16 r16 o2 d8 | o2 f16 o2 f16 r16 o2 f16 o2 f16 r16 o2 f8 o2 g16 o2 g16 r16 o2 g16 o2 g16 r16 o2 g8 | o2 e16 o2 e16 r16 o2 e16 o2 e16 r16 o2 e8 o2 e16 o2 e16 r16 o2 e16 o2 e16 r16 o2 e8 | ',
            noi='c.hih.hiH.hih.hiH.hih.hiH.hih.hiH.hih.hiH.hih.hiH.hih.hiH.hih.hiH.hih.hiH.hih.hiH.hih.hiH.hih.hiH.hih.hiH.hih.hiH.hih.hic...c...',
            dmc='k.k.s..kk.k.s...k.k.s.k..kk.s.k.k.k.s..kk.k.s...k.k.s.k..kk.s.k.k.k.s..kk.k.s...k.k.s.k..kk.s.k.k.k.s..kk.k.s...k.k.s.k.k...ssml',
        ),
        'S6_S2': dict(
            bars=8,
            transpose=-5,
            key=['@thin q6 o4e8. o4a8. o5c8 o5c8. o4a4^16 o4b8. o5d8. o5g8 o5e8. o5c4^16 o5f8. o5e8. o5d8 o5e8. o4b4^16 o5c4. o4a8 o4a+8 o5d8 o5f4 o4e8. o4a8. o5c8 o5f8. o5c4^16 o5d8. o5g8. o5b8 o5g8. o5e4^16 o5f8. o5d8. o5f8 o5e8. o5g+4^16 q8 ~o5a2. r4 ', '@pwm q8 !o4c2 !o4c2 !o4d2 !o4e2 !o4d2 !o4g+2 !o4e2 !o4d2 !o4c2 !o4c2 !o4d2 !o4e2 !o4d2 !o4e2 !o4e2. r4 ', 'S4 r2. r1 r1 r1 r1 r1 r1 r1 '],
            p1b='@cut l8 q5 o4 e8 o4 e8 o4 e8 o4 e8 o5 c8 o5 c8 o5 c8 o5 c8 | o5 d8 o5 d8 o5 d8 o5 d8 o4 g8 o4 g8 o4 g8 o4 g8 | o5 c8 o5 c8 o5 c8 o5 c8 o5 d8 o5 d8 o5 d8 o5 d8 | o4 e8 o4 e8 o4 e8 o4 e8 o5 d8 o5 d8 o5 d8 o5 d8 | o4 e8 o4 e8 o4 e8 o4 e8 o5 c8 o5 c8 o5 c8 o5 c8 | o5 d8 o5 d8 o5 d8 o5 d8 o4 g8 o4 g8 o4 g8 o4 g8 | o5 c8 o5 c8 o5 c8 o5 c8 o4 a-8 o4 a-8 o4 a-8 o4 a-8 | o4 e8 o4 e8 o4 e8 o4 e8 o4 e8 o4 e8 o4 e8 o4 e8 | ',
            p1a='@pad25 l8 q8 o4 e2 o5 c2 | o5 d2 o4 g2 | o5 c2 o5 d2 | o4 e2 o5 d2 | o4 e2 o5 c2 | o5 d2 o4 g2 | o5 c2 o4 a-2 | o4 e1 | ',
            tri='@tri l8 q7 o2 a8 o3 e8 o3 a8 o3 e8 o2 f8 o3 c8 o3 f8 o3 c8 | o2 g8 o3 d8 o3 g8 o3 d8 o2 e8 o2 b8 o3 e8 o2 b8 | o2 d8 o2 a8 o3 d8 o2 a8 o2 e8 o2 b8 o3 e8 o2 b8 | o2 a8 o3 e8 o3 a8 o3 e8 o2 b-8 o3 f8 o3 b-8 o3 f8 | o2 a8 o3 e8 o3 a8 o3 e8 o2 f8 o3 c8 o3 f8 o3 c8 | o2 g8 o3 d8 o3 g8 o3 d8 o2 e8 o2 b8 o3 e8 o2 b8 | o2 d8 o2 a8 o3 d8 o2 a8 o2 b-8 o3 f8 o3 b-8 o3 f8 | o2 a8 o2 a8 o3 e8 o3 a8 o3 g8 o3 a8 o3 e8 o2 a8 | ',
            noi='c.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.c...............',
            dmc='k.kks.k.k.kks.kkkk.ks.kkk.k.s.k.k.kks.k.k.kks.kkkk.ks.kkk.k.s.k.k.kks.k.k.kks.kkkk.ks.kkk.k.s.k.k.kks.k.k.kks.kkk.......s.sstmtl',
        ),
        'S7_end': dict(
            bars=1,
            transpose=-5,
            key=['@thin q8 ~o4a1 ', '@pwm q8 !o4e1 '],
            p1b='@ep l8 q8 o4 e1 | ',
            p1a='@pad25 l8 q8 o4 e1 | ',
            tri='@tri l8 q7 o2 a1 | ',
            noi='c...............',
            dmc='k...............',
        ),
    })
