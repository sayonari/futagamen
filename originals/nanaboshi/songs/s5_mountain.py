# 5曲目: MOUNTAIN KING RUSH（グリーグ「山の魔王の宮殿にて」の編曲．原曲は著作権切れ）ロ短調・だんだん速くなる
T1 = "o3 l8 b >c+ d e f+ d f+4 | f d f4 e c+ e4 | <b> c+ d e f+ d f+ b | a f+ d f+ a2 "
T2 = "o4 l8 f+ g+ a+ b o5 c+ o4 a+ o5 c+4 | d o4 a+ o5 d4 c+ o4 a+ o5 c+4 | o4 f+ g+ a+ b o5 c+ o4 a+ o5 c+4 | d o4 a+ o5 d4 c+2 "
T1H = T1.replace("o3", "o4")           # 1オクターブ上
B1 = "o2 l4 b <f+> b <f+> | b <f+> b <f+> | b <f+> b <f+> | d a d a "
B2 = "o2 l4 f+ c+ f+ c+ | f+ c+ f+ c+ | f+ c+ f+ c+ | f+ c+ f+2 "
B1R = "o2 l8 b b <f+ f+> b b <f+ f+> | b b <f+ f+> b b <f+ f+> | b b <f+ f+> b b <f+ f+> | d d a a d d a a "
B2R = "o2 l8 f+ f+ c+ c+ f+ f+ c+ c+ | f+ f+ c+ c+ f+ f+ c+ c+ | f+ f+ c+ c+ f+ f+ c+ c+ | f+ f+ c+ c+ f+2 "
S1 = "@stab o4 l8 q5 r d r d r d r d | r d r d r c+ r c+ | r d r d r d r d | r f+ r f+ r f+ r f+ "
S2 = "@stab o4 l8 q5 r a+ r a+ r a+ r a+ | r a+ r a+ r a+ r a+ | r a+ r a+ r a+ r a+ | r a+ r a+ r a+ r4 "
P1 = "@pad o4 l1 d | d | d | f+ "
P2 = "@pad o4 l1 a+ | a+ | a+ | a+ "

def key(m, inst):
    return "@%s q6 %s" % (inst, m)
def dr(a, b, n=4, fa=None, fb=None):
    return dict(noi=a * (n - 1) + (fa or a), dmc=b * (n - 1) + (fb or b))
D_SOFT = dr("h...h...h...h...", "k.......k.......")
D_MID = dr("h.h.h.h.h.h.h.h.", "k...s...k...s...", fa="h.h.h.h.s.s.s.s.", fb="k...s...k...sttl")
D_HARD = dr("h.hhh.hhh.hhh.hh", "k.k.s...k.k.s...", fa="h.hhh.hhssssssss", fb="k.k.s...k.k.sttl")
SC_A = "r1 r1 r1 r2 S4 r4 "
SC_B = "S4 r2. | r1 | S4 r2. | r2 U8 D8 r4 "
SC_C = "U8 D8 r2. | r1 | U8 D8 r2. | r2 U8 D8 U8 D8 "
FIN = "@brass o4 l8 q6 b r b r b r b r | [b>d f+<]4 r4 [b>d f+<]4 r4 | [f+ a+>c+<]4 r4 [f+ a+>c+<]4 r4 | @bell o5 q8 ~b1 "
FIN_S = "r1 | r1 | r1 | Z1 "

