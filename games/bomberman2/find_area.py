"""面の番号の番地さがし：面の開始前の場面（play.st）で候補の番地を 1 つずつ書きかえ，「AREA x - y」の画面の数字が変わるかを見る．"""
import sys, os, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
n = nes(); load("play"); st = n.save_state(); base_ram = n.ram
n.run(600); base = n.frame.copy(); n.screenshot(C + "/area_base.png", 1)
t = time.time(); hits = []
for a in list(range(0x100)) + list(range(0x4B0, 0x560)) + list(range(0x200, 0x400)):
    if base_ram[a] > 8 or 0x100 <= a < 0x200: continue
    n.load_state(st); n.poke(a, int(base_ram[a]) + 1); n.run(600)
    d = (n.frame[80:140] != base[80:140]).any(axis=2)
    if d.sum() > 20:
        ys, xs = np.nonzero(d); hits.append((a, int(d.sum()), int(xs.min()), int(xs.max())))
        print(hex(a), int(d.sum()), flush=True)
        if len(hits) <= 12: n.screenshot(C + "/area_%03X.png" % a, 1)
print(time.time() - t, [(hex(a), s, x0, x1) for a, s, x0, x1 in hits])
