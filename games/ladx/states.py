"""夢をみる島の確認用の道具： python3 games/ladx/states.py [ladx|la]
  L(id)＝動かす物．warp(種類, 地図, 部屋, x, y) は，ゲームが階段で移るときの表（$D401〜）に行き先を書いて，そのまま移らせる（確かめ用．下画面では使わない）"""
import os, sys
H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(H, "..", "dq12gb", "dev"), H]
from k import N
class L(N):
    def __init__(s, gid="ladx"):
        os.makedirs(os.path.join(H, "..", "..", ".cache", gid), exist_ok=True); N.__init__(s, gid); s.gid = gid
    def p(s, a, n=1): q = s.n.peek(a, n); return int(q[0]) if n == 1 else q
    def begin(s):
        """題名 → 名前 → 家で起きて動ける所まで"""
        s.go("w:600 start:5:200", 0); s.save("title"); s.go("start:5:60 a:5:60 a:5:60 a:5:60 start:5:60 start:5:200", 0); s.save("bed")
        for _ in range(60):
            s.go("a:5:40", 0)
            if s.p(0xC19F) == 0 and s.p(0xDB95) == 0xB: s.go("down:20:10", 0)
            if s.p(0xC19F) == 0 and s.p(0xC11C) == 0 and s.p(0xFF99) > 0x40 and s.p(0xDB44): break
        s.save("home"); return s
    def warp(s, k, m, r, x=0x50, y=0x50, wait=200):
        s.wr(*[(0xD401 + i * 5 + j, v) for i in range(4) for j, v in enumerate((k, m, r, x, y))], *[(0xD416 + i, s.p(0xFF98) >> 4 | (s.p(0xFF99) - 8) & 0xF0) for i in range(4)], (0xC16B, 0), (0xC11C, 3)); s.n.run(wait); return s
    def where(s): return (s.p(0xDBA5), s.p(0xFFF7), s.p(0xFFF6))
    def db(s, o, *v): s.wr(*[(0xDB00 + o + i, x) for i, x in enumerate(v)])
    def rich(s, lv=8, frac=.8, seed=1, trade=9):
        """途中の持ち物と記録を書く（作った状態）．lv＝集めた楽器の数"""
        import random; R = random.Random(seed); s.db(0, 1, 5, 4, 2, 10, 8, 3, 12, 9, 11, 6 if lv > 4 else 0, 7 if lv > 7 else 0); s.db(0x0C, int(lv > 3), 1, trade, 0x12); s.db(0x11, 1, int(lv > 3), int(lv > 5), int(lv > 6), 6 if lv > 2 else 3); s.db(0x43, 2 if lv > 5 else 1, 2 if lv > 6 else 1, 0x30); s.db(0x48, 2, 6, 0); s.db(0x4C, 0x20, 0x30, 2 if lv > 6 else 1); s.db(0x56, 0); s.db(0x5A, 0x40, 9, 2, 3, 0x45); s.db(0x76, 0x40, 0x60, 0x60)
        for k in range(8): s.db(0x65 + k, (3 if k < lv else 0) | (4 if k == 6 and lv > 6 else 0)); s.db(0x16 + k * 5, *([1, 1, 1, 1, 0] if k < lv else [1, int(k == lv), 0, 0, 2] if k == lv else [0] * 5))
        for g in range(3):
            for r in range(256):
                if R.random() < (frac if g == 0 else frac * .8): s.wr((0xD800 + g * 256 + r, 0x80 | (0x10 if R.random() < .4 else 0) | (0x20 if R.random() < .3 else 0) | (R.randrange(16) if g else 0)))
        return s
def make(gid):
    s = L(gid).begin(); print("家", s.where()); s.warp(0, 0, 0xA2, 0x58, 0x52); s.save("out"); s.rich(2, .45, 3, 3); s.warp(0, 0, 0x92, 0x48, 0x60); s.save("early"); s.rich(5, .75, 1, 9); s.warp(0, 0, 0x8A, 0x48, 0x60); s.save("mid"); s.rich(8, 1, 2, 14); s.warp(0, 0, 0x06, 0x50, 0x50); s.save("late")
    ent = [0x17, 0x36, 0x52, 0x7A, 0xA1, 0xD4, 0x0E, 0x5D, 0x70]
    for k, r in enumerate(ent):
        s.load("mid"); s.rich(k, .7, k, min(14, k * 2)); s.warp(1, k, r, 0x50, 0x70)
        for _ in range(5): s.go("b:5:30", 0) if s.p(0xC19F) else None
        s.go("up:40:20"); s.save("d%d" % k); print("迷宮", k + 1, s.where(), hex(s.p(0xDBAE)))
    if gid == "ladx": s.load("mid"); s.warp(1, 0xFF, 0x12, 0x50, 0x70); s.go("b:5:40 b:5:40 up:30:20"); s.save("d9"); print("色", s.where(), hex(s.p(0xDBAE)))
    s.load("mid"); s.warp(1, 0x0A, 0xAB, 0x50, 0x60); s.save("cave"); s.load("mid"); s.warp(1, 0x10, 0xA2, 0x50, 0x60); s.save("house"); s.sheet("st", 5)
    s.load("early"); s.db(0x5A, 1); s.db(0x0D, 0); s.warp(0, 0, 0x35, 0x48, 0x60)
    s.db(0x94, 40); s.go("w:200"); s.snap()
    for _ in range(10):
        s.go("w:60"); 
        if s.p(0xDB5A) == 0: break
    s.go("w:500"); s.save("dead"); s.go("w:1"); print("たおれた後", hex(s.p(0xDB95)), hex(s.p(0xDB96)), s.p(0xDB5A)); s.sheet("dead", 6)
if __name__ == "__main__": make(sys.argv[1] if len(sys.argv) > 1 else "ladx")
