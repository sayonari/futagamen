"""調査用：無敵で 16 エリアを通し，空の敵の「処理番地（16 ビット）」の移り変わりごとに得点の増え方を集める．
  .cache/venv/bin/python games/xevious/probe4.py > .cache/xevious/probe4.log"""
import sys, os
from collections import Counter, defaultdict
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
nes = boot(0)
def score(r): return int("".join(str(int(x) & 15) for x in r[0x80:0x87])) * 10
ev = defaultdict(Counter); prev = None; multi = Counter()
for f in range(67000):
    pad = (("a",) if f % 4 < 2 else ()) + (("b",) if f % 16 < 4 else ()) + (("left",) if f % 240 < 60 else ("right",) if 120 <= f % 240 < 180 else ()) + (("up",) if f % 600 < 40 else ("down",) if 300 <= f % 600 < 340 else ())
    nes.hold(*pad); nes.poke(0xEE, 0); nes.run(1); r = nes.ram.astype(int)
    if prev is not None:
        d = score(r) - score(prev); ch = []
        for s in range(8):
            a = 0x380 + s * 16; p0 = prev[a] | prev[a + 1] << 8; p1 = r[a] | r[a + 1] << 8
            if p0 != p1: ch.append((p0, p1, prev[a + 2], prev[a + 15]))
        for c in ch: ev[c[:2]][d if len(ch) == 1 else "同時"] += 1
    prev = r
for k in sorted(ev, key=lambda k: (k[1], k[0])):
    if any(isinstance(d, int) and d > 0 for d in ev[k]): print("%04X>%04X  %s" % (k[0], k[1], dict(ev[k].most_common(5))))
print("全部:", " ".join("%04X>%04X" % k for k in sorted(ev)))
