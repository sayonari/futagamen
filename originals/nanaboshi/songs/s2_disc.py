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

SONG = dict(
    title="DISC DRIVER", bpm=126, stage=2, levels=(2, 5, 7),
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
