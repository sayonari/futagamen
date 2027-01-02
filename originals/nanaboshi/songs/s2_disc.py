# 2曲目: DISC DRIVER（オリジナル・円盤を多用するファンク）ホ短調 126BPM
BASS_E = "o2 l16 e8 r e r8 >e< r r e g8 a8 b8 "
BASS_A = "o1 l16 a8 r a r8 >a< r r a >c+8 e8 g8< "
BASS_C = "o2 l16 c8 r c r8 >c< r r c e8 g8 >c8< "
BASS_D = "o2 l16 d8 r d r8 >d< r r d f+8 a8 >d8< "
ST_E = "@stab o4 l16 q5 r8 b r r b r8 r8 b r g8 r8 "
ST_A = "@stab o4 l16 q5 r8 >c+< r r >c+< r8 r8 >c+< r a8 r8 "
ST_C = "@stab o4 l16 q5 r8 g r r g r8 r8 g r e8 r8 "
ST_D = "@stab o4 l16 q5 r8 a r r a r8 r8 a r f+8 r8 "
PD_E = "@pad o4 l1 b "
PD_A = "@pad o5 l1 c+ "
PD_C = "@pad o4 l1 g "
PD_D = "@pad o4 l1 a "
CH = {'E': (BASS_E, ST_E, PD_E), 'A': (BASS_A, ST_A, PD_A), 'C': (BASS_C, ST_C, PD_C), 'D': (BASS_D, ST_D, PD_D)}

def prog(names):
    return dict(tri=''.join(CH[n][0] for n in names), p1b=''.join(CH[n][1] for n in names), p1a=''.join(CH[n][2] for n in names))

def drums(n, fill=True):
    a, b = "h.hhs.hhh.hhs.ho", "k..ks..k..k.s..."
    fa, fb = "h.hhs.hhs.s.ssso", "k..ks..k..k.sttl"
    return dict(noi=a * (n - 1) + (fa if fill else a), dmc=b * (n - 1) + (fb if fill else b))

RIFF = ("@brass o5 l16 q6 e8 g8 a g e8 r8 d e g8 e8 | b8 a g a8 e8 r4 r8 >d8< |"
        "e8 g8 a g e8 r8 d e g8 a8 | b8 >d8< b a g8 ~e2 |")
RIFF2 = ("@brass o5 l16 q6 e8 g8 a g e8 r8 d e g8 e8 | b8 a g a8 e8 r4 r8 >d8< |"
         "e8 g8 a g e8 r8 >d e< b8 a8 | g8 a8 b >d e8< ~>e2< |")
SCR_A = "r2 r4 U8 D8 | r2 r8 S8 r4 | r2 r4 U8 D8 | r1 |" + "r2 r4 U8 D8 | r2 r8 S8 r4 | r2 r4 D8 U8 | r1 "
B_MEL = ("@lead o5 l8 q7 g4 e g >c4< g4 | a4 f+ a >d4< a4 | b4 g b >e4< b4 | {l16 b a g f+ e d <b a>} ~b2 |"
         "@lead o5 l8 q7 g4 e g >c4< g4 | a4 f+ a >d4< a4 | [gb]4 r [gb] r [gb] r4 | r1 ")
B_SCR = "r1 r1 r1 r1 | r1 r1 r2 r4 U8 D8 | U8 D8 U8 D8 Z2 "
INTRO = "r1 | r2 U8 D8 U8 D8 | r1 | K8 K8 N4 U8 D8 Z4 "
JAM = "@chip o5 l16 q7 ?e8 ?g8 ?a ?g ?e8 r8 ?d ?e ?g8 ?a8 | ?b8 ?a ?g ?a8 ?e8 r4 ?e ?g ?a ?b | ?>d8< ?b ?a ?g8 ?e8 ?d ?e ?g ?a ?b8 ?a8 | ?g8 ?e8 ?d8 ?e8 ?e2 "
OUT = "@brass o5 l16 q6 e8 g8 a g e8 r8 d e g8 a8 | b8 >d8< b a g8 Z2 "

