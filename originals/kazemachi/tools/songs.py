# 旋律はすべて手書き．伴奏は和音の並びから型で組む（music.py から読みこむ）
def chord(name):
    r = N[name[0].lower()]; k = 1
    if len(name) > 1 and name[1] in "#b": r += 1 if name[1] == "#" else -1; k = 2
    q = name[k:]; iv = {"": (0, 4, 7), "m": (0, 3, 7), "7": (0, 4, 10), "m7": (0, 3, 10), "s": (0, 5, 7), "M7": (0, 4, 11), "d": (0, 3, 6)}[q]
    return r, iv


_NM = ["c", "c+", "d", "d+", "e", "f", "f+", "g", "g+", "a", "a+", "b"]


def nn(p, l): return "o%d%s%d " % (p // 12, _NM[p % 12], l)


def acc(chs, pat, lo, ins):
    """chs='D:16 G:8 …'．pat は '0 1 2 1' のような並び（数字=和音の音，. =休み，'=1オクターブ上），1 つ 2 目盛り"""
    o = "@%d " % ins; pat = pat.split(); k = 0
    for c in chs.split():
        n, l = c.split(":"); r, iv = chord(n); base = lo * 12 + r
        while base > lo * 12 + 9: base -= 12
        for j in range(int(l) // 2):
            t = pat[k % len(pat)]; k += 1
            o += "r2 " if t == "." else "^2 " if t == "-" else nn(base + iv[int(t[0])] + 12 * t.count("'"), 2)
    return o


def bass(chs, pat, lo=2, ins=0):
    return acc(chs, pat, lo, ins)


def dr(pat, n): return " ".join("r2" if t == "." else "^2" if t == "-" else "x%s:2" % t for t in pat.split()) and " ".join([" ".join("r2" if t == "." else "x%s:2" % t for t in pat.split())] * n)


# ---- 題名「かぜまち」：主題 ----
TH_A = "o4 a6b2a4| f+8d4| e6f+2g4| a12| b6>c+2d4<| >c+4<b4a4| f+6g2e4| d12|"
TH_B = "o5 d6e2f+4| e4d4<b4>| <a6b2a4| g8f+4| e6f+2g4| a4b4>c+4| d12| ^8r4|"
CH_A = "D:12 D:12 G:12 D:12 G:12 A:12 G:4 A:8 D:12 "
CH_B = "D:12 G:12 D:12 Em:12 G:12 A:12 D:12 D:12 "
SONGS["TITLE"] = dict(tempo=26, bar=12, ch=[
    "@3" + TH_A + TH_A.replace("d12|", "d8r4|") + "@0" + TH_B + "@3" + TH_A,
    acc(CH_A, "0 2 1' 2 1' 2", 4, 4) + acc(CH_A, "0 1 2 0' 2 1", 4, 4) + acc(CH_B, "0 1 2 0' 2 1", 4, 4) + acc(CH_A, "0 2 1' 2 1' 2", 4, 4),
    bass((CH_A * 2 + CH_B + CH_A), "0 - - 2 - -"), dr("2 . 2 . 2 .", 32)])
# ---- 1 あかつきの みなと：はねる舟歌 ----
C1 = "D:16 G:8 D:8 G:8 D:8 A:16 D:16 G:8 D:8 Em:8 A:8 D:16 " + "D:8 G:8 Bm:8 D:8 G:16 A:16 D:16 G:8 D:8 G:8 A:8 D:16 " + "G:16 D:16 Em:8 D:8 D:16 Em:16 A:16 D:8 Em:8 A:16 "
SONGS["S1"] = dict(tempo=37, bar=16, ch=[
    "@0 o4 d4f+2a2>d4<a4| b2a2f+2a2b4a4| g4b2g2f+4a4| e6f+2e2d2<b2a2>| d4f+2a2>d4<a4| b2>c+2d2<b2a4f+4| g2f+2e2g2f+2e2d2c+2| d8r4a4|"
    "@6 >d6c+2<b4a4| b6a2f+8| g4g2a2b4>d4<| a12r4| >d6e2f+4e4| d4c+2<b2a4f+4| g2a2b2g2e4a4| d8^4r4|"
    "@3 b8>d4c+4<| a8f+8| g4f+2e2f+4g4| a12f+2g2| b8>e4d4<| >c+4<a4b4>c+4<| >d4<a4g4e4| a8@0 a2b2>c+2<a2|",
    acc(C1, ". 1 . 2 . 1 . 2", 4, 4), bass(C1, "0 - . 0 2 - . 2"), dr("0 . 1 2 0 0 1 2", 24)])
SONGS["CLEAR"] = dict(tempo=36, once=1, ch=["@6 o4 d2f+2a2>d4<b2>d2f+2 e4<a4>c+4e4 d16", "@2 o4 <a2>d2f+2a4g2b2>d2< b4e4a4>c+4< a16", "o3 d6d2g4g4a8a8d16", "x1:2x2:2x2:2x1:4x2:2x1:2x2:2 x0:4x1:4x0:4x1:4 x3:16"])
SONGS["OVER"] = dict(tempo=22, once=1, ch=["@3 o4 a6g2f8 e6d2c+8 d16", "@4 o4 d4f4d4f4 <b-4>e4<a4>e4 d16", "o3 d8d8 g8a8 d16", "x3:32 r16"])
def w(names, l=16): return " ".join(n if ":" in n else "%s:%d" % (n, l) for n in names.split()) + " "


# ---- 2 ひるの むぎばたけ：足ぶみのポルカ（ト長調） ----
C2 = w("G C:8 D:8 D7 G G C D7 G C G D7 G C G D7 G")
SONGS["S2"] = dict(tempo=41, bar=16, ch=[
    "@1 o4 b4g2b2>d4<b4| >c2<b2a2b2>c4<a4| f+4a2>c2e4c4<| b2a2g2a2b4d4| b4g2b2>d4<b4| >c2d2e2f+2g4e4<| >d2c2<b2a2>c2<b2a2f+2| g4g4g8|"
    "@0 >e6d2c4<a4| b2>c2d2<b2g8| >c6<b2a4f+4| g2a2b2>c2d8<| >e4e2f+2g4e4<| >d4<b2>d2<b4g4| a2b2>c2<a2f+4a4| g8^4r4|",
    acc(C2, ". 1 . 2", 4, 4), bass(C2, "0 . 2 ."), dr("0 . 1 . 0 0 1 2", 16)])
# ---- 3 あめの もり：しずくのつまびき（イ短調） ----
C3 = w("Am Am G Am F Em Dm E Am Em F C Dm Am E Am")
SONGS["S3"] = dict(tempo=31, bar=16, ch=[
    "@1 o4 a2r2>c2r2<b2r2e4| a2r2>c2r2e4d2c2<| b2r2g2r2>d4c2<b2| a8e4r4| f2r2a2r2>c4<a4| e2r2g2r2b4g4| d2e2f2a2>d4c2<b2| g+8b8|"
    "@3 >c8<b4a4| g8e8| a8>c4d4<| >e12d4<| >f8e4d4<| >e4c4<a8| b4>c2d2<b4g+4| a12r4|",
    acc(C3, "0' 2 1 2 0' 1 2 1", 4, 5), bass(C3, "0 - . 2 . . 0' ."), dr("2 . 2 2 . 2 1 2", 16)])
# ---- 4 ゆうやけの たに：谷の踊り（ニ短調） ----
C4 = w("Dm Dm Gm A Dm F:8 Dm:8 Gm Dm Dm Bb C C Gm:8 Dm:8 Gm:8 F:8 A7 A7")
SONGS["S4"] = dict(tempo=34, bar=16, ch=[
    "@6 o4 d6e2f4a4| g+4a12| b-6a2g4f4| e12r4| f6g2a4>d4<| >c4<b-4a8| g4b-2a2g4e4| d12r4|"
    "@3 >d8c+4d4<| >f6e2d8<| >c8<b4>c4<| >e6d2c8<| @6 b-4>d4<a4>d4<| g4>d4<f8| e4g4b-4a4| a12c+4|",
    acc(C4, ". . 1 2 . 1 2 .", 4, 4), bass(C4, "0 - - 2 0' - 2 -"), dr("0 . 2 1 . 0 1 2", 16)])
# ---- 5 よるの まち：灯のワルツ（ホ短調） ----
C5 = w("Em B7 Em C Am A7 D Bm C G C Am Am Am B7 Em", 12)
SONGS["S5"] = dict(tempo=30, bar=12, ch=[
    "@2 o4 b8>e4<| >d+2e2f+8<| >g4f+2e2<b4| >c12<| a8>d4<| >c+2d2e8<| >f+4e2d2<a4| b12| @0 g8>c4<| b2>c2d8<| >e4d2c2<g4| a12| f+8a4| >c4<b4a4| g4f+4d+4| e8r4|",
    acc(C5, ". . 1 . 2 .", 4, 4), bass(C5, "0 - - . . ."), dr("0 . 2 . 2 .", 16)])
# ---- 6 ゆきの みね：氷の鈴（イ長調，4 度が高い） ----
C6 = w("A B A E A D E A A D E A D D E A")
SONGS["S6"] = dict(tempo=30, bar=16, ch=[
    "@1 o5 e4c+2e2a4g+4| f+4d+2f+2b8| a4g+2f+2e4c+4| d+8e8| c+4e2f+2a4b4| >c+4<b2a2f+8| e2f+2e2c+2<b4>d4| c+12r4|"
    "@3 o4 a8>c+8<| b6a2f+8| g+8b8| a12e4| f+8a8| >d6c+2<b8| e4f+2g+2b4g+4| a12r4|",
    acc(C6, "0 2 1' 2 0' 2 1' 2", 4, 5), bass(C6, "0 - - - 2 - - -"), dr("2 . . 2 2 . 1 .", 16)])
# ---- 7 オーロラの うみ：長い息の歌（ロ短調→ニ長調） ----
C7 = w("Bm G Em D G A D A D A G Bm Em D Em A")
SONGS["S7"] = dict(tempo=33, bar=16, ch=[
    "@3 o5 d12c+4| o4 b8a8| g12a4| f+16| b12>c+4<| >d8e8<| >f+12e4<| >e16<| >f+8g4f+4<| >e8d8<| b12a4| >d16<| g8b8| a8f+8| e8g8| a16|",
    acc(C7, "0 1 2 0' 1' 0' 2 1", 4, 7), bass(C7, "0 - - - - - 2 -", 2), dr("4 . . . . . 2 . 4 . . . 2 . 2 .", 8)])
# ---- 8 あらしの め：主題の嵐（ニ短調） ----
C8 = w("Dm Dm Dm Bb Gm C A7 Dm Dm F C G Bb Dm E7 A7")
SONGS["S8"] = dict(tempo=46, bar=16, ch=[
    "@6 o4 a6b-2a4f4| d4e4f4g4| a4>d4c4<a4| b-8a8| g6a2b-4g4| e4f4g4b-4| a4g+4a4>c+4<| >d8<a8|"
    ">d6e2f4d4<| >c4<a4f4a4| >c6d2e4c4<| b4g4d4g4| b-4>d4f4d4<| a4>d4f4a4<| g+4b4>d4c+4<| a16|",
    acc(C8, "0 0' 1 0' 2 0' 1 0'", 4, 4), bass(C8, "0 0 0' 0 0 0 2 0'"), dr("0 2 1 2 0 0 1 2", 16)])
# ---- 大きな嵐 ----
CB = w("Em Em Em B Am F B7 Em C Am D G F Em B7 Em")
SONGS["BOSS"] = dict(tempo=48, bar=16, ch=[
    "@6 o4 e4r2e2f4e4| g4f4e4r4| e4r2e2b4a+4| b8r8| >c4<b4a4g4| a4g4f4e4| f2g2f2e2d+4f+4| e8^4r4|"
    "@0 >e6d2c4<b4| a4b4>c4e4<| >d6c2<b4a4| g4a4b4>d4<| >c4<a4f4a4| b4g4e4g4| a2b2a2g2f+4d+4| e8b8|",
    acc(CB, "0 . 1 2 0 . 2 1", 4, 4), bass(CB, "0 0 0' 0 0 0' 0 2"), dr("0 . 1 0 0 . 1 1", 16)])
CF = w("Cm Cm Fm G Cm Eb G Cm Cm Ab Bb G Cm Fm G Cm")
SONGS["FINAL"] = dict(tempo=51, bar=16, ch=[
    "@6 o4 c2c2e-2c2g4f+4| c2c2e-2c2a-4g4| f2f2a-2f2>c4<b4| g4f4e-4d4| c2c2e-2c2g4>c4<| b-2a-2g2f2e-4g4| a-4f4d4b4| >c8<g8|"
    "@3 >e-6d2c4<g4| a-6b-2>c8<| >d6c2<b-4f4| g12g4| >c6d2e-4c4<| >f4e-4d4c4<| b4>d4<g4b4| >c8<g8|",
    acc(CF, "0' 2 1 2 0' 2 1 0", 4, 4), bass(CF, "0 0' 0 0 0' 0 0 2"), dr("0 2 0 1 0 2 1 0 0 2 0 1 3 . 1 1", 8)])
# ---- 物語：主題の子守歌 ----
CS = w("Bm D G D Em A G:4 A:8 D", 12)
SONGS["STORY"] = dict(tempo=20, bar=12, ch=["@7 " + TH_A + "@3 " + TH_A.replace("d12|", "d8r4|"), acc(CS, "0 2 1' 0' 1' 2", 4, 5) + acc(CS, "0 1 2 1' 2 1", 4, 4), bass(CS * 2, "0 - - - - -"), dr(". . . . 2 .", 16)])
# ---- おわり：主題の全部 ----
TH_C = "o5 f+8e2d2| e8<b4>| d8c+2<b2>| <a12| g6a2b4| >d8<b4| a6g2f+4| e12|"
CC = w("D Em Bm A G G D A", 12)
SONGS["END"] = dict(tempo=31, bar=12, ch=[
    "@3" + TH_A + "@0" + TH_B + "@3" + TH_C + "@6" + TH_A.replace("d12|", "d8r4|") + "@0" + TH_B,
    acc(CH_A, "0 2 1' 2 1' 2", 4, 4) + acc(CH_B, "0 1 2 0' 2 1", 4, 4) + acc(CC, "0 2 0' 1' 0' 2", 4, 5) + acc(CH_A + CH_B, ". 1 2 . 1 2", 4, 4),
    bass(CH_A + CH_B + CC + CH_A + CH_B, "0 - - 2 - -"), dr("0 . 2 1 . 2", 40)])
