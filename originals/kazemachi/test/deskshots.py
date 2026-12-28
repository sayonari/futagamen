"""下画面の撮影：python3 test/deskshots.py 出力の頭 [言葉 0/1]"""
from drive import *
import desk, copy, json
o = sys.argv[1]; n = Nes(rom=R + "/dist/kazemachi.nes"); LG = int((sys.argv + ["0"])[2]); n.run(100); n.poke(0x6A9, 1 if LG else 2); n.run(150); n.poke(0x6A8, 8); n.run(150); n.press("start", 4, 100); a = []
for k in range(16): n.poke(0x6A7, 180); n.run(20); a.append({"v": desk.values(n), "wait": 60})
b = copy.deepcopy(a[-1]["v"]); f = [i for i in range(12) if 8 <= b["q%d_eta" % i] <= 80][:4]
for i, m in zip(f, (1, 8, 4, 16)): b["q%d_mod" % i] = m
b.update(chain=14, best=14, en=36, town=6, cev=3)
Q = "store=%7B%7D"
desk.shot(o + "_cards.png", a + [{"v": b, "wait": 60}] * 10 + [{"tap": [296, 215]}, {"wait": 60}, {"v": b}], q=Q)
c = dict(b, chain=0, wind=250); c["q%d_mod" % f[0]] = 0
desk.shot(o + "_map.png", a + [{"v": c, "wait": 60}] * 6, q=Q)
t = dict(b, mode=0, diff=1)
for i, (p, k, r, d) in enumerate([(392, 17, 3, 1), (446, 19, 3, 1), (370, 13, 2, 0), (612, 28, 3, 2), (449, 16, 1, 1)]): t.update({"r%d_lo" % i: p & 255, "r%d_hi" % i: p >> 8, "r%d_chain" % i: k, "r%d_flag" % i: 128 | d << 4 | r})
desk.shot(o + "_title.png", [{"v": t}], q=Q)
for m, k in ((1, "card"), (3, "result"), (4, "over"), (5, "end")): desk.shot(o + "_%s.png" % k, [{"v": dict(t, mode=m, page=3, stage=3, town=6, best=14)}], q=Q)