# ---------------------------------------------------------------- 譜面（書き方は tools/songc.py の頭．1=左 2=下 3=B 4=A）
# 主役は円盤．リフの終わりの16分（d e g e）を左手だけで転がし，そのあいだ右手は SELECT へ行く．Bメロの最後の小節は円盤だけのソロ
# やさしい・ふつうは，円盤の前を休みにして，1小節おきに「休んで，こする」を置く
_E = {'a': "2 - 4 - - - - 2 -", 'b': "4 - - 3 - -", 'c': "2 - 4 - - - - 3 -", 'd': "3 - 2 - - 3"}
_N = {'a': "2 3 4 - 2 1 - - 2", 'b': "4 3 - 3 1 4", 'c': "2 3 4 - 2 1 - - 2", 'd': "3 4 3 - 1 3"}
_H = {'a': "2 3 4 3 2 1 2 1 2", 'b': "4 3 2 3 1 4", 'c': "2 3 4 3 2 1 2 1 2", 'd': "3 4 3 2 1 3"}
def _riff(k, t7=None, t8=None):
    b = [k[x] for x in 'abcdabcd']
    return ' | '.join(b[:6] + [t7 or b[6], t8 or b[7]])
CHART = {
    'intro': ("1 4 -", "1 2 4", "1 2 4"),
    'A': (_riff(_E), _riff(_N), _riff(_H)),
    'A2': (_riff(_E, "2 - 4 - - 4 - - -", "1 - 3 - - 4"), _riff(_N, "2 3 4 - 2 3 - - 3", "1 2 3 - 4 4"), _riff(_H, "2 3 4 3 2 3 4 3 3", "1 1 2 3 4 4")),
    'B': ("2 1 - 3 2 | 2 1 - 4 2 | 3 1 - 4 2 | 4 - - - 2 - - - 4 | 2 1 - 3 2 | 2 1 - 4 2 | 3 3 -",
          "2 1 2 3 2 | 2 1 2 4 2 | 3 2 3 4 3 | 4 - 3 - 2 - 1 - 4 | 2 1 2 3 2 | 2 1 2 4 2 | 23 23 -",
          "2 1 2 3 2 | 2 1 2 4 2 | 3 2 3 4 3 | 4 3 2 1 4 3 2 1 4 | 2 1 2 3 2 | 2 1 2 4 2 | 23 34 12"),
    'out': ("2 - 4 - - - - 2 - | 3 - - - -", "2 3 4 - 2 1 - - 2 | 3 4 3 - 1", "2 3 4 3 2 1 2 1 2 | 3 4 3 2 1"),
}

SONG = dict(
    chart=CHART,
    parts=[('はじめ', 4), ('リフ1', 8), ('リフ2', 8), ('ソロ', 8), ('ジャム', 4), ('リフ3', 8), ('おわり', 2)],      # 七つの区間：名前と小節数（4拍で1）
    sparkle=dict(inst='stab', pat=[2, 1, 3, 0], div=48, low=72), hat=2,
    title="DISC DRIVER", bpm=126, stage=2,
    seq="intro A A2 B jam A2 out",
    sections={
        'intro': dict(bars=4, key=INTRO, tri=(BASS_E + BASS_A) * 2, **drums(4)),
        'A': dict(bars=8, key=[RIFF + RIFF, SCR_A], **prog(['E', 'A', 'E', 'A'] * 2), **drums(8)),
        'A2': dict(bars=8, key=[RIFF + RIFF2, SCR_A], **prog(['E', 'A', 'E', 'A'] * 2), **drums(8)),
        'B': dict(bars=8, key=[B_MEL, B_SCR], **prog(['C', 'D', 'E', 'E', 'C', 'D', 'E', 'E']), **drums(8)),
        'jam': dict(bars=4, key=JAM, jam=dict(beat=0, beats=15, scale="o5 e g a b >d e g", inst='chip'),
                    **prog(['E', 'A', 'E', 'A']), **drums(4)),
        'out': dict(bars=2, key=OUT, **prog(['E', 'A']), **drums(2, False)),
    })
