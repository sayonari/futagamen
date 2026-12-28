# 旋律は手書き，伴奏は型から（music.py から読みこむ）．都節・律・陽の音階で，演目ごとに調子と拍を変える
TAI = lambda p, n=1: "@6 o2 " + " ".join(["r2" if c == "." else "d2" if c == "D" else "a2" if c == "A" else "^2" for c in p.replace(" ", "")] * n)
# ---- 題名「奈落座」 都節 D ----
r = rt("o3d:16 o3d:16 o3g:16 o3d:16 o3g:16 o3a:16 o3d:16 o3d:16")
S["TITLE"] = dict(t=31, bar=16, ch=[
 "@2 o5 d6e-2d4<b-4| a12r4| >g6a2g4e-4| d12r4| <b-4a4g4a4| b-2>d2e-4d4<b-4| a4b-2a2g4e-4| d12r4|"
 "@0 o4 d2d2a2b-2a2g2e-2d2| r2d2g2a2b-2a2g4| >d2d2e-2d2<b-2a2g2a2| b-2a2g2e-2d4r4| @9 o5 g4e-4d4<b-4| a4b-4>d8| <g2a2b-2a2g2e-2d2e-2| d12r4|",
 pick(r * 2, "0 12 7 12 0 12 13 12".split(), 1), pick(r * 2, "0 - . 0 - . 7 .".split(), 5).replace("o3", "o2").replace("o4", "o3"),
 d("1..0..0.", 7) + d("1.0.0000") + d("1.00 1.0.", 7) + d("22221111")])
# ---- 口上：静かに ----
r = rt("o3e:16 o3a:16 o3e:16 o3b:16")
S["STORY"] = dict(t=24, bar=16, ch=[
 "@0 o4 e4r4f2e2r4| a4b4>c2<b2a4| b2>c2<b2a2f4e4| e12r4| @2 o5 e6f2e4c4| <b8a8| f4a4b4>c4| <b12r4|",
 pick(r * 2, "0 . 7 . 12 . 7 .".split(), 4), pick(r * 2, "0 - - . . . . .".split(), 5), d("1.......", 3) + d("1...4.40") + d("1...2...", 3) + d("1..20000")])
# ---- 一「雪の辻」 都節 E．刻む三味線と，雪の間 ----
r = rt("o3e:16 o3e:16 o3a:16 o3e:16 o3a:16 o3f:16 o3b:16 o3e:16")
S["A1"] = dict(t=38, bar=16, ch=[
 "@0 o4 e2e2r2e2f2e2r2b2| >c2<b2a2f2e4r4| a2a2r2a2b2>c2<b2a2| f2e2r2f2e8| >c2c2r2c2e2c2<b2a2| f2a2b2>c2<b4a4| b2>c2e2f2e2c2<b2a2| f2e2f2a2e8|"
 "@3 o5 e8f4e4| c4<b4a8| >a6b2a4f4| e12r4| c4e4f4e4| c2<b2a4f4a4| b4>c4<b4a4| @0 o4 f2e2f2a2b2>c2e2f2|",
 pick(r * 2, "0 7 12 7 0 8 12 7".split(), 1), pick(r * 2, "0 . 0 . . 0 7 .".split(), 5).replace("o3", "o2").replace("o4", "o3"),
 d("1.04 0.04", 7) + d("1.00 0000") + d("1..0 1.0.", 7) + d("1111 0000")])
# ---- 二「渦の鐘」 陽音階 D，12/8 の波 ----
r = rt("o3d:12 o3d:12 o3g:12 o3d:12 o3a:12 o3g:12 o3a:12 o3d:12")
S["A2"] = dict(t=36, bar=12, ch=[
 "@9 o4 d4e2g6| a4g2e6| g4a2>c6| <a12| >d4c2<a4g2| a4g2e4d2| e4g2a4>c2| d12|"
 "@0 o5 d2r2d2c2<a2g2| a2r2a2g2e2d2| g2r2g2a2>c2d2| <a6e6| >d2c2<a2>c2<a2g2| a2g2e2g2e2d2| e2g2a2>c2<a2>c2| d12|",
 pick(r * 2, "0 7 12 14 12 7".split(), 4), pick(r * 2, "0 - . 7 - .".split(), 5).replace("o3", "o2").replace("o4", "o3"),
 d("1.51.0", 14) + d("101010 000000")])
# ---- 三「狐の嫁入り」 あやしい都節 B，鈴 ----
r = rt("o3b:16 o3b:16 o4c:16 o3b:16 o4e:16 o4c:16 o3f+:16 o3b:16")
S["A3"] = dict(t=30, bar=16, ch=[
 "@2 o5 b8r4b2>c2| <b4g4f+8| e4f+4g4f+4| <b12r4| >e8r4e2f+2| g4f+4e8| c4e4f+4g4| f+12r4|"
 "@0 o4 b2r2b2>c2<b2r2g2f+2| e2r2f+2g2f+4r4| e2f+2g2b2>c2<b2g2f+2| <b8b2>c2e2f+2| g2r2g2f+2e2r2c2<b2| >c2e2f+2g2b4g4| f+2g2f+2e2c2e2c2<b2| b12r4|",
 pick(r * 2, "0 . 12 . 7 . 13 12".split(), 10), pick(r * 2, "0 - . . 0 - . .".split(), 5).replace("o3", "o2").replace("o4", "o3"),
 d("1...3...", 3) + d("1...3.44") + d("1..43...", 12)])
