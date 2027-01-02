# ZEROBYOU FLIGHT（自作曲）．作曲用の譜面から，このゲームの声部へ置き換えて書き出したもの
# 声部の置き換え: 歌とハモリ = キー音，白玉・合いの手 = 自動で鳴るキー音，内声の上 = 伴奏パルス，内声の下とパルス2の刻み = 捨てた（7 セクション分・0 音）
# ---------------------------------------------------------------- 譜面（書き方は tools/songc.py の頭．1=左 2=下 3=B 4=A）
# いちばん速い曲．4分を2つ押し（13・24・34）で踏み，裏の8分は反対の手で受ける．サビの「4分・8分・付点」の型は 13 2 3 24 で通す
_S = ["3 1 3 24", "34 3 2 1 13", "24 1 3 24", "3 1 2", "13 2 3 24", "34 2 4 1 13", "24 1 3 4 12", "24"]
_Sn = ["@4,6,12*", "@0*,4,8,12", "@0,4,6,12", "@0,12", "@0,4,6,12*", "@0*,4,8,12", "@0,4,6,12", "@0"]
_Se = ["@12", "@0,6,12", "@0,6,12", "@0", "@0,6,12", "@0,6,12", "@0,6,12", "@0"]
_R = ["34 2 3 13", "24 1 3 24", "13 2 4 13", "24 24 13 24", "13 13 24 34", "24 24 13 12", "24"]
_Rn = ["@0*,4,12", "@0,4,6,12", "@0,4,6,12*", "@0*,4,12", "@0*,4,12*", "@0,4,6,12", "@0"]
_Re = ["@0,6,12"] * 6 + ["@0"]
def _j(*a): return ' | '.join(x for y in a for x in ([y] if isinstance(y, str) else y))
CHART = {
    'S1_S0': (_j(_Se), _j(_Sn), _j(_S)),
    'S2_A': (_j("@0,4,8", "@0,4,8", "@0,4,8", "@0", "@0,4,8", "@0,4,8", "@0,6,12", "@0,6"),
             _j("@4,6,8,14", "@0,4,6,8", "@0,4,6,8,14", "@0", "@0,2,4,8,14", "@0,4,6,8", "@0*,4,12*", "@0,6"),
             _j("1 2 4 2 3 4", "1 2 4 2 3", "1 2 4 2 1 3", "4", "1 2 4 2 3 4", "1 2 4 2 4", "13 13 24 24", "13 13 24")),
    'S3_B': (_j("@8,12", "@0,8", "@0,6,12", "@0,8"), _j("@4,8,12", "@0,4,8,12", "@0*,4,12*", "@0,8"), _j("1 2 4 3", "4 3 1 3", "13 13 24 34", "4 12")),
    'S4_S': (_j(_Se, "@0,6,12", _Re), _j(_Sn, "@0,4,6,12*", _Rn), _j(_S, "13 2 3 24", _R)),
    'S5_D': ("@0,8 | @0,8 | @0,8 | @0,8", "@0,8 | @0,8 | @0,6,8 | @0,8", "4 2 | 4 1 | 4 3 2 | 4 1"),
    'S6_S2': (_j("@12", _Re), _j("@4,6,12*", _Rn), _j("3 1 3 24", _R)),
    'S7_out': ("@0,8 | @0", "@0,4,8* | @0", "13 13 24 | 24"),
}

