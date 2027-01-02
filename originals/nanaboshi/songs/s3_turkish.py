# 3曲目: TURKISH ROLLER（モーツァルト「トルコ行進曲」主題の編曲．原曲は著作権切れ）イ短調 132BPM
def oom(r, c):          # ベース: 2/4 の1小節 = 根音 + 和音3つ
    return "l8 %s %s %s %s " % (r, c, c, c)
AM, EM, B7, CM, GM, E7 = oom("o2 a", ">e<"), oom("o2 e", "b"), oom("o1 b", ">f+<"), oom("o2 c", "g"), oom("o1 g", ">d<"), oom("o2 e", "g+")

def alb(a, b, c):       # アルベルティ風の分散和音（2/4 の1小節）
    return "@arp o4 l16 %s %s %s %s %s %s %s %s " % (a, c, b, c, a, c, b, c)
aAM, aEM, aB7, aCM, aGM, aE7 = alb('a', '>c', 'e<'), alb('g', 'b', '>e<'), alb('f+', 'a', '>d+<'), alb('g', '>c', 'e<'), alb('g', 'b', '>d<'), alb('g+', 'b', '>e<')

def padn(n):
    return "@pad o4 l2 %s " % n
pAM, pEM, pB7, pCM, pGM, pE7 = padn('e'), padn('g'), padn('f+'), padn('e'), padn('d'), padn('g+')

T_BASS = AM * 4 + EM * 2 + B7 + EM
T_ARP = aAM * 4 + aEM * 2 + aB7 + aEM
T_PAD = pAM * 4 + pEM * 2 + pB7 + pEM
P_BASS = CM + GM + AM + E7 + AM + E7 + AM + E7
P_ARP = aCM + aGM + aAM + aE7 + aAM + aE7 + aAM + aE7
P_PAD = pCM + pGM + pAM + pE7 + pAM + pE7 + pAM + pE7

TH_A = ("@pluck o5 q7 c8 r8 {l16 d c <b> c} e8 r8 {l16 f e d+ e} | {l16 b a g+ a b a g+ a} >c4< a8 >c8< |"
        "l8 b a g a b a g a | b a g f+ e4 ")
TH = TH_A + "{l16 <b a g+ a>} |" + TH_A + "l8 e f |"
P2 = ("@lead o5 q7 l8 g g {l16 a g f e} d4 l8 c d | e e {l16 f e d c} <b4 l8 a b> |"
      "c c {l16 d c <b a} g+4 l8 a b> | c c {l16 d c <b a} g+4 {l16 b a g+ a>} |")
TH_END = TH_A + "r4 |" + TH_A.replace("@pluck", "@lead") + "r4 "
SCR1 = "r1 r1 r1 r2 r4 S4 |" * 2
SCR2 = "S4 r2. | r1 | r1 | r2 U8 D8 r4 "
SCR3 = "r1 r1 r1 r2 r4 S4 | r1 r1 r1 r2 U8 D8 r4 "
INTRO = "K4 N4 K8 K8 N4 | T8 T8 Y8 Y8 N4 @pluck o4 q7 {l16 b a g+ a} "
CODA = "@stab o4 l4 q6 [a>c e<] r [a>c e<] r | [eg+b] r [eg+b] r | l8 [a>c e<] r [a>c e<] r [a>c e<]4 r4 | @bell o5 q8 ~a1 "

def dr(n, fill=True):
    a, b = "h.h.h.h.h.h.h.h.", "k...s...k...s..."
    fa, fb = "h.h.h.h.s.s.ssss", "k...s...k.k.sttl"
    return dict(noi=a * (n - 1) + (fa if fill else a), dmc=b * (n - 1) + (fb if fill else b))

