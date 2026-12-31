"""操作の列を走らせて一覧の絵を作る： N(gid)；n.go("start:5 w:60 a", "名前")"""
import os, sys, pickle; H = os.path.dirname(os.path.abspath(__file__)); R = os.path.dirname(os.path.dirname(os.path.dirname(H))); sys.path[:0] = [os.path.join(R, "tools"), H]
import numpy as np; from PIL import Image; from nesrun import Nes
class N:
    def __init__(s, gid): s.n = Nes(game=gid); s.d = os.path.join(R, ".cache", gid) + "/"; s.f = []
    def snap(s): s.f.append(s.n.frame[..., :3].astype(np.uint8).copy())
    def go(s, ops, snap=True):
        """名前[:押すコマ数[:後の待ち]]．w:コマ数＝待つ．x3 のように頭に回数を付けられる（3*a:5:20）"""
        for op in ops.split():
            k = 1
            if "*" in op: k, op = op.split("*"); k = int(k)
            for _ in range(k):
                q = op.split(":"); t = int(q[1]) if len(q) > 1 else 5; w = int(q[2]) if len(q) > 2 else 20
                if q[0] == "w": s.n.run(t)
                elif q[0] == "s": s.snap(); continue
                else: s.n.hold(*q[0].split("+")); s.n.run(t); s.n.pad = 0; s.n.run(w)
            if snap and q[0] != "s": s.snap()
        return s
    def sheet(s, name="z", cols=8, scale=1):
        h, w = s.f[0].shape[:2]; r = (len(s.f) + cols - 1) // cols; o = np.zeros((r * (h + 2), cols * (w + 2), 3), np.uint8) + 90
        for i, f in enumerate(s.f): y, x = i // cols * (h + 2), i % cols * (w + 2); o[y:y + h, x:x + w] = f
        im = Image.fromarray(o); im = im.resize((im.width * scale, im.height * scale), 0) if scale > 1 else im; im.save(s.d + name + ".png"); s.f = []; return s
    def save(s, name): pickle.dump(s.n.save_state(), open(s.d + name + ".st", "wb")); return s
    def load(s, name): s.n.load_state(pickle.load(open(s.d + name + ".st", "rb"))); s.n.run(1); return s
    def st(s): return s.n.save_state()
    def wr(s, *kv):
        for a, v in kv: s.n.poke(a, v)
    def world(s, x, y):
        """世界地図の (x, y) へ出る（ゲームが扉から出る時と同じ書き方）"""
        s.wr((0xC926, (x & 15) << 4 | 8), (0xC927, x >> 4), (0xC928, (y & 15) << 4 | 8), (0xC929, y >> 4), (0xCAEF, 0), (0xCAF0, 0), (0xC91F, 0), (0xC920, 0), (0xCB91, 1), (0xC91E, 0)); b = int(s.n.peek(0xC8E7)[0]); s.wr((0xC8E7, b & ~0x60)); b = int(s.n.peek(0xC8E8)[0]); s.wr((0xC8E8, b | 0x80), (0xC923, 1)); s.n.run(150); return s
    def area(s, a, f, e=0):
        s.wr((0xC91F, a), (0xC920, f), (0xC921, e), (0xCAEF, 0), (0xCAF0, 0), (0xCB91, 1), (0xC91E, 0), (0xD296, a), (0xD297, f), (0xD298, e)); b = int(s.n.peek(0xC8E7)[0]); s.wr((0xC8E7, b & ~0x60)); b = int(s.n.peek(0xC8E8)[0]); s.wr((0xC8E8, b | 0x80), (0xC923, 1)); s.n.run(150); return s
