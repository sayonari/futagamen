"""上下の画面を並べて撮る：python3 test/pair.py 出力.png 面 無敵 "コマ [b コマ] …" [クエリ] [残像を下画面から動かす 0/1]"""
import desk
from zd import *
from PIL import Image
out, st, inv = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); want = sys.argv[4].split(); q = sys.argv[5] if len(sys.argv) > 5 else ""; g = Game(inv, st); t0 = tb = None; v = []; W = []
q = "&".join(x for x in (q, "store=" + '%7B%22zanzo.used%22%3Atrue%2C%22zanzo.rec%22%3A%7B%22hi%22%3A%5B0%2C7%2C6%2C0%2C4%2C0%5D%2C%22reach%22%3A3%2C%22clear%22%3A%5B1%2C0%2C0%5D%7D%7D') if x)
while want:
    g.step(); s = g.rd("gstate")
    if g.f % 3 == 0: v.append({"v": desk.live(g), "wait": 25})
    if s == 2 and t0 is None: t0 = g.f
    if s == 4 and tb is None: tb = g.f
    w = want[0]; base, k = (tb, int(w[1:])) if w[0] == "b" else (0, int(w[1:])) if w[0] == "t" else (t0, int(w))
    if base is not None and g.f - base >= k:
        want.pop(0); r = desk.shot(CACHE + "/d.png", v[-14:], q); print(w, r and r["errors"]); a = Image.fromarray(g.n.frame).resize((768, 720), Image.NEAREST); b = Image.open(CACHE + "/d.png").convert("RGB"); o = Image.new("RGB", (1738, 720), (90, 90, 90)); o.paste(a, (0, 0)); o.paste(b, (778, 0)); W.append(o)
im = Image.new("RGB", (1738, 730 * len(W))); [im.paste(x, (0, i * 730)) for i, x in enumerate(W)]; im.save(out)
