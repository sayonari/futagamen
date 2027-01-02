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
DRV = dict(noi="h...h...s...h..." * 4, dmc="k..............." * 4)          # 星の入り切りが静かな所でも分かるよう，V1 から薄く打つ
DR1 = dict(noi="h.h.s.h.h.h.s.h." * 4, dmc="k...s...k...s..." * 3 + "k...s...k...s.tl")
DR2 = dict(noi="h.hhs.hsh.hhs.ss" * 4, dmc="k...s..sk.k.s.s." * 3 + "k...s..sk.k.sttl")

# ---------------------------------------------------------------- 譜面（書き方は tools/songc.py の頭．1=左 2=下 3=B 4=A）
# カノン＝2つの声．V1 は「伸ばす手」と「返事をする手」を1拍ずつ入れ替える．V3 は左から右への階段（1 2 3 4）を何度も上る
# 円盤は少なめ：歌の切れ目の合図にだけ使う
CHART = {
    'intro': ("3 4 3", "3 4 3", "3 4 3"),
    'V1': ("4 - 2 - | 3 - 2 - | 3 - 1 - | 3 - 2 -", "4 1 2 3 | 3 1 2 4 | 3 2 1 4 | 3 1 2 4", "4 1 2 3 | 3 1 2 4 | 3 2 1 4 | 3 1 2 4"),
    'V2': ("- - 4 - 2 - 3 - | 1 - 1 - 3 - 4 - | 2 - 1 - 3 - 4 - | 3 - 3 - 1 - - -",
           "3 4 - 3 2 1 3 - | 2 1 2 4 - 4 3 2 | 2 1 2 - 3 4 4 - | 3 2 3 - 1 4 - -",
           "3 4 4 3 2 1 3 2 | 2 1 2 4 3 4 3 2 | 2 1 2 3 3 4 4 1 | 3 2 3 2 1 4 4 3"),
    'V3': ("4 - - 4 - - 4 - - - 1 - - - | 2 - - 2 - - 3 - - - 3 - - - | 2 - - 2 - - 1 - - - 1 - - - | 1 - - 3 - - 2 - - - - - - -",
           "4 2 - 4 2 - 4 - 1 - 2 - 3 - | 4 2 - 4 1 - 3 - 2 - 3 - 2 - | 3 4 - 2 1 - 2 - 1 - 3 - 4 - | 2 3 - 3 4 - 1 - - - - - 4 -",
           "4 2 3 4 2 3 4 1 2 3 4 1 2 3 | 4 2 3 4 1 2 3 4 3 2 3 1 2 3 | 2 4 3 2 2 1 3 2 1 2 3 4 3 4 | 1 3 2 3 3 4 1 2 3 4 1 2 3 4"),
    'V3b': ("4 - - 4 - - 4 - - - 1 - - - | 2 - - 2 - - 3 - - - 3 - - - | 2 - - 2 - - 1 - - - 1 - - - | 1 - - 3 - - - - - - 4 - - -",
            "4 2 - 4 2 - 4 - 1 - 2 - 3 - | 4 2 - 4 1 - 3 - 2 - 3 - 2 - | 3 4 - 2 1 - 2 - 1 - 3 - 4 - | 2 3 - 3 4 - - - - - 3 - 4 -",
            "4 2 3 4 2 3 4 1 2 3 4 1 2 3 | 4 2 3 4 1 2 3 4 3 2 3 1 2 4 | 3 4 3 2 2 1 3 2 1 2 3 4 3 4 | 1 3 2 3 3 4 3 4 1 2 3 4 3 4"),
    'out': ("1 2 3 4 | 3", "1 2 3 4 | 24", "1 2 3 4 | 134"),
}

SONG = dict(
    chart=CHART,
    parts=[('はじめ', 4), ('変奏1', 4), ('変奏2', 4), ('変奏3', 4), ('ジャム', 4), ('変奏4', 4), ('おわり', 2)],      # 七つの区間：名前と小節数（4拍で1）
    sparkle=dict(inst='harpsi', keep=1), hat=3,
    title="CANON NEBULA", bpm=96, stage=3, grid=(48, 24),
    seq="intro V1 V2 V3 jam V3b out",
    sections={
        'intro': dict(bars=4, key=INTRO, tri=BASS, **DR0),
        'V1': dict(bars=4, key=[V1, V1B], tri=BASS, p1a=PAD, p1b=ARP, **DRV),
        'V2': dict(bars=4, key=[V2, SCRV], tri=BASS, p1a=PAD, p1b=ARP, **DR1),
        'V3': dict(bars=4, key=[V3, V3H, SCRV], tri=BASS8, p1a=PAD, p1b=ARP, **DR2),
        'jam': dict(bars=4, key=JAMD, jam=dict(beat=0, beats=15, scale="o5 d e f+ a b >d e", inst='bell'), tri=BASS8, p1a=PAD, p1b=ARP, **DR1),
        'V3b': dict(bars=4, key=[V3, V3H, SCR3], tri=BASS8, p1a=PAD, p1b=ARP, **DR2),
        'out': dict(bars=2, key=OUT, tri="o2 l1 d d ", noi="c..............." + "." * 16, dmc="k..............." + "." * 16),
    })
