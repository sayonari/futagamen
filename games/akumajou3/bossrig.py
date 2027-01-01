"""ボス戦の場面を作り，武器ごとの効き目を数える（体力は減らないようにした自動操作．近づいて打ち続ける）．  python3 games/akumajou3/bossrig.py [番号…]
場面は .cache/akumajou3/boss<番号>.st に残す（play.py でも使う）"""
from scene import *
# 番号（$BE）: (部屋, 立つ所の x, はじまるまで待つコマ, 歩く向き)
AT = {1: ((0, 3, 0), 930, 60, ""), 2: ((2, 4, 0), 350, 60, ""), 3: ((1, 2, 2), 150, 200, "left"), 4: ((6, 2, 0), 200, 60, ""), 5: ((7, 4, 1), 330, 200, "right"), 6: ((8, 2, 1), 660, 60, ""), 7: ((4, 2, 2), 640, 60, ""), 8: ((5, 3, 0), 420, 60, ""),
      9: ((3, 4, 1), 640, 60, ""), 10: ((3, 2, 1), 360, 60, ""), 11: ((13, 3, 1), 64, 60, ""), 12: ((12, 2, 0), 1440, 60, ""), 19: ((11, 2, 0), 336, 60, ""), 29: ((10, 6, 2), 350, 60, "")}


def stand(R, t, x): x = min((q for q in range(16, R.layout(*t).shape[1] * 32, 16) if R.floor(*t, q, 150)), key=lambda q: abs(q - x)); return x, R.floor(*t, x, 150)
def scene(n, k, R, S):
    t, x, w, d = AT[k]; x, f = stand(R, t, x); n.load_state(S); go(n, *t, x, f, R=R, wait=40, step=god)
    if d: n.hold(d)
    for _ in range(w):
        n.run(1); god(n)
        if d and n.ram[0xBE]: n.pad = 0
    n.pad = 0
def fight(n, sub, frames=1500):
    """sub＝0 むち，1 オノ，2 ブーメラン，3 短剣，4 聖水 → (減らした量, 当たった数, 1回の最大, たおすまでのコマ)"""
    import random; random.seed(3); h = 64; L = []; n.poke(0x82, sub); n.poke(0x84, 0); n.poke(0x8B, 2); hist = []
    for i in range(frames):
        r = n.ram; god(n); n.poke(0x81, 0x99); v = int(r[0x4B])
        if v < h: L.append(h - v)
        h = v
        if h == 0: return 64, len(L), max(L), i
        ob = [j for j in range(1, 13) if 1 <= r[0x54E + j] <= 15 and not r[0x470 + j] & 0x80]
        if not ob: ob = [j for j in range(1, 13) if r[0x54E + j] and r[0x54E + j] < 0x70]
        b = []
        if ob:
            px, py = int(r[0x438]), int(r[0x41C]); j = min(ob, key=lambda q: abs(int(r[0x438 + q]) - px)); dx = int(r[0x438 + j]) - px; dy = int(r[0x41C + j]) - py; want = 36 if sub == 0 else 50 if sub in (1, 4) else 60; face = "right" if dx > 0 else "left"; back = "left" if dx > 0 else "right"
            if i % 24 == 0 and dy < -30: b.append("a")
            if i % 24 in (6, 7, 8): b += ["b"] + (["up"] if sub else [])
            elif abs(dx) > want: b.append(face)
            elif abs(dx) < want - 24 and i % 24 < 20: b.append(back)
            elif i % 24 >= 20: b.append(face)
            if i % 24 in (1, 2, 3, 4) and dy < -30: b.append("a")
        n.hold(*b); n.run(1)
    n.pad = 0; return sum(L), len(L), max(L or [0]), None


if __name__ == "__main__":
    n = boot(); R = rom(); S = n.save_state(); ks = [int(a) for a in sys.argv[1:]] or list(AT)
    for k in ks:
        scene(n, k, R, S); st = n.save_state(); pickle.dump(st, open(os.path.join(G["cache"], "boss%d.st" % k), "wb")); print(k, AT[k][0], "$BE", n.ram[0xBE], "体力", n.ram[0x4B], end="  "); sys.stdout.flush()
        for s, nm in enumerate(("むち", "オノ", "ブーメラン", "短剣", "聖水")): n.load_state(st); print(nm, fight(n, s), end="  "); sys.stdout.flush()
        print()