# ---- 四「からくり城」 機械の歯車：16 分の動き ----
r = rt("o3a:16 o3a:16 o3g:16 o3a:16 o4c:16 o4d:16 o3e:16 o3a:16")
S["A4"] = dict(t=44, bar=16, ch=[
 "@4 o4 a1>c1d1e1d1c1<a2a1>c1d1e1g1e1d2| c1d1e1g1e1d1c2<a4a4| g1a1>c1d1c1<a1g2g1a1>c1d1e1d1c2| <a2>e2d2c2<a8|"
 "@9 o5 c4<a2>c2d4c4| d4e2g2e4d4| @0 e2e2d2c2<b2>c2d2<b2| a8a2r2a2r2|"
 "@4 o5 a2r2e2r2a1g1e1d1e4| c2r2<a2r2>c1d1e1g1e4| d2r2<g2r2>d1c1<a1g1a4| >e2d2c2d2<a8|"
 "@9 o5 e6d2c4d4| e4g4a4g4| e2d2c2<b2>c2<b2a2g2| a8r8|",
 pick(r * 2, "0 7 12 7 3 7 12 7".split(), 1), pick(r * 2, "0 0 . 12 0 . 7 .".split(), 5).replace("o3", "o2").replace("o4", "o3"),
 d("1424 0424", 14) + d("2222 2222") + d("1010 0000")])
# ---- 五「月の迎え舟」 ひろびろ，律 F ----
r = rt("o3f:16 o3d:16 o3g:16 o3c:16 o3f:16 o3a:16 o3g:16 o3f:16")
S["A5"] = dict(t=33, bar=16, ch=[
 "@2 o5 c8<a4>c4| d6c2<a8| g4a4>c4d4| c12r4| f8e4d4| c4d2c2<a8| g4a4>d4c4| <f12r4|"
 "@4 o5 f2c2<a2>c2f2g2a4| f2d2<a2>d2f2e2d4| g2d2<b2>d2g2a2>c4| <g2e2c2e2g8| @9 o5 a6g2f4c4| e4c4<a4>c4| d4c2<a2g4a4| f12r4|",
 pick(r * 2, "0 7 12 14 19 14 12 7".split(), 4), pick(r * 2, "0 - - - 7 - - -".split(), 8).replace("o3", "o2").replace("o4", "o3"),
 d("1...4...", 7) + d("1..04.00") + d("1.4.0.4.", 7) + d("1.0.0000")])
# ---- 六「奈落の主」 荒れる大詰め 都節 D ----
r = rt("o3d:16 o3d:16 o3e-:16 o3d:16 o3g:16 o3g:16 o3a:16 o3d:16")
S["A6"] = dict(t=48, bar=16, ch=[
 "@0 o4 d2d2e-2d2g2d2a2g2| e-2d2<b-2>d2<a4b-4| >e-2e-2g2e-2a2g2b-2a2| g2e-2d2e-2d8| >d2d2<b-2>d2<a2b-2g2a2| e-2g2a2b-2>d4e-4| d2<b-2a2g2a2g2e-2d2| e-2d2<b-2a2>d8|"
 "@9 o5 d4^2e-2d4<b-4| a4b-4>d8| e-4^2g2e-4d4| <b-4a4b-4>d4| g4^2a2g4e-4| d4e-4g8| a4g4e-4d4| e-2d2<b-2a2g2a2b-2>c+2|",
 pick(r * 2, "0 12 7 12 1 12 7 12".split(), 1), pick(r * 2, "0 0 0 . 7 0 0 12".split(), 5).replace("o3", "o2").replace("o4", "o3"),
 d("1010 1011", 7) + d("1111 0000") + d("1.0010.0", 7) + d("1111 1111")])
# ---- 大一番（前半の幕） ----
r = rt("o3e:16 o3f:16 o3e:16 o3b:16 o3a:16 o3f:16 o3b:16 o3e:16")
S["BOSS1"] = dict(t=46, bar=16, ch=[
 "@9 o4 e4e2f2e4<b4| >f4a4b4a4| e2f2a2b2>c2<b2a2f2| b8a4f4| >e4^2c2<b4a4| >c4<b4a4f4| b2>c2<b2a2f2a2f2e2| e8<b4>e4|",
 "@1 " + " ".join("o3 %s1%s1%s2 r2%s2 %s1%s1%s2 r2%s2" % ((n,) * 8) for n in ("e", "f", "e", "b", "a", "f", "b", "e")),
 pick(r, "0 0 . 0 7 . 0 12".split(), 5).replace("o3", "o2").replace("o4", "o3"), d("1.10 0.10", 7) + d("1100 1111")])