SONG = dict(
    chart=CHART,
    parts=[('はじめ', 9), ('Aメロ', 8), ('Bメロ', 4), ('サビ1', 8), ('サビ2', 8), ('Cメロ', 4), ('大サビ', 10)],      # 七つの区間：名前と小節数（4拍で1）
    sparkle=dict(inst='echopluck', pat=[0, 1, 2, 3, 2, 1], div=24, low=77), pad='strpad', hat=3,
    title='ZEROBYOU FLIGHT', bpm=200, stage=1, kit='lab', dmc_kit='band',
    max_silence=0.5,          # キメのあとの全休止（意図した無音）の長さの上限（秒）
    seq='S0_fill S1_S0 S2_A S3_B S4_S S5_D S6_S2 S7_out',
    sections={
        'S0_fill': dict(
            bars=1,
            transpose=2,
            noi='c.......RRRRRRRR',
            dmc='k...k...ssssttll',
        ),
        'S1_S0': dict(
            bars=8,
            transpose=2,
            key=['@vox q7 o5c4 o4a8 o5c4. o5d4 o5e4 o5d8 o5c8 o4b4 o4g4 o4a4 o4f8 o4a4. o4b4 q8 ~o5c2^8 r8 q7 o4a+8 o5c8 o5c4 o4a8 o5c4. o5d4 o5e4 o5d8 o5e4. o5c4 o5d4 o5c8 o5d4 o5d+8 o4b4 q8 ~o5c2. r4 ', '@vox25 q7 o4g4 o4e8 o4g4. o4b4 o5c4 o4b8 o4a8 o4g4 o4e4 o4f4 o4d8 o4f4. o4g4 q8 ~o4g2^8 r4. q7 o4a4 o4f8 o4a4. o4b4 o4g+4 o4g+8 o4g+8 o4a4 o4a4 o4a4 o4a8 o4a4 o4g8 o4g4 q8 ~o4e2. r4 ', 'S4 r2. r1 r1 r1 r1 r1 r1 r1 '],
            p1b='@ep l8 q5 o4 g8 o4 g8 o4 g8 o4 g8 o4 g8 o4 g8 o4 g8 o4 g8 | o4 g8 o4 g8 o4 g8 o4 g8 o4 g8 o4 g8 o4 g8 o4 g8 | o5 c8 o5 c8 o5 c8 o5 c8 o5 d8 o5 d8 o5 d8 o5 d8 | o4 g8 o4 g8 o4 g8 o4 g8 o4 b-8 o4 b-8 o4 b-8 o4 b-8 | o5 c8 o5 c8 o5 c8 o5 c8 o5 d8 o5 d8 o5 d8 o5 d8 | o5 d8 o5 d8 o5 d8 o5 d8 o4 g8 o4 g8 o4 g8 o4 g8 | o5 c8 o5 c8 o5 c8 o5 c8 o4 b8 o4 b8 o4 b8 o4 b8 | o4 g4 r2. | ',
            p1a='@pad25 l8 q8 o4 g2 o4 g2 | o4 g2 o4 g2 | o5 c2 o5 d2 | o4 g2 o4 b-2 | o5 c2 o5 d2 | o5 d2 o4 g2 | o5 c2 o4 b2 | o4 g1 | ',
            tri='@tri l8 q7 o2 c8 o2 g8 o3 c8 o2 g8 o2 b8 o3 f+8 o3 b8 o3 f+8 | o2 a8 o3 e8 o3 a8 o3 e8 o2 g8 o3 d8 o3 g8 o3 d8 | o2 f8 o3 c8 o3 f8 o3 c8 o2 g8 o3 d8 o3 g8 o3 d8 | o2 c8 o2 g8 o3 c8 o2 g8 o2 c8 o2 g8 o3 c8 o2 g8 | o2 f8 o3 c8 o3 f8 o3 c8 o2 f8 o3 c8 o3 f8 o3 c8 | o2 e8 o2 b8 o3 e8 o2 b8 o2 a8 o3 e8 o3 a8 o3 e8 | o2 d8 o2 a8 o3 d8 o2 a8 o2 c+8 o2 a-8 o3 c+8 o2 a-8 | o2 c8 o2 g8 o3 c8 o2 g8 o2 c8 o2 g8 o2 b-8 o2 g8 | ',
            noi='c.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.RRRRc.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.c...c...c...............',
            dmc='k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.sksks.k.s.k.s.k.s.tmllk.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k...k.s.k.......s.s.sstm',
        ),
        'S2_A': dict(
            bars=8,
            transpose=-1,
            key=['@vox q7 o4e8 o4e8 o4g8 o4e8 o4f+4 r8 o4a8 o4a+8 o4a+8 o5d8 o4a+8 o5c4 r1 r1 r4 o4e8 o4e8 o4g8 o4e8 o4f+4 r8 o4a8 o4a+8 o4a+8 o5d8 o4a+8 o5e4 r4 o5c4 o5c8 o5c4. o5d4 o5e4 r8 o5e8 o5e4 r4 ', 'r1 r1 @vox25 q7 o4a8 o4a8 o5c8 o4a8 o4g+4 r8 o4b8 q8 ~o5c2 r1 r1 r2 q7 o4a4 o4a8 o4a4. o4g4 o4g+4 r8 o4g+8 o4b4 r4 ', 'S4 r2. r1 r1 r1 r1 r1 r1 r1 '],
            p1b='@cut l8 q5 r8 o4 g8 r8 o4 g8 r8 o5 c8 r8 o5 c8 | r8 o4 b-8 r8 o4 b-8 r8 o4 b-8 r8 o4 b-8 | r8 o4 a8 r8 o4 a8 r8 o5 d8 r8 o5 d8 | r8 o4 g8 r8 o4 g8 r8 o4 g8 r8 o4 g8 | r8 o4 g8 r8 o4 g8 r8 o5 c8 r8 o5 c8 | r8 o4 b-8 r8 o4 b-8 r8 o4 b-8 r8 o4 b-8 | o4 a2 o5 c2 | o5 d4 r8 o5 d8 o5 d4 r4 | ',
            p1a='@pad25 l8 q8 o4 g2 o5 c2 | o4 b-2 o4 b-2 | o4 a2 o5 d2 | o4 g1 | o4 g2 o5 c2 | o4 b-2 o4 b-2 | o4 a2 o5 c2 | o5 d2 o5 d4 r4 | ',
            tri='@tri l8 q7 o2 a8. o2 a8. o2 a8 o2 d8. o2 d8. o2 d8 | o2 g8. o2 g8. o2 g8 o2 c8. o2 c8. o2 c8 | o2 f8. o2 f8. o2 f8 o2 e8. o2 e8. o2 e8 | o2 a8. o2 a8. o2 a8 ^8 o2 a8 r8 o2 a8 | o2 a8. o2 a8. o2 a8 o2 d8. o2 d8. o2 d8 | o2 g8. o2 g8. o2 g8 o2 c8. o2 c8. o2 c8 | o2 f4 o2 f8 o2 f8 o2 g4 o2 g8 o2 g8 | o2 e4 r8 o2 e8 o2 e4 r4 | ',
            noi='H.hih.hiH.hih.hiH.hih.hiH.hih.hiH.hih.hiH.hih.hiH.hih.hiH.hih.hiH.hih.hiH.hih.hiH.hih.hiH.hih.hiH.hih.hiH.hih.hic...c.H.c.......',
            dmc='k.....k.s.......k..k....s.....k.k.....k.s.......k..k....s.....k.k.....k.s.......k..k....s.....k.k...k...k...s.s.k...k.s.k.......',
        ),
        'S3_B': dict(
            bars=4,
            transpose=-1,
            key=['@vox q7 o4f4 o4a4 o5d4 o4b4 r1 o5d4 o5d8 o5d4. o5e4 q8 ~o5e2 q7 o5d+4 r4 ', 'r1 @vox25 q7 o5e4 o5c4 o4a4 o5c4 o4b4 o4b8 o4b4. o4g+4 q8 ~o5c2 q7 o5c+4 r4 ', 'S4 r2. r1 r1 r1 '],
            p1b='@ep l8 q8 o5 c2 o4 b2 | o4 g2 o4 a2 | o4 a8 o4 a8 o4 a8 o4 a8 o5 d8 o5 d8 o5 d8 o5 d8 | o4 g2 o5 c+4 r4 | ',
            p1a='@pad25 l8 q8 o5 c2 o4 b2 | o4 g2 o4 a2 | o4 a2 o5 d2 | o4 g2 o5 c+4 r4 | ',
            tri='@tri l8 q7 o2 d2 o2 g2 | o2 c2 o2 f2 | o2 b8 o2 b8 o2 b8 o3 b8 o2 e8 o2 e8 o2 e8 o3 e8 | o2 a2 o2 e-4 r4 | ',
            noi='e.......e.......e.......e.......RRRRRRRRRRRRRRRRc.......c.......',
            dmc='k.....t.s...m.l.k.....t.s...m.l.k...k...k.k.k.k.k.......k...s...',
        ),
        'S4_S': dict(
            bars=16,
            transpose=2,
            key=['@vox q7 o5c4 o4a8 o5c4. o5d4 o5e4 o5d8 o5c8 o4b4 o4g4 o4a4 o4f8 o4a4. o4b4 q8 ~o5c2^8 r8 q7 o4a+8 o5c8 o5c4 o4a8 o5c4. o5d4 o5e4 o5d8 o5e4. o5c4 o5d4 o5c8 o5d4 o5d+8 o4b4 q8 ~o5c2. r4 q7 o5c4 o4a8 o5c4. o5d4 o5e4 o5d8 o5c+4. o4a4 o4a4 o4f8 o4a4. o4b4 o4b4 o4g8 o4b4. o5c4 o5c4 o5c8 o5c4. o4a4 o4b4 o4b8 o5c+4. o5e4 o5d4 o5d8 o5c4. o4b4 q8 ~o5c2 r2 ', '@vox25 q7 o4g4 o4e8 o4g4. o4b4 o5c4 o4b8 o4a8 o4g4 o4e4 o4f4 o4d8 o4f4. o4g4 q8 ~o4g2^8 r4. q7 o4a4 o4f8 o4a4. o4b4 o4g+4 o4g+8 o4g+8 o4a4 o4a4 o4a4 o4a8 o4a4 o4g8 o4g4 q8 ~o4e2. r4 q7 o4a4 o4f8 o4a4. o4b4 o5c4 o4b8 o4a4. o4e4 o4f4 o4d8 o4f4. o4g4 o4g4 o4e8 o4g4. o4a4 o4a4 o4a8 o4a4. o4a4 o4g4 o4g8 o4a4. o4a4 o4a4 o4a8 o4a4. o4g4 q8 ~o4e2 r2 ', 'S4 r2. r1 r1 r1 r1 r1 r1 r1 r1 r1 r1 r1 r1 r1 r1 r1 '],
            p1b='@ep l8 q8 o4 g8 o4 g8 o4 g8 o4 g8 o4 g8 o4 g8 o4 g8 o4 g8 | o4 g8 o4 g8 o4 g8 o4 g8 o4 g8 o4 g8 o4 g8 o4 g8 | o5 c8 o5 c8 o5 c8 o5 c8 o5 d8 o5 d8 o5 d8 o5 d8 | o4 g8 o4 g8 o4 g8 o4 g8 o4 b-8 o4 b-8 o4 b-8 o4 b-8 | o5 c8 o5 c8 o5 c8 o5 c8 o5 d8 o5 d8 o5 d8 o5 d8 | o5 d8 o5 d8 o5 d8 o5 d8 o4 g8 o4 g8 o4 g8 o4 g8 | o5 c8 o5 c8 o5 c8 o5 c8 o4 b8 o4 b8 o4 b8 o4 b8 | o4 g4 r2. | o5 c8 o5 c8 o5 c8 o5 c8 o5 d8 o5 d8 o5 d8 o5 d8 | o5 d8 o5 d8 o5 d8 o5 d8 o5 c+8 o5 c+8 o5 c+8 o5 c+8 | o5 c8 o5 c8 o5 c8 o5 c8 o4 b8 o4 b8 o4 b8 o4 b8 | o5 d8 o5 d8 o5 d8 o5 d8 o4 g8 o4 g8 o4 g8 o4 g8 | o4 a8 o4 a8 o4 a8 o4 a8 o4 a8 o4 a8 o4 a8 o4 a8 | o5 d8 o5 d8 o5 d8 o5 d8 o5 c+8 o5 c+8 o5 c+8 o5 c+8 | o5 c2 o5 c4 o4 b4 | o4 g4 r4 r2 | ',
            p1a='@pad25 l8 q8 o4 g2 o4 g2 | o4 g2 o4 g2 | o5 c2 o5 d2 | o4 g2 o4 b-2 | o5 c2 o5 d2 | o5 d2 o4 g2 | o5 c2 o4 b2 | o4 g1 | o5 c2 o5 d2 | o5 d2 o5 c+2 | o5 c2 o4 b2 | o5 d2 o4 g2 | o4 a2 o4 a2 | o5 d2 o5 c+2 | o5 c2 o5 c4 o4 b4 | o4 g2 r2 | ',
            tri='@tri l8 q7 o2 c8 o2 g8 o3 c8 o2 g8 o2 b8 o3 f+8 o3 b8 o3 f+8 | o2 a8 o3 e8 o3 a8 o3 e8 o2 g8 o3 d8 o3 g8 o3 d8 | o2 f8 o3 c8 o3 f8 o3 c8 o2 g8 o3 d8 o3 g8 o3 d8 | o2 c8 o2 g8 o3 c8 o2 g8 o2 c8 o2 g8 o3 c8 o2 g8 | o2 f8 o3 c8 o3 f8 o3 c8 o2 f8 o3 c8 o3 f8 o3 c8 | o2 e8 o2 b8 o3 e8 o2 b8 o2 a8 o3 e8 o3 a8 o3 e8 | o2 d8 o2 a8 o3 d8 o2 a8 o2 c+8 o2 a-8 o3 c+8 o2 a-8 | o2 c8 o2 g8 o3 c8 o2 g8 o2 c8 o2 g8 o2 b-8 o2 g8 | o2 f8 o3 c8 o3 f8 o3 c8 o2 f8 o3 c8 o3 f8 o3 c8 | o2 e8 o2 b8 o3 e8 o2 b8 o2 a8 o3 e8 o3 a8 o3 e8 | o2 d8 o2 a8 o3 d8 o2 a8 o2 g8 o3 d8 o3 g8 o3 d8 | o2 e8 o2 b8 o3 e8 o2 b8 o2 a8 o3 e8 o3 a8 o3 e8 | o2 f+8 o3 c+8 o3 f+8 o3 c+8 o2 f8 o3 c8 o3 f8 o3 c8 | o2 e8 o2 b8 o3 e8 o2 b8 o2 a8 o3 e8 o3 a8 o3 e8 | o2 d2 o2 g4 o2 g4 | o2 c4 r4 r2 | ',
            noi='c.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.RRRRc.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.c...c...c...............c.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.c...RRRRc...............',
            dmc='k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.sksks.k.s.k.s.k.s.tmllk.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k...k.s.k.......s.s.sstmk.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.kkskkss.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k...ssslk.s.............',
        ),
        'S5_D': dict(
            bars=4,
            transpose=-1,
            key=['@vox q8 ~o5c2 ~o4a2 ~o4b2 ~o4g2 o5e4. o5d8 ~o5c+2 ~o5d2 o5d+4 r4 ', 'S4 r2. r1 r1 r1 '],
            p1b='@ep l8 q8 o4 a1 | o5 d1 | o5 d2 o5 c+2 | o5 c2 o5 c+4 r4 | ',
            p1a='@pad25 l8 q8 o4 a1 | o5 d1 | o5 d2 o5 c+2 | o5 c2 o5 c+4 r4 | ',
            tri='@tri l8 q7 o2 f1 | o2 f1 | o2 e2 o2 a2 | o2 d2 o2 e-4 r4 | ',
            noi='r.......r.......r.......r.......r.......r.......r.......RRRR....',
            dmc='........................................................sssl....',
        ),
        'S6_S2': dict(
            bars=8,
            transpose=2,
            key=['@vox q7 o5c4 o4a8 o5c4. o5d4 o5e4 o5d8 o5c+4. o4a4 o4a4 o4f8 o4a4. o4b4 o4b4 o4g8 o4b4. o5c4 o5c4 o5c8 o5c4. o4a4 o4b4 o4b8 o5c+4. o5e4 o5d4 o5d8 o5c4. o4b4 q8 ~o5c2 r2 ', '@vox25 q7 o4a4 o4f8 o4a4. o4b4 o5c4 o4b8 o4a4. o4e4 o4f4 o4d8 o4f4. o4g4 o4g4 o4e8 o4g4. o4a4 o4a4 o4a8 o4a4. o4a4 o4g4 o4g8 o4a4. o4a4 o4a4 o4a8 o4a4. o4g4 q8 ~o4e2 r2 ', 'S4 r2. r1 r1 r1 r1 r1 r1 r1 '],
            p1b='@ep l8 q8 o5 c8 o5 c8 o5 c8 o5 c8 o5 d8 o5 d8 o5 d8 o5 d8 | o5 d8 o5 d8 o5 d8 o5 d8 o5 c+8 o5 c+8 o5 c+8 o5 c+8 | o5 c8 o5 c8 o5 c8 o5 c8 o4 b8 o4 b8 o4 b8 o4 b8 | o5 d8 o5 d8 o5 d8 o5 d8 o4 g8 o4 g8 o4 g8 o4 g8 | o4 a8 o4 a8 o4 a8 o4 a8 o4 a8 o4 a8 o4 a8 o4 a8 | o5 d8 o5 d8 o5 d8 o5 d8 o5 c+8 o5 c+8 o5 c+8 o5 c+8 | o5 c2 o5 c4 o4 b4 | o4 g4 r4 r2 | ',
            p1a='@pad25 l8 q8 o5 c2 o5 d2 | o5 d2 o5 c+2 | o5 c2 o4 b2 | o5 d2 o4 g2 | o4 a2 o4 a2 | o5 d2 o5 c+2 | o5 c2 o5 c4 o4 b4 | o4 g2 r2 | ',
            tri='@tri l8 q7 o2 f8 o3 c8 o3 f8 o3 c8 o2 f8 o3 c8 o3 f8 o3 c8 | o2 e8 o2 b8 o3 e8 o2 b8 o2 a8 o3 e8 o3 a8 o3 e8 | o2 d8 o2 a8 o3 d8 o2 a8 o2 g8 o3 d8 o3 g8 o3 d8 | o2 e8 o2 b8 o3 e8 o2 b8 o2 a8 o3 e8 o3 a8 o3 e8 | o2 f+8 o3 c+8 o3 f+8 o3 c+8 o2 f8 o3 c8 o3 f8 o3 c8 | o2 e8 o2 b8 o3 e8 o2 b8 o2 a8 o3 e8 o3 a8 o3 e8 | o2 d2 o2 g4 o2 g4 | o2 c4 r4 r2 | ',
            noi='c.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.h.c...RRRRc...............',
            dmc='k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.kkskkss.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k.s.k...ssslk.s.............',
        ),
        'S7_out': dict(
            bars=2,
            transpose=2,
            key=['@brass q7 o5c8 r8 o5c8 r8 o5d4 r4 q8 ~o5e1 ', '@brass q7 o4a8 r8 o4a8 r8 o4b4 r4 q8 ~o5c1 '],
            p1b='@cut l8 q5 o5 c8 r8 o5 c8 r8 o5 d4 r4 | o4 g1 | ',
            p1a='@pad25 l8 q8 o5 c2 o5 d2 | o4 g1 | ',
            tri='@tri l8 q7 o2 f8 r8 o2 f8 r8 o2 g4 r4 | o2 c1 | ',
            noi='c...c...c.......c...............',
            dmc='k...k...k.s.sstlk...............',
        ),
    })
