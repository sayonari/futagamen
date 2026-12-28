"""面（R-xx）の番号の番地さがし：面が始まる前の場面（play.st）で候補を 1 つずつ +1 して，上の帯の「R-00」の数字が変わるかを見る．"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
n = nes(); load("play"); st = n.save_state(); r0 = n.ram
for t in range(20):
    n.run(10)
    if (n.frame[16:32] > 0).any(): break
T = (t + 1) * 10 + 40; n.load_state(st); n.run(T); base = n.frame.copy(); print("HUD が出るまで", T, flush=True)
for a in list(range(0x100)) + list(range(0x200, 0x800)):
    if r0[a] > 4: continue
    n.load_state(st); n.poke(a, int(r0[a]) + 1); n.run(T)
    d = (n.frame[16:32, 176:256] != base[16:32, 176:256]).any(axis=2)
    if d.sum() > 2:
        xs = np.nonzero(d.any(axis=0))[0]
        print(hex(a), int(r0[a]), int(d.sum()), "x", 176 + xs.min(), 176 + xs.max(), flush=True)
print("done")
