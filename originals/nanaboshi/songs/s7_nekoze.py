# NEKOZE METRO（自作曲）．作曲用の譜面から，このゲームの声部へ置き換えて書き出したもの
# 声部の置き換え: 歌とハモリ = キー音，白玉・合いの手 = 自動で鳴るキー音，内声の上 = 伴奏パルス，内声の下とパルス2の刻み = 捨てた（12 セクション分・191 音）
# ---------------------------------------------------------------- 譜面（書き方は tools/songc.py の頭．1=左 2=下 3=B 4=A）
# 跳ねる16分．前の音にもたれかかる下り（4 3 2 1）が看板．終わりの3連は右・右・下の転がりで「背中が丸まる」感じを出す
_S = ["3 4 23 12 1 24", "13 4 23 12 13", "4 3 2 2 1 3 1", "12 12 3 24 13", "3 4 23 12 1 34", "13 13 2 1 1 12 13 24", "13 2 24 13 3 12", "12 23 34 2"]
_Sn = ["@3,6,8,11,14", "@0,3,6,8,12", "@0,2,6,8,12", "@0,3,6,8", "@0,3,6,8,11,14", "@0,3,6,8,10,12", "@0,2,4,8,10,12", "@0,4,8,11"]
_Se = ["@6,11", "@0,6,12", "@0,6,12", "@0,6", "@0,6,11", "@0,6,12", "@0,4,8,12", "@0,4,8"]
_B = ["1 2 4 4 3 2 1", "4 3 2 1 2", "3 4 3 2 1 2 4", "2 1 3 4", "4 4 3 2 4 4 3 2", "3 2 1 4"]
_Bn = ["@2,4,7,10,14", "@0,3,6,8,11", "@0,3,6,8,11,14", "@0,6,8,11", "@0,3,6,8,11,14", "@0,3,6,8"]
_Be = ["@7,12", "@0,6,11", "@0,6,11", "@0,6,11", "@0,6,11", "@0,8"]
def _j(a): return ' | '.join(a)
_A = ["4 3 2 1 1 2 3 2", "3 2 3 1 2", "3 4 3 2 3 4", "3 1 2 3", "4 3 2 1 1 2 3 4", "3 2 1", "1 2 4 3 2 3", "4 3 4"]
_An = ["@3,6,8,12,14", "@0,6,14", "@0,3,6,8,11", "@0,6,14", "@0,3,6,8,11,14", "@0,6", "@0,3,6,8,11,14", "@0,6,7"]
_Ae = ["@6,11,14", "@0,6,14", "@0,6,11", "@0,6", "@0,6,11", "@0,6", "@0,6,11", "@0,6"]
CHART = {
    'S0_pick': ("@4", "@2,4,7", "1 2 1 2 3"),
    'S1_A': (_j(_Ae), _j(_An), _j(_A)),
    'S2_B': (_j(_Be), _j(_Bn), _j(_B)),
    'S3_pre': ("@0", "@0,6", "2 1 4"),
    'S4_S': (_j(_Se), _j(_Sn), _j(_S)),
    'S5_tag': ("@0,8 | @0", "@0,2.67,4,8,10.67,12 | @0", "3 4 2 13 4 3 1 24 | 34"),
    'S7_k34': ("@0,5", "@0,2,5,8", "3 3 1 4 12"),
    'S8_A2': (_j([_Ae[0], _Ae[1], _Ae[6], _Ae[7]]), _j([_An[0], _An[1], _An[6], _An[7]]), _j([_A[0], _A[1], _A[6], _A[7]])),
    'S9_B2': (_j(_Be), _j(_Bn), _j(_B)),
    'S10_pre2': ("@0", "@0,6", "2 1 4"),
    'S11_S2': (_j(_Se), _j(_Sn), _j(_S)),
    'S12_tag2': ("@0,8 | @0", "@0,2.67,4,8,10.67,12 | @0", "3 4 2 13 4 3 1 24 | 24"),
}

