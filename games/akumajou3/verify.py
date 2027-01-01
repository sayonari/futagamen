"""確かめ：(1) 62 ブロックのはじまりで，部屋の絵がゲームの画面と同じか  (2) かくし壁を本当に打って，中身と「こわした印」が表のとおりか  
  python3 games/akumajou3/verify.py [1 2]"""
import numpy as np
from scene import *
n = boot(); S = n.save_state(); R = rom(); want = sys.argv[1:] or ["1", "2"]
def cam(s, b, r): return int(n.ram[0x54]) * (240 if R.orient(s, b, r) & 0x80 else 256) + int(n.ram[0x53])
if "1" in want:
    L = []
    for s in range(15):
        for b in range(R.nsec[s]):
            n.load_state(S); start(n, s, b, 150); r = int(n.ram[0x36]); im = R.room(s, b, r).astype(int); c = cam(s, b, r); f = n.frame.astype(int)
            if R.orient(s, b, r) & 0x80: a, g = im[c + 8:c + 180], f[59:231]
            else: a, g = im[18:186, c:c + 256], f[50:218]
            h = min(len(a), len(g)); w = min(a.shape[1], 256); L.append(((np.abs(a[:h, :w] - g[:h, :w]).max(2) < 40).mean(), (s, b, r)))
    L.sort(); print("画素の一致（人物・動く水をふくむ）：まん中 %.3f" % L[len(L) // 2][0], "低い順", [("%.3f" % v, t) for v, t in L[:8]])
if "2" in want:
    ok = ng = 0
    for t in R.all():
        if t[0] == 1: continue
        for x, y, it, tall, wid in R.walls(*t):
            hit = None; W = R.solid(*t).shape[1] * 16; A = R.solid(*t)
            for dx in (-26, 26, -34, 34, -42, 42):
                fl = R.floor(*t, x + dx, y + 20) if 16 < x + dx < W - 16 else None
                if fl is None or abs(fl - y - 16) > 40: continue
                n.load_state(S); go(n, *t, x + dx, fl, R=R, wait=30, step=god)
                if tuple(n.ram[0x34:0x37]) != t or n.ram[0x18] != 4: continue
                n.poke(0x8B, 2); d = "right" if dx < 0 else "left"; n.hold(d); n.run(3); n.pad = 0; n.run(20)
                for k in range(4):
                    q = ("down",) if k & 1 else (); n.hold(*q); n.run(10); n.hold(*q, "b"); n.run(6); n.hold(*q); n.run(26); god(n)
                    if n.ram[0xF4 + wid]: hit = (dx, k); break
                n.pad = 0
                if hit: break
            n.run(12); fr = [(hex(n.ram[0x48C + j]), hex(n.ram[0x400 + j])) for j in range(28) if n.ram[0x48C + j] == 0xE and n.ram[0x400 + j] in (0x1C, 0x10, 0x58, 0x22, 0x5A)]; ok += bool(hit); ng += not hit; print(t, (x, y), ("肉", "大ハート", "空", "石", "1UP")[it], "印", wid, "こわれた" if hit else "試せず", fr)
    print("こわれた", ok, "試せず", ng)
