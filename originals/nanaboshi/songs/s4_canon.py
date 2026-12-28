# 4曲目: CANON NEBULA（パッヘルベル「カノン」の編曲．原曲は著作権切れ）ニ長調 96BPM・長押しとジャム
BASS = "o2 l2 d <a | b f+ | g >d | <g a> "
BASS8 = "o2 l8 d >d< d >d< <a >a< a >a | <b >b< b >b< f+ >f+< f+ >f+ | <g >g< g >g d >d< d >d< | <g >g< g >g< a >a< a >a "

def ar(a, b, c):
    return "%s %s %s %s %s %s %s %s " % (a, b, c, b, a, b, c, b)
ARP = "@arp o4 l16 " + ar('d', 'f+', 'a') + ar('c+', 'e', 'a') + ar('d', 'f+', 'b') + ar('c+', 'f+', 'a') + ar('d', 'g', 'b') + ar('d', 'f+', 'a') + ar('d', 'g', 'b') + ar('c+', 'e', 'a')
PAD = "@pad o4 l2 f+ e | d c+ | <b> d | <b> c+ "
V1 = "@organ o5 l2 q8 ~f+ ~e | ~d ~c+ | <~b ~a | ~b >~c+ "
V1B = "@bell o5 l4 q8 r d r c+ | r <b> r a | r g r f+ | r g r e "
V2 = "@pluck o5 l8 q7 d f+ a g f+ d f+ e | d <b> d a g b a g | f+ d e >c+ d f+ a< a | b g a f+ d >d d c+< "
V3 = ("@lead o5 l16 q7 a8 f+ g a8 f+ g a <a b> c+ d e f+ g | f+8 d e f+8 <f+ g a b a g a f+ g a> |"
      "<g8 b a g8 f+ e f+ e d e f+ g a b> | <g8 b a b8> c+ d <a b> c+ d e f+ g a ")
V3H = "@organ o4 l2 q8 !f+ !e | !d !c+ | <!b !a | !b >!c+ "
JAMD = "@bell o5 l8 q8 ?f+ ?a ?>d< ?a ?e ?a ?>c+< ?a | ?d ?f+ ?b ?f+ ?c+ ?f+ ?a ?f+ | ?b4 ?>d4< ?a4 ?>d4< | ?b ?>d ?e ?d< ?a2 "
SCRV = "r1 r1 r1 r2 r4 S4 "
SCR3 = "S4 r2. | r1 | S4 r2. | r2 U8 D8 U8 D8 "
OUT = "@bell o5 l4 q8 d f+ a >d< | [d f+ a]1 "
INTRO = "@bell o5 l2 q8 r r | r r | r r | r4 a4 >d4< a4 "
DR0 = dict(noi="h...h...h...h..." * 4, dmc="................" * 4)
DR1 = dict(noi="h.h.h.h.h.h.h.h." * 4, dmc="k.......s......." * 3 + "k.......s...s.tl")
DR2 = dict(noi="h.hhh.hhh.hhh.hh" * 4, dmc="k...s...k.k.s..." * 3 + "k...s...k.k.sttl")

SONG = dict(
    title="CANON NEBULA", bpm=96, stage=3, levels=(1, 4, 7), grid=(48, 24),
    seq="intro V1 V2 V3 jam V3b out",
    sections={
        'intro': dict(bars=4, key=INTRO, tri=BASS, **DR0),
        'V1': dict(bars=4, key=[V1, V1B], tri=BASS, p1a=PAD, p1b=ARP, **DR0),
        'V2': dict(bars=4, key=[V2, SCRV], tri=BASS, p1a=PAD, p1b=ARP, **DR1),
        'V3': dict(bars=4, key=[V3, V3H, SCRV], tri=BASS8, p1a=PAD, p1b=ARP, **DR2),
        'jam': dict(bars=4, key=JAMD, jam=dict(beat=0, beats=15, scale="o5 d e f+ a b >d e", inst='bell'), tri=BASS8, p1a=PAD, p1b=ARP, **DR1),
        'V3b': dict(bars=4, key=[V3, V3H, SCR3], tri=BASS8, p1a=PAD, p1b=ARP, **DR2),
        'out': dict(bars=2, key=OUT, tri="o2 l1 d d ", noi="c..............." + "." * 16, dmc="k..............." + "." * 16),
    })
