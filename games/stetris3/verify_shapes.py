"""ブロックの形（種類 0〜9 × 4 向き）と，スパークリスの爆弾の位置を，1つずつ置かせて測る（theme/app.js の SHAPE・BOMB と見比べる）． python3 games/stetris3/verify_shapes.py
前もって states.py で Msc（スパークリスの対戦なし）の状態を作っておく"""
import json, os, pickle, re, sys
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."); sys.path.insert(0, os.path.join(R, "tools"))
from nesrun import Nes
n = Nes(game="stetris3"); b = lambda a: int(n.peek(a)[0]); w = lambda a: b(a) | b(a + 1) << 8; S = pickle.load(open(os.path.join(R, ".cache", "stetris3", "Msc.st"), "rb"))
def lay(t, ro, at):
    n.load_state(S); n.run(1)
    for a, v in ((0x7E1542, t), (0x7E1544, ro * 2), (0x7E1562, ro * 2), (0x7E1546, at & 255), (0x7E1547, at >> 8)): n.poke(a, v)
    for i in range(0x3A0):
        if 11 <= i % 32 <= 20: n.poke(0x7E3800 + i, 0)
    f = n.peek(0x7E3800, 0x3A0).copy(); n.hold("down")
    for _ in range(300):
        p = w(0x7E1540); n.run(1)
        if b(0x7E153E) != 4: break
    n.pad = 0; n.run(4); g = n.peek(0x7E3800, 0x3A0); return [([(i - p + 8) // 32, (i - p + 8) % 32 - 8], int(g[i])) for i in range(0x3A0) if f[i] != g[i]]
shape = [[[c for c, _ in lay(t, r, 0)] for r in range(4)] for t in range(10)]
bomb = [[[next((k for k, (_, v) in enumerate(lay(t, r, a)) if v == 0x81), -1) for a in range(1, 5)] for r in range(4)] for t in range(7)]
J = lambda x: json.dumps(x, separators=(",", ":")); print("SHAPE =", J(shape)); print("BOMB =", J(bomb))
p = os.path.join(R, "games", "stetris3", "theme", "app.js")
if os.path.exists(p):
    s = open(p, encoding="utf-8").read(); print("app.js の表と", "全部一致" if J(shape) in s and J(bomb) in s else "ちがう！")