# ---------------------------------------------------------------- 譜面（書き方は tools/songc.py の頭．1=左 2=下 3=B 4=A）
# 「d c b c」の回る音型を，B→下→左→下 の形で転がす．8分の上り下りはゆりかごのように左右へ．最後の和音は3つのボタンを同時に
# ふつうは16分を半分に間引き，やさしいは4分だけで旋律の山をなぞる
CHART = {
    'intro': ("1 4 1 - 4 | 3 - 2 - 4 - - - -", "1 4 1 - 4 | 3 - 2 - 4 4 - 2 -", "1 4 1 2 4 | 4 3 2 1 4 4 3 2 3"),
    'T': ("2 3 - - - 4 3 - - - | 3 - - - 3 - - - 4 2 - | 3 - 1 - 3 - 1 - | 4 - 2 - - - - - - | - 3 - - - 4 3 - - - | 3 - - - 3 - - - 4 2 - | 3 - 1 - 3 - 1 - | 4 - 2 - 1 1 -",
          "2 3 - 1 - 4 4 - 2 - | 4 - 2 - 4 - 2 - 4 3 4 | 3 2 1 2 3 2 1 2 | 4 3 2 2 1 - - - - | 2 3 - 1 - 4 4 - 2 - | 4 - 2 - 4 - 2 - 4 3 4 | 3 2 1 2 3 2 1 2 | 4 3 2 2 1 - 2",
          "2 3 2 1 2 4 4 3 2 3 | 4 3 2 3 4 3 2 3 4 3 4 | 3 2 1 2 3 2 1 2 | 4 3 2 2 1 2 1 2 1 | 2 3 2 1 2 4 4 3 2 3 | 4 3 2 3 4 3 2 3 4 3 4 | 3 2 1 2 3 2 1 2 | 4 3 2 2 1 1 2"),
    'P': ("3 - 4 - - - 2 1 - | 3 - 4 - - - 2 1 - | 3 - 4 - - - 1 2 - | 3 - 4 - - - 1 3 - - -",
          "3 3 4 - 2 - 1 1 2 | 3 3 4 - 2 - 1 1 2 | 3 3 4 - 2 - 1 2 3 | 3 3 4 - 2 - - 4 - 2 -",
          "2 2 4 3 2 1 2 1 2 | 3 3 4 3 2 1 2 1 2 | 3 3 4 3 2 1 2 3 4 | 2 2 4 3 2 1 2 4 3 2 3"),
    'T2': ("2 3 - - - 4 3 - - - | 3 - - - 3 - - - 4 2 - | 3 - 1 - 3 - 1 - | 4 - 2 - - | - 3 - - - 4 3 - - - | 3 - - - 3 - - - 4 2 - | 3 - 1 - 3 - 1 - | 4 - - - -",
           "2 3 - 1 - 4 4 - 2 - | 4 - 2 - 4 - 2 - 4 3 4 | 3 2 1 2 3 2 1 2 | 4 3 2 2 1 | 2 3 - 1 - 4 4 - 2 - | 4 - 2 - 4 - 2 - 4 3 4 | 3 2 1 2 3 2 1 2 | 4 3 2 2 -",
           "2 3 2 1 2 4 4 3 2 3 | 4 3 2 3 4 3 2 3 4 3 4 | 3 2 1 2 3 2 1 2 | 4 3 2 2 1 | 2 3 2 1 2 4 4 3 2 3 | 4 3 2 3 4 3 2 3 4 3 4 | 3 2 1 2 3 2 1 2 | 4 3 2 2 1"),
    'coda': ("3 3 | 2 2 | 3 3 3 | 4", "24 24 | 13 13 | 24 24 24 | 4", "124 124 | 123 123 | 234 234 234 | 4"),
}

SONG = dict(
    chart=CHART,
    parts=[('はじめ', 2), ('主題1', 4), ('主題2', 4), ('中間', 4), ('主題3', 4), ('主題4', 4), ('おわり', 4)],      # 七つの区間：名前と小節数（4拍で1）
    sparkle=dict(inst='harpsi', keep=1), hat=3,
    title="TURKISH ROLLER", bpm=132, stage=1,
    seq="intro T P T2 coda",
    sections={
        'intro': dict(bars=2, key=INTRO, tri="o2 l4 a e a e | a e a r ", **dr(2, False)),
        'T': dict(bars=8, key=[TH, SCR1], tri=T_BASS * 2, p1b=T_ARP * 2, p1a=T_PAD * 2, **dr(8)),
        'P': dict(bars=4, key=[P2, SCR2], tri=P_BASS, p1b=P_ARP, p1a=P_PAD, **dr(4)),
        'T2': dict(bars=8, key=[TH_END, SCR3], tri=T_BASS * 2, p1b=T_ARP * 2, p1a=T_PAD * 2, **dr(8)),
        'coda': dict(bars=4, key=CODA, tri="o2 l4 a r a r | e r e r | l8 a r a r a4 r4 | l1 a ", noi="c...............h...h...h...h...c.......h.......c...............", dmc="k...k...k...k...k...k...k...k...k.k.k...s.......k..............."),
    })