# ---------------------------------------------------------------- 譜面（書き方は tools/songc.py の頭．1=左 2=下 3=B 4=A）
# しのび足の音型はいつも左から右へ登る．だんだん速くなるので，途中（d1）から指づかいを左右交互の登り（1 2 1 3 4）へ切り替える
# 小節の頭の円盤は「左手で足音，右手で SELECT」．4小節目の終わりは必ず円盤で締める
_A = "1 2 3 3 4 2 4"; _A3 = "1 2 3 3 4 2 3 4"; _D = "1 2 1 3 4 2 4"; _D3 = "1 2 1 3 4 2 3 4"; _M = "4 2 4 3 1 3"; _Z = "3 2 1 2 4"
_NA = "1 2 3 - 4 2 4"; _NA3 = "1 2 3 - 4 2 3 -"; _ND = "1 - 2 - 4 2 4"; _ND3 = "1 - 2 - 4 2 4 -"
_EA = "1 - 2 - 4 - 4"; _EA3 = "1 - 2 - 4 - 4 -"; _EE = "1 - 3 - 2 - -"; _EE3 = "1 - 3 - 2 - - -"
def _j(*a): return ' | '.join(a)
CHART = {
    'a1': (_j(_EA, "4 - 4 3 - 3", _EA3, "3 - 1 - 4"), _j(_NA, _M, _NA3, "3 - 1 2 4"), _j(_A, _M, _A3, _Z)),
    'a2': (_j(_EA, "4 - 4 3 - 3", _EA3, "3 - 1 - -"), _j(_NA, _M, _NA3, "3 - 1 - -"), _j(_A, _M, _A3, _Z)),
    'b1': (_j(_EA, "4 - 4 3 - 3", _EA, "4 - 4 3"), _j(_NA, _M, _NA, "4 2 4 -"), _j(_A, _M, _A, "4 2 4 3")),
    'b2': (_j(_EA, "4 - 4 3 - 3", _EA3, "3 - 1 - -"), _j(_NA, _M, _NA3, "3 - 1 2 4"), _j(_A, _M, _A3, _Z)),
    'c1': (_j(_EA, "4 - 4 3 - 3", _EA3, "3 - 1 - 4"), _j(_NA, _M, _NA3, "3 - 1 2 4"), _j(_A, _M, _A3, _Z)),
    'c2': (_j(_EA, "4 - 4 3 - 3", _EA, "4 - 4 -"), _j(_NA, _M, _NA, "4 2 4 3"), _j(_A, _M, _A, "4 2 4 3")),
    'd1': (_j(_EA, "4 - 4 3 - 3", _EA3, "3 - 1 - 4"), _j(_ND, _M, _ND3, "4 - 1 - 4"), _j(_D, _M, _D3, _Z)),
    'd2': (_j(_EA, "4 - 4 3 - 3", _EA3, "3 - 1 - -"), _j(_ND, _M, _ND3, "4 - 1 - 4"), _j(_D, _M, _D3, _Z)),
    'e1': (_j(_EE, "4 - 2 3 - -", _EE, "4 - 2 3"), _j(_ND, _M, _ND, "4 2 4 3"), _j(_D, _M, _D, "4 2 4 3")),
    'e2': (_j(_EE, "4 - 2 3 - -", _EE3, "3 - 1 - 4"), _j(_ND, _M, _ND3, "4 - 1 - 4"), _j(_D, _M, _D3, _Z)),
    'fin': ("1 3 2 4 | 2 2 | 1 1 | 4", "1 2 3 4 | 24 24 | 13 13 | 4", "1 2 3 4 | 134 134 | 124 124 | 4"),
}

SONG = dict(
    chart=CHART,
    echo=14,                       # こだまの遅れ（フレーム）．速さが変わる曲なので，まん中あたりの付点8分に固定
    parts=[('忍び足', 8), ('早足', 8), ('駆け足', 8), ('全力', 8), ('暴走1', 4), ('暴走2', 4), ('おわり', 4)],      # 七つの区間：名前と小節数（4拍で1）
    sparkle=dict(inst='marimba', pat=[0, 2, 1, 2], div=24, low=72), hat=3,
    title="MOUNTAIN RUSH", bpm=100, stage=4,
    seq="a1 a2 b1 b2 c1 c2 d1 d2 e1 e2 fin",
    sections={
        'a1': dict(bars=4, bpm=100, key=key(T1, 'pluck'), tri=B1, p1a=P1, p1b=S1, **D_SOFT),
        'a2': dict(bars=4, bpm=106, key=[key(T1, 'pluck'), SC_A], tri=B1, p1a=P1, p1b=S1, **D_SOFT),
        'b1': dict(bars=4, bpm=116, key=[key(T2, 'pluck'), SC_A], tri=B2, p1a=P2, p1b=S2, **D_MID),
        'b2': dict(bars=4, bpm=124, key=[key(T1H, 'lead'), SC_B], tri=B1, p1a=P1, p1b=S1, **D_MID),
        'c1': dict(bars=4, bpm=136, key=[key(T1H, 'lead'), SC_B], tri=B1R, p1a=P1, p1b=S1, **D_MID),
        'c2': dict(bars=4, bpm=146, key=[key(T2, 'lead'), SC_B], tri=B2R, p1a=P2, p1b=S2, **D_HARD),
        'd1': dict(bars=4, bpm=158, key=[key(T1H, 'brass'), SC_C], tri=B1R, p1a=P1, p1b=S1, **D_HARD),
        'd2': dict(bars=4, bpm=168, key=[key(T1H, 'brass'), SC_C], tri=B1R, p1a=P1, p1b=S1, **D_HARD),
        'e1': dict(bars=4, bpm=180, key=[key(T2, 'brass'), SC_C], tri=B2R, p1a=P2, p1b=S2, **D_HARD),
        'e2': dict(bars=4, bpm=192, key=[key(T1H, 'brass'), SC_C], tri=B1R, p1a=P1, p1b=S1, **D_HARD),
        'fin': dict(bars=4, bpm=192, key=[FIN, FIN_S], tri="o2 l8 b b b b b b b b | b4 r4 b4 r4 | f+4 r4 f+4 r4 | l1 b ",
                    noi="h.h.h.h.h.h.h.h.c.......c.......c.......c.......c...............", dmc="k.k.k.k.k.k.k.k.k.......k.......k.......k.......k..............."),
    })
