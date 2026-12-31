"""それゆけエビス丸の確認用の状態を作る： python3 games/ebisumaru/states.py → .cache/ebisumaru/ に t_town（まちの始め），t_gate（はじめの門の手前）．stage(n, 世界, 面) で，番号を書きかえてどの面でも始められる"""
import collections, os, pickle, sys
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT
C = os.path.join(ROOT, ".cache", "ebisumaru"); b = lambda n, x: int(n.peek(0x7E0000 + x)[0]); w = lambda n, x: b(n, x) | b(n, x + 1) << 8
def pos(n): return w(n, 0x3F8) // 4, w(n, 0x3FC) // 4 - 64
def board(n): return any(b(n, 0x6000 + i * 4) for i in range(0, 256, 3))
def stage(n, wd, st):
    n.load_state(pickle.load(open(os.path.join(C, "t_gate.st"), "rb")))
    for i in range(200):      # 門に入ると位置が 0 になる．盤面が読みこまれるまで，毎コマ番号を書きつづける
        if w(n, 0x3F8): n.hold("left")
        else: n.pad = 0; n.poke(0x7E005C, wd - 1); n.poke(0x7E005E, st - 1)
        n.run(1)
    n.pad = 0; n.run(300)
def shape(n): return bytes(1 if q & 128 else q for q in (b(n, 0x6000 + i * 4) for i in range(256)))      # 床の形（矢印の向きは毎回ちがうので，まとめる）
if __name__ == "__main__":
    os.makedirs(C, exist_ok=True); n = Nes(game="ebisumaru"); n.run(600); n.press("start", 5, 150); n.run(200); n.press("start", 5, 200); n.run(200)
    for k in ("a", "b", "start", "a", "a"): n.press(k, 5, 300)
    pickle.dump(n.save_state(), open(os.path.join(C, "t_town.st"), "wb")); print("まち", b(n, 0x5A), pos(n)); D = {"down": (1, 0), "up": (-1, 0), "right": (0, 1), "left": (0, -1)}; T = (67, 17)
    g = n.ram[0x13000:0x13000 + 192 * 108].reshape(108, 192) if hasattr(n, "ram") else np.frombuffer(bytes(n.peek(0x7F3000, 192 * 108)), np.uint8).reshape(108, 192); k = None
    for i in range(6000):
        p = pos(n)
        if p == T: break
        if k is None or w(n, 0x3F8) % 4 == 2 and w(n, 0x3FC) % 4 == 2:
            q = collections.deque([T]); f = {T: None}
            while q:
                c = q.popleft()
                for m, (dx, dy) in D.items():
                    o = (c[0] - dx, c[1] - dy)
                    if o not in f and 0 <= o[0] < 192 and 0 <= o[1] < 108 and g[o[1], o[0]] == 0: f[o] = m; q.append(o)
            k = f[p]
        n.hold(k); n.run(1)
    n.pad = 0; n.run(5); pickle.dump(n.save_state(), open(os.path.join(C, "t_gate.st"), "wb")); print("門の手前", pos(n))
    S = {}
    for wd in range(1, 8):
        for st in range(1, 8): stage(n, wd, st); S.setdefault(shape(n), []).append("%d-%d" % (wd, st))
    print("ちがう形の盤面", len(S), [v for v in S.values() if len(v) > 1])