# ---- 大一番（後半の幕） ----
r = rt("o3g:16 o3g:16 o3g+:16 o3g:16 o4c:16 o4c+:16 o4d:16 o3g:16")
S["BOSS2"] = dict(t=50, bar=16, ch=[
 "@0 o4 g2g2>c2<g2g+2g2r2g2| >d2c2d2e-2d4c4| <g+2g+2>c2<g+2>d2c2<g+2g2| g2f2g2g+2g8| @3 >c6d2e-4d4| c+4c2<b-2g+4g4| >d4e-4d4c4| <b-2g+2g2f2g8|",
 pick(r, "0 7 0 12 0 7 1 7".split(), 1), pick(r, "0 . 0 0 . 0 12 .".split(), 5).replace("o3", "o2").replace("o4", "o3"), d("1010 0110", 7) + d("1111 0101")])
# ---- 最後の大一番 ----
r = rt("o3d:16 o3b-:16 o3e-:16 o3a:16 o3d:16 o3g:16 o3a:16 o3d:16")
S["LAST"] = dict(t=54, bar=16, ch=[
 "@9 o5 d4^2<a2>d2e-2g4| f4d4<b-8| >e-4^2<b-2>e-2g2a4| g2e-2d2c+2<a8| >a4^2g2e-4d4| g4^2e-2d4<b-4| a2b-2>c+2e-2d2c+2<b-2a2| >d8d2r2d2r2|"
 "@0 o4 d1d1d2a2d2b-2d2a2g2| b-1b-1b-2>d2<b-2>e-2d2<b-2a2| >e-1e-1e-2g2e-2a2g2e-2d2| c+2d2e-2c+2<a8| >d2<a2>d2e-2g2e-2d2<b-2| >g2e-2d2<b-2g2b-2>d2e-2| @9 e-4d4c+4<b-4| a4b-4>c+4e-4|",
 pick(r * 2, "0 7 12 7 0 7 13 12".split(), 1), pick(r * 2, "0 0 12 0 0 7 0 12".split(), 5).replace("o3", "o2").replace("o4", "o3"), d("1010 1010", 3) + d("1111 1111") + d("1011 1010", 11) + d("1111 1111")])
S["CLEAR"] = dict(t=40, bar=16, once=1, ch=[
 "@9 o5 d2e2g2a2b8| a2g2e2g2a8| >d4<b4a4b4| >d14r2|", "@1 o4 b2>c2d2e2g8| e2d2c2d2f+8| g4g4f+4f+4| g14r2|",
 "@5 o3 g4g4g4d4| c4c4d4d4| g4d4d4d4| g8g8|", d("1.0.1.00") + d("1.0.1.00") + d("10101010") + "x1:2 x2:2 x1:2 x2:2 x1:8"])
r = rt("o3g:16 o3c:16 o3d:16 o3g:16")
S["RESULT"] = dict(t=40, bar=16, ch=[
 "@2 o5 d4<b2>d2e4d4| c4e2d2c4<a4| b4a2b2>d4<b4| g12r4| @0 g2g2b2>d2e2d2<b2a2| >c2c2e2d2c2<a2g2a2| b2>d2<b2a2g2a2b2a2| g4g4g8|",
 pick(r * 2, "0 7 12 7 4 7 12 7".split(), 1), pick(r * 2, "0 . 7 . 0 . 7 .".split(), 5).replace("o3", "o2").replace("o4", "o3"), d("1.00 1.0.", 7) + d("1010 1000")])
S["OVER"] = dict(t=30, bar=16, ch=[
 "@0 o4 e4f4e4c4| <b8a8| f4a4b4>c4| <b12r4| @3 >e8c8| <b8a8| f8e8| e12r4|", pick(rt("o3e:16 o3a:16 o3f:16 o3e:16") * 2, "0 . . 7 . . 12 .".split(), 4), pick(rt("o2e:16 o2a:16 o2f:16 o2e:16") * 2, "0 - - . . . . .".split(), 5), d("1.......", 8)])
r = rt("o3g:16 o3e:16 o3c:16 o3d:16 o3g:16 o3b:16 o3c:8 o3d:8 o3g:16")
S["END"] = dict(t=33, bar=16, ch=[
 "@2 o5 d6e2d4<b4| >e6g2e8| c4d4e4g4| a12r4| b6a2g4d4| f+4a4b8| >c4<b4a4f+4| g12r4|"
 "@9 o5 g4^2a2b4a4| g4e4b8| >c4<b4a4g4| a8d8| g4^2a2b4>d4| c+4<b4f+8| g4a4f+4a4| g12r4|",
 pick(r * 2, "0 7 12 16 19 16 12 7".split(), 4).replace("o3b2 o4f+2 o4b2 o5d+2 o5f+2 o5d+2", "o3b2 o4f+2 o4b2 o5d2 o5f+2 o5d2"), pick(r * 2, "0 - - - 7 - - -".split(), 8).replace("o3", "o2").replace("o4", "o3"), d("1.0.1.00", 15) + d("1111 1000")])
