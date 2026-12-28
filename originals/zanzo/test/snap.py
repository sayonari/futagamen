"""コマを指定して撮る：python3 test/snap.py 出力.png 面(1-5,0=題名から) 無敵 列数 倍率 "コマ コマ …" （コマは，その面の道中が始まってから．b を付けるとボス戦が始まってから）"""
from zd import *
from PIL import Image
out, st, inv, cols, z = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4]), float(sys.argv[5]); want = sys.argv[6].split(); g = Game(inv, st); t0 = tb = None; im = []
while want:
    g.step(); s = g.rd("gstate")
    if s == 2 and t0 is None: t0 = g.f
    if s == 4 and tb is None: tb = g.f
    w = want[0]; base, k = (tb, int(w[1:])) if w[0] == "b" else (0, int(w[1:])) if w[0] == "t" else (t0, int(w))
    if base is not None and g.f - base >= k: im.append(Image.fromarray(g.n.frame)); want.pop(0)
w, h = int(256 * z), int(240 * z); W = Image.new("RGB", (min(cols, len(im)) * w, (len(im) + cols - 1) // cols * h))
for i, a in enumerate(im): W.paste(a.resize((w, h), Image.NEAREST), (i % cols * w, i // cols * h))
W.save(out); print(out, W.size)