SONG = dict(
    chart=CHART,
    parts=[('Aメロ', 8.5), ('Bメロ', 6.5), ('サビ', 10), ('間奏', 4.75), ('Aメロ2', 4), ('Bメロ2', 6.5), ('大サビ', 10)],      # 七つの区間：名前と小節数（4拍で1）
    sparkle=dict(inst='marimba', pat=[3, 1, 2, 0], div=24, low=74), pad='strpad', hat=3,
    title='NEKOZE METRO', bpm=112, stage=2, kit='lab', dmc_kit='band',
    swing=0.6, swing_unit=16,
    max_silence=1.5,          # キメのあとの全休止（意図した無音）の長さの上限（秒）
    seq='S0_pick S1_A S2_B S3_pre S4_S S5_tag S6_inter S7_k34 S8_A2 S9_B2 S10_pre2 S11_S2 S12_tag2',
    sections={
        'S0_pick': dict(
            bars=1,
            beats=2,
            steps=8,
            transpose=-3,
            key=['r8 @vox q7 o4e16 o4g16 o4a8 o5c16 o5d16 '],
            noi='........',
            dmc='....sstl',
        ),
        'S1_A': dict(
            bars=8,
            transpose=-3,
            key=['@vox q7 o5e8. o5d8. o5c8 o4a8 r16 o4a16 o5c8 o5d16 o5c16 o4a4 r8 o4g16 o4a4^16 r8 o4e16 o4g16 o4a8. o5c8. o4a8 o4g+8. o4b8. o5d8 o5c4. o4a4. r8 o4a+16 o5d16 o5e8. o5d8. o5c8 o4a8 r16 o4a16 o5c8 o5e16 o5g16 o4a4 r8 o4g16 o4e4^16 r4 o4a8. o5c8. o5e8 o5d8. o5c8. o5d8 o5e4. o5d16 o5e4^16 r4 ', 'S4 r2. r1 r1 r1 r1 r1 r1 r1 '],
            p1b='@cut l8 q5 o4 g16 o4 g16 r16 o4 g16 r16 o4 g16 o4 g16 r16 o5 c16 o5 c16 r16 o5 c16 r16 o5 c16 o5 c16 r16 | o4 g16 o4 g16 r16 o4 g16 r16 o4 g16 o4 g16 r16 o5 c16 o5 c16 r16 o5 c16 r16 o5 c16 o5 c16 r16 | o4 a16 o4 a16 r16 o4 a16 r16 o4 a16 o4 a16 r16 o5 d16 o5 d16 r16 o5 d16 r16 o5 d16 o5 d16 r16 | o4 g16 o4 g16 r16 o4 g16 r16 o4 g16 o4 g16 r16 o4 g16 r16 o4 g16 o4 g16 o5 d16 r16 o5 d16 o5 d16 | o4 g16 o4 g16 r16 o4 g16 r16 o4 g16 o4 g16 r16 o5 c16 o5 c16 r16 o5 c16 r16 o5 c16 o5 c16 r16 | o4 g16 o4 g16 r16 o4 g16 r16 o4 g16 o4 g16 r16 o5 c16 o5 c16 r16 o5 c16 r16 o5 c16 o5 c16 r16 | o4 a16 o4 a16 r16 o4 a16 r16 o4 a16 o4 a16 r16 o5 c16 o5 c16 r16 o5 c16 r16 o5 c16 o5 c16 r16 | o5 d16 o5 d16 r16 o5 d16 r16 o5 d16 o5 d16 r16 o5 d16 r16 o5 d16 o5 d16 r4 | ',
            p1a='@pad25 l8 q8 o4 g2 o5 c2 | o4 g2 o5 c2 | o4 a2 o5 d2 | o4 g2 o4 g4 o5 d4 | o4 g2 o5 c2 | o4 g2 o5 c2 | o4 a2 o5 c2 | o5 d2 o5 d4 r4 | ',
            tri='@tstac l8 q7 o2 a8 r16 o2 a16 r16 o2 a16 r8 o2 d8 r16 o2 d16 r16 o2 d16 r8 | o2 a8 r16 o2 a16 r16 o2 a16 r8 o2 d8 r16 o2 d16 r16 o2 d16 r8 | o2 f8 r16 o2 f16 r16 o2 f16 r8 o2 e8 r16 o2 e16 r16 o2 e16 r8 | o2 a8 r16 o2 a16 r16 o2 a16 r8 o2 a8 r16 o2 a16 o2 b-8 r16 o2 b-16 | o2 a8 r16 o2 a16 r16 o2 a16 r8 o2 d8 r16 o2 d16 r16 o2 d16 r8 | o2 a8 r16 o2 a16 r16 o2 a16 r8 o2 d8 r16 o2 d16 r16 o2 d16 r8 | o2 f8 r16 o2 f16 r16 o2 f16 r8 o2 g8 r16 o2 g16 r16 o2 g16 r8 | o2 e8 r16 o2 e16 r16 o2 e16 r8 o2 e8 r16 o2 e16 r4 | ',
            noi='H.hih.hgH.hih.eiH.hih.hgH.hih.eiH.hih.hgH.hih.eiH.hih.hgH.hih.eiH.hih.hgH.hih.eiH.hih.hgH.hih.eiH.hih.hgH.hih.eiH.hgh.hgc.......',
            dmc='k..ks....kk.s...k.k.s..k.k..s.k.k..ks....kk.s...k.k.s..k.k..s.k.k..ks....kk.s...k.k.s..k.k..s.k.k..ks....kk.s...k..ks...k.s.tmll',
        ),
        'S2_B': dict(
            bars=6,
            transpose=-3,
            key=['@vox q7 o4f8 o4a8 o5d8. o5d8. o4b8 o4a8 o4g8 o5e8. o5d8. o5c8 o4a8. o5c4^16 o5d8 o5d16 o5d8. o4b8 o4g+8. o4b8. o5e8 o5c4. o4a8 o5c+8. o5e4^16 o5f8 o5f16 o5e8. o5d8 o5g8 o5g16 o5e8. o5d8 o5e8. o5c8. o4a8 q8 ~o5d2 ', 'S4 r2. r1 r1 r1 r1 r1 '],
            p1b='@cut l8 q5 o5 c8 r16 o5 c16 r8 o5 c8 o4 b8 r16 o4 b16 r8 o4 b8 | o4 g8 r16 o4 g16 r8 o4 g8 o4 a8 r16 o4 a16 r8 o4 a8 | o4 a8 r16 o4 a16 r8 o4 a8 o5 d8 r16 o5 d16 r8 o5 d8 | o4 g8 r16 o4 g16 r8 o4 g8 o5 c+8 r16 o5 c+16 r8 o5 c+8 | o5 c8 r16 o5 c16 r8 o5 c8 o5 d8 r16 o5 d16 r8 o5 d8 | o4 a8 r16 o4 a16 r8 o4 a8 o5 d8 r16 o5 d16 r8 o5 d8 | ',
            p1a='@pad25 l8 q8 o5 c2 o4 b2 | o4 g2 o4 a2 | o4 a2 o5 d2 | o4 g2 o5 c+2 | o5 c2 o5 d2 | o4 a2 o5 d2 | ',
            tri='@tstac l8 q7 o2 d8 r16 o2 d16 r16 o2 d16 r8 o2 g8 r16 o2 g16 r16 o2 g16 r8 | o2 c8 r16 o2 c16 r16 o2 c16 r8 o2 f8 r16 o2 f16 r16 o2 f16 r8 | o2 b8 r16 o2 b16 r16 o2 b16 r8 o2 e8 r16 o2 e16 r16 o2 e16 r8 | o2 a8 r16 o2 a16 r16 o2 a16 r8 o2 a8 r16 o2 a16 r16 o2 a16 r8 | o2 d8 r16 o2 d16 r16 o2 d16 r8 o2 e8 r16 o2 e16 r16 o2 e16 r8 | o2 f8 r16 o2 f16 r16 o2 f16 r8 o2 b-8 r16 o2 b-16 r16 o2 b-16 r8 | ',
            noi='c...r...r...r.g.r...r...r...r.g.r...r...r...r.g.r...r...r...r.g.r...r...r...r.g.r...r...RRRRRRRR',
            dmc='k.....k.s.....k.k.....k.s.....k.k.....k.s.....k.k.....k.s.....k.k.....k.s.....k.k.....k.s.s.s.s.',
        ),
        'S3_pre': dict(
            bars=1,
            beats=2,
            steps=8,
            transpose=-3,
            key=['@vox q7 o5d+4 r8 o4a+16 o5c+16 '],
            p1b='@cut l8 q5 o5 c+4 r4 | ',
            p1a='@pad25 l8 q8 o5 c+2 | ',
            tri='@tri l8 q7 o2 e-4 r4 | ',
            noi='c.......',
            dmc='k...tmll',
        ),
        'S4_S': dict(
            bars=8,
            key=['@vox q7 o5e8. o5g8. o5e8 o5d8. o4b8. o5d8 o5c8. o5e8. o5c8 o4a+4 o4g8 r8 o5e8 o5d16 o5c8. o4a8 o4g8 o4b8 o4g4 o4g8 o4g16 o4b8. o5d8 o5c+4. r8 o5e8. o5g8. o5e8 o5d8. o4b8. o5e8 o5c8 o5c16 o4b8. o4a8 o4f+8 o4a8 o5c8 o5d8 o4a8 o5c8 o5e4 o5d8 o5c8 o4g+4 o4g4 o5c+4 o5d8. o4b4^16 ', '@cho q7 o5c8. o5e8. o5c8 o4g+8. o4e8. o4g+8 o4a8. o5c8. o4a8 o4g4 o4e8 r1 r8 o4e8 o4e16 o4g8. o4b8 o4a4. r8 o5c8. o5e8. o5c8 o4g+8. o4e8. o4g+8 o4a8 o4a16 o4g8. o4e8 o4d8 o4f+8 o4a8 o4a8 o4f8 o4a8 o5c4 o4g+8 o4g+8 o4f4 o4e4 o4a4 o4a8. o4g4^16 ', 'S4 r2. r1 r1 r1 r1 r1 r1 r1 '],
            p1b='@cut l8 q5 o4 a8 o4 a8 o4 a8 o4 a8 o5 d8 o5 d8 o5 d8 o5 d8 | o4 g8 o4 g8 o4 g8 o4 g8 o4 b-8 o4 b-8 o4 b-8 o4 b-8 | o4 a8 o4 a8 o4 a8 o4 a8 o5 d8 o5 d8 o5 d8 o5 d8 | o5 d8 o5 d8 o5 d8 o5 d8 o5 c+8 o5 c+8 o5 c+8 o5 c+8 | o5 c8 o5 c8 o5 c8 o5 c8 o5 d8 o5 d8 o5 d8 o5 d8 | o4 g8 o4 g8 o4 g8 o4 g8 o5 c8 o5 c8 o5 c8 o5 c8 | o4 a8 o4 a8 o4 a8 o4 a8 o5 d8 o5 d8 o5 d8 o5 d8 | o5 d8 o5 d8 o5 c+8 o5 c+8 o5 c8 o5 c8 o4 b8 o4 b8 | ',
            p1a='@pad25 l8 q8 o4 a2 o5 d2 | o4 g2 o4 b-4 o4 b-4 | o4 a2 o5 d2 | o5 d2 o5 c+2 | o5 c2 o5 d2 | o4 g2 o5 c2 | o4 a2 o5 d2 | o5 d4 o5 c+4 o5 c4 o4 b4 | ',
            tri='@tstac l8 q7 o2 f8 r16 o2 f16 r16 o2 f16 r8 o2 e8 r16 o2 e16 r16 o2 e16 r8 | o2 a8 r16 o2 a16 r16 o2 a16 r8 o2 g8 r16 o2 g16 o2 c8 r16 o2 c16 | o2 f8 r16 o2 f16 r16 o2 f16 r8 o2 f8 r16 o2 f16 r16 o2 f16 r8 | o2 e8 r16 o2 e16 r16 o2 e16 r8 o2 a8 r16 o2 a16 r16 o2 a16 r8 | o2 d8 r16 o2 d16 r16 o2 d16 r8 o2 a-8 r16 o2 a-16 r16 o2 a-16 r8 | o2 a8 r16 o2 a16 r16 o2 a16 r8 o2 d8 r16 o2 d16 r16 o2 d16 r8 | o2 f8 r16 o2 f16 r16 o2 f16 r8 o2 f8 r16 o2 f16 r16 o2 f16 r8 | o2 e8 r16 o2 e16 o2 a8 r16 o2 a16 o2 d8 r16 o2 d16 o2 g8 r16 o2 g16 | ',
            noi='c.hiH.hiH.hiH.hoH.hiH.hiH.hiH.hoH.hiH.hiH.hiH.hoH.hiH.hiH.hiH.hoH.hiH.hiH.hiH.hoH.hiH.hiH.hiH.hoH.hiH.hiH.hiH.hoH.heH.hoRRRRRRRR',
            dmc='k..ks..k.kk.s...k..ks...kk.ks.k.k..ks..k.kk.s...k..ks...kk.ks.k.k..ks..k.kk.s...k..ks...kk.ks.k.k..ks..k.kk.s...k.s.k.s.ssttmmll',
        ),
        'S5_tag': dict(
            bars=2,
            key=['@vox q7 o5d+12 o5d+12 o5c12 o5d+4 o5f12 o5f12 o5d12 o5f4 o5g4 r2. ', '@cho q7 o5c12 o5c12 o4g+12 o5c4 o5d12 o5d12 o4a+12 o5d4 o5e4 r2. '],
            p1b='@cut l8 q5 o5 c2 o5 d2 | o4 g4 r4 r2 | ',
            p1a='@pad25 l8 q8 o5 c2 o5 d2 | o4 g2 r2 | ',
            tri='@tri l8 q7 o2 a-4 r4 o2 b-4 r4 | o2 c4 r4 r2 | ',
            noi='c.....c.........c...............',
            dmc='k.....k...s.s.s.k...............',
        ),
        'S6_inter': dict(
            bars=4,
            transpose=-3,
            tri='@tstac l8 q7 o2 a8 r16 o2 a16 r16 o2 a16 r8 o2 d8 r16 o2 d16 r16 o2 d16 r8 | o2 a8 r16 o2 a16 r16 o2 a16 r8 o2 d8 r16 o2 d16 r16 o2 d16 r8 | o2 f8 r16 o2 f16 r16 o2 f16 r8 o2 e8 r16 o2 e16 r16 o2 e16 r8 | o2 a8 r16 o2 a16 r16 o2 a16 r8 o2 a8 r16 o2 a16 o3 e8 o3 g8 | ',
            noi='H.hgh.hgH.hih.egH.hgh.hgH.hih.egH.hgh.hgH.hih.egH.hgh.hgRRRRRRRR',
            dmc='k..ks....kk.s...k.k.s..k.k..s.k.k..ks....kk.s...k..ks...s.sstmll',
        ),
        'S7_k34': dict(
            bars=1,
            beats=3,
            steps=12,
            transpose=-3,
            key=['@brass q7 o5c16 r16 o5c8 o4a16 o5d8. o4g+4 ', '@brass q7 o4a16 r16 o4a8 o4f16 o4b8. o4e4 '],
            p1b='@cut l8 q5 o5 c8 r8 o5 d8 r8 o5 d8 r8 | ',
            p1a='@pad25 l8 q8 o5 c4 o5 d4 o5 d4 | ',
            tri='@tri l8 q7 o2 f8 r8 o2 g8 r8 o2 e8 r8 | ',
            noi='c...c...c...',
            dmc='k...k...ktml',
        ),
        'S8_A2': dict(
            bars=4,
            transpose=-3,
            key=['@vox q7 o5e8. o5d8. o5c8 o4a8 r16 o4a16 o5c8 o5d16 o5c16 o4a4 r8 o4g16 o4a4^16 r8 o4e16 o4g16 o4a8. o5c8. o5e8 o5d8. o5c8. o5d8 o5e4. o5d16 o5e4^16 r4 ', 'S4 r2. r1 r1 r1 '],
            p1b='@cut l8 q5 o4 g16 o4 g16 r16 o4 g16 r16 o4 g16 o4 g16 r16 o5 c16 o5 c16 r16 o5 c16 r16 o5 c16 o5 c16 r16 | o4 g16 o4 g16 r16 o4 g16 r16 o4 g16 o4 g16 r16 o5 c16 o5 c16 r16 o5 c16 r16 o5 c16 o5 c16 r16 | o4 a16 o4 a16 r16 o4 a16 r16 o4 a16 o4 a16 r16 o5 c16 o5 c16 r16 o5 c16 r16 o5 c16 o5 c16 r16 | o5 d16 o5 d16 r16 o5 d16 r16 o5 d16 o5 d16 r16 o5 d16 r16 o5 d16 o5 d16 r4 | ',
            p1a='@pad25 l8 q8 o4 g2 o5 c2 | o4 g2 o5 c2 | o4 a2 o5 c2 | o5 d2 o5 d4 r4 | ',
            tri='@tstac l8 q7 o2 a8 r16 o2 a16 r16 o2 a16 r8 o2 d8 r16 o2 d16 r16 o2 d16 r8 | o2 a8 r16 o2 a16 r16 o2 a16 r8 o2 d8 r16 o2 d16 r16 o2 d16 r8 | o2 f8 r16 o2 f16 r16 o2 f16 r8 o2 g8 r16 o2 g16 r16 o2 g16 r8 | o2 e8 r16 o2 e16 r16 o2 e16 r8 o2 e8 r16 o2 e16 r4 | ',
            noi='H.hih.hgH.hih.eiH.hih.hgH.hih.eiH.hih.hgH.hih.eiH.hgh.hgc.......',
            dmc='k..ks....kk.s...k.k.s..k.k..s.k.k..ks....kk.s...k..ks...k.s.tmll',
        ),
        'S9_B2': dict(
            bars=6,
            transpose=-3,
            key=['@vox q7 o4f8 o4a8 o5d8. o5d8. o4b8 o4a8 o4g8 o5e8. o5d8. o5c8 o4a8. o5c4^16 o5d8 o5d16 o5d8. o4b8 o4g+8. o4b8. o5e8 o5c4. o4a8 o5c+8. o5e4^16 o5f8 o5f16 o5e8. o5d8 o5g8 o5g16 o5e8. o5d8 o5e8. o5c8. o4a8 q8 ~o5d2 ', 'S4 r2. r1 r1 r1 r1 r1 '],
            p1b='@cut l8 q5 o5 c8 r16 o5 c16 r8 o5 c8 o4 b8 r16 o4 b16 r8 o4 b8 | o4 g8 r16 o4 g16 r8 o4 g8 o4 a8 r16 o4 a16 r8 o4 a8 | o4 a8 r16 o4 a16 r8 o4 a8 o5 d8 r16 o5 d16 r8 o5 d8 | o4 g8 r16 o4 g16 r8 o4 g8 o5 c+8 r16 o5 c+16 r8 o5 c+8 | o5 c8 r16 o5 c16 r8 o5 c8 o5 d8 r16 o5 d16 r8 o5 d8 | o4 a8 r16 o4 a16 r8 o4 a8 o5 d8 r16 o5 d16 r8 o5 d8 | ',
            p1a='@pad25 l8 q8 o5 c2 o4 b2 | o4 g2 o4 a2 | o4 a2 o5 d2 | o4 g2 o5 c+2 | o5 c2 o5 d2 | o4 a2 o5 d2 | ',
            tri='@tstac l8 q7 o2 d8 r16 o2 d16 r16 o2 d16 r8 o2 g8 r16 o2 g16 r16 o2 g16 r8 | o2 c8 r16 o2 c16 r16 o2 c16 r8 o2 f8 r16 o2 f16 r16 o2 f16 r8 | o2 b8 r16 o2 b16 r16 o2 b16 r8 o2 e8 r16 o2 e16 r16 o2 e16 r8 | o2 a8 r16 o2 a16 r16 o2 a16 r8 o2 a8 r16 o2 a16 r16 o2 a16 r8 | o2 d8 r16 o2 d16 r16 o2 d16 r8 o2 e8 r16 o2 e16 r16 o2 e16 r8 | o2 f8 r16 o2 f16 r16 o2 f16 r8 o2 b-8 r16 o2 b-16 r16 o2 b-16 r8 | ',
            noi='c...r...r...r.g.r...r...r...r.g.r...r...r...r.g.r...r...r...r.g.r...r...r...r.g.r...r...RRRRRRRR',
            dmc='k.....k.s.....k.k.....k.s.....k.k.....k.s.....k.k.....k.s.....k.k.....k.s.....k.k.....k.s.s.s.s.',
        ),
        'S10_pre2': dict(
            bars=1,
            beats=2,
            steps=8,
            transpose=-3,
            key=['@vox q7 o5e4 r8 o4b16 o5d16 '],
            p1b='@cut l8 q5 o5 d4 r4 | ',
            p1a='@pad25 l8 q8 o5 d2 | ',
            tri='@tri l8 q7 o2 e4 r4 | ',
            noi='c.......',
            dmc='k...tmll',
        ),
        'S11_S2': dict(
            bars=8,
            transpose=1,
            key=['@vox q7 o5e8. o5g8. o5e8 o5d8. o4b8. o5d8 o5c8. o5e8. o5c8 o4a+4 o4g8 r8 o5e8 o5d16 o5c8. o4a8 o4g8 o4b8 o4g4 o4g8 o4g16 o4b8. o5d8 o5c+4. r8 o5e8. o5g8. o5e8 o5d8. o4b8. o5e8 o5c8 o5c16 o4b8. o4a8 o4f+8 o4a8 o5c8 o5d8 o4a8 o5c8 o5e4 o5d8 o5c8 o4g+4 o4g4 o5c+4 o5d8. o4b4^16 ', '@cho q7 o5c8. o5e8. o5c8 o4g+8. o4e8. o4g+8 o4a8. o5c8. o4a8 o4g4 o4e8 r1 r8 o4e8 o4e16 o4g8. o4b8 o4a4. r8 o5c8. o5e8. o5c8 o4g+8. o4e8. o4g+8 o4a8 o4a16 o4g8. o4e8 o4d8 o4f+8 o4a8 o4a8 o4f8 o4a8 o5c4 o4g+8 o4g+8 o4f4 o4e4 o4a4 o4a8. o4g4^16 ', 'S4 r2. r1 r1 r1 r1 r1 r1 r1 '],
            p1b='@cut l8 q5 o4 a8 o4 a8 o4 a8 o4 a8 o5 d8 o5 d8 o5 d8 o5 d8 | o4 g8 o4 g8 o4 g8 o4 g8 o4 b-8 o4 b-8 o4 b-8 o4 b-8 | o4 a8 o4 a8 o4 a8 o4 a8 o5 d8 o5 d8 o5 d8 o5 d8 | o5 d8 o5 d8 o5 d8 o5 d8 o5 c+8 o5 c+8 o5 c+8 o5 c+8 | o5 c8 o5 c8 o5 c8 o5 c8 o5 d8 o5 d8 o5 d8 o5 d8 | o4 g8 o4 g8 o4 g8 o4 g8 o5 c8 o5 c8 o5 c8 o5 c8 | o4 a8 o4 a8 o4 a8 o4 a8 o5 d8 o5 d8 o5 d8 o5 d8 | o5 d8 o5 d8 o5 c+8 o5 c+8 o5 c8 o5 c8 o4 b8 o4 b8 | ',
            p1a='@pad25 l8 q8 o4 a2 o5 d2 | o4 g2 o4 b-4 o4 b-4 | o4 a2 o5 d2 | o5 d2 o5 c+2 | o5 c2 o5 d2 | o4 g2 o5 c2 | o4 a2 o5 d2 | o5 d4 o5 c+4 o5 c4 o4 b4 | ',
            tri='@tstac l8 q7 o2 f8 r16 o2 f16 r16 o2 f16 r8 o2 e8 r16 o2 e16 r16 o2 e16 r8 | o2 a8 r16 o2 a16 r16 o2 a16 r8 o2 g8 r16 o2 g16 o2 c8 r16 o2 c16 | o2 f8 r16 o2 f16 r16 o2 f16 r8 o2 f8 r16 o2 f16 r16 o2 f16 r8 | o2 e8 r16 o2 e16 r16 o2 e16 r8 o2 a8 r16 o2 a16 r16 o2 a16 r8 | o2 d8 r16 o2 d16 r16 o2 d16 r8 o2 a-8 r16 o2 a-16 r16 o2 a-16 r8 | o2 a8 r16 o2 a16 r16 o2 a16 r8 o2 d8 r16 o2 d16 r16 o2 d16 r8 | o2 f8 r16 o2 f16 r16 o2 f16 r8 o2 f8 r16 o2 f16 r16 o2 f16 r8 | o2 e8 r16 o2 e16 o2 a8 r16 o2 a16 o2 d8 r16 o2 d16 o2 g8 r16 o2 g16 | ',
            noi='c.hiH.hiH.hiH.hoH.hiH.hiH.hiH.hoH.hiH.hiH.hiH.hoH.hiH.hiH.hiH.hoH.hiH.hiH.hiH.hoH.hiH.hiH.hiH.hoH.hiH.hiH.hiH.hoH.heH.hoRRRRRRRR',
            dmc='k..ks..k.kk.s...k..ks...kk.ks.k.k..ks..k.kk.s...k..ks...kk.ks.k.k..ks..k.kk.s...k..ks...kk.ks.k.k..ks..k.kk.s...k.s.k.s.ssttmmll',
        ),
        'S12_tag2': dict(
            bars=2,
            transpose=1,
            key=['@vox q7 o5d+12 o5d+12 o5c12 o5d+4 o5f12 o5f12 o5d12 o5f4 q8 ~o5g1 ', '@cho q7 o5c12 o5c12 o4g+12 o5c4 o5d12 o5d12 o4a+12 o5d4 q8 ~o5e1 '],
            p1b='@cut l8 q5 o5 c2 o5 d2 | o4 g1 | ',
            p1a='@pad25 l8 q8 o5 c2 o5 d2 | o4 g1 | ',
            tri='@tri l8 q7 o2 a-4 r4 o2 b-4 r4 | o2 c4 r2. | ',
            noi='c.....c.........c...............',
            dmc='k.....k...s.s.s.k...............',
        ),
    })
