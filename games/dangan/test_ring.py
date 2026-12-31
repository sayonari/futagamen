"""緑の輪（下画面の「安全な場所」）と同じ計算で自機を動かし，じっとしている時・でたらめに動く時と，やられる回数をくらべる： python3 games/dangan/test_ring.py"""
import math, os, random, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.realpath(__file__)), "..", "..", "tools"))
from nesrun import Nes
n = Nes(game="dangan"); P = lambda a, k=1: [int(v) for v in n.peek(a, k)]
n.run(400); n.press("start", 5, 60); n.poke(0xD543, 1); n.press("a", 5, 100); sel = n.save_state()
def play(st, how, sec=60, seed=0):
    n.load_state(sel); random.seed(seed)
    for _ in range(st - 1): n.press("down", 4, 12)
    n.press("a", 5, 60)
    while P(0xD537)[0] or P(0xD538)[0] != 16 or not P(0xD300)[0]: n.run(10)
    prev = {}; goal = None; miss = 0; li = P(0xD539)[0]; m = (80, 108)
    for _ in range(sec * 10):
        o = P(0x3000000, 2)
        if o[0] > 20: m = (o[1] - 4, o[0] - 12)
        b = P(0xD000, 0x340); now = {i: (b[0x100 + i] + 16 + b[i] / 256, b[0x300 + i] + 7 + b[0x200 + i] / 256) for i in range(60) if b[0x100 + i] != 255}; B = []
        for i, q in now.items():
            p = prev.get(i, q); v = (q[0] - p[0], q[1] - p[1]); B.append(q + (v if abs(v[0]) + abs(v[1]) < 16 else (0, 0)))
        prev = now
        def risk(x, y):
            k = math.hypot(x - m[0], y - m[1]); r = 99
            for t in range(1, 10):
                z = min(1, 3 * t / max(1, k)); px, py = m[0] + (x - m[0]) * z, m[1] + (y - m[1]) * z
                for u in B: r = min(r, math.hypot(u[0] + u[2] * t - px, u[1] + u[3] * t - py) + t * 0.25)
            return r
        if how == "ring":
            here = risk(*m); best, bs = (goal, min(18, risk(*goal)) + 1.5) if goal else (None, -99)
            for dy in range(-24, 25, 6):
                for dx in range(-24, 25, 6):
                    x, y = m[0] + dx, m[1] + dy
                    if 21 <= x <= 139 and 56 <= y <= 122:
                        s = min(18, risk(x, y)) - math.hypot(dx, dy) * 0.06
                        if s > bs: best, bs = (x, y), s
            goal = m if here > 15 else best; g = goal
        elif how == "still": g = m
        else: g = (m[0] + random.randint(-24, 24), m[1] + random.randint(-24, 24))
        k = [d for d, c in (("left", g[0] < m[0] - 1), ("right", g[0] > m[0] + 1), ("up", g[1] < m[1] - 1), ("down", g[1] > m[1] + 1)) if c]
        n.hold(*k) if k else setattr(n, "pad", 0); n.run(6); n.pad = 0; l = P(0xD539)[0]; miss += l < li; n.poke(0xD539, 115); li = 115
    return miss
for s in range(1, 7): print("STAGE", s, "60 秒で やられた回数：輪のとおり", play(s, "ring"), " じっとしている", play(s, "still"), " でたらめ", play(s, "rand"), flush=True)
