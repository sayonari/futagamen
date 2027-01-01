"""館の全体図の並べ方を決める（手元で1回だけ動かし，結果の layout.json を使う）．区域ごとに，扉どうしが近くなるよう部屋の置き場所を探す"""
import json, os, random, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, "..", "..", "tools")]
import numpy as np, gamelib, romdata

AREA = [["1階", [0x55, 0x00, 0x20, 0x1F, 0x3A, 0x1B, 0x03, 0x0E, 0x22, 0x0D]], ["2階", [0x31, 0x32, 0x47, 0x35, 0x4E]], ["東の棟", [0x01, 0x21, 0x13, 0x42, 0x1E, 0x46]], ["東の庭", [0x30, 0x0F, 0x44, 0x45]],
        ["北の棟", [0x09, 0x43, 0x04, 0x3B, 0x3D, 0x3E]], ["中庭", [0x02, 0x23, 0x24, 0x25, 0x3C, 0x06, 0x07, 0x38, 0x08, 0x41, 0x3F, 0x37, 0x1A, 0x05]], ["湖", [0x27, 0x10]], ["地下室", [0x11, 0x1C, 0x1D, 0x28, 0x40, 0x39, 0x48, 0x12, 0x33, 0x14]],
        ["奥の館", [0x0A, 0x4C, 0x4D, 0x4B, 0x2C, 0x34, 0x2D, 0x2B, 0x2E, 0x0B, 0x49, 0x2F, 0x29, 0x2A]], ["地下の迷宮", [0x15, 0x16, 0x17, 0x18, 0x0C]], ["闇の底", [0x19]]]


def crop(R, r):
    """歩ける所（と仕掛け）を囲む四角．[x0, y0, 幅, 高さ]（マス）"""
    K = R.kind(r); h, w = K.shape; ok = ~np.isin(K, (1,)) & (K != 0x16); C = R.cells(r); seen = np.zeros((h, w), bool); q = [(y, x) for x, y, *_ in R.exits(r) if y < h and x < w] + [(f[2], f[1]) for f in R.floor() if f[0] == r]
    if not q: q = [tuple(v) for v in np.argwhere(ok)[:1]]
    for p in q: seen[p] = True
    while q:
        y, x = q.pop()
        for j, i in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
            if 0 <= j < h and 0 <= i < w and not seen[j, i] and (ok[j, i] or 0x440 <= C[j, i] < 0x600 or K[j, i] == 0x16): seen[j, i] = True; q.append((j, i))
    for x, y, *_ in R.exits(r): seen[min(y, h - 1), min(x, w - 1)] = True
    ys, xs = np.nonzero(seen); x0, y0, x1, y1 = max(0, xs.min() - 2), max(0, ys.min() - 2), min(w, xs.max() + 3), min(h, ys.max() + 3); return [int(v) for v in (x0, y0, x1 - x0, y1 - y0)]


def place(R, rooms, B, seed=1, it=60000):
    rnd = random.Random(seed); G = 2; L = []
    for r in rooms:
        for x, y, d, dx, dy in R.exits(r):
            if d in rooms and d != r: L.append((r, x - B[r][0], y - B[r][1], d, dx - B[d][0], dy - B[d][1]))
    P = {}; x = 0
    for r in rooms: P[r] = [x, 0]; x += B[r][2] + G
    def over(r, p):
        for q in rooms:
            if q != r and p[0] < P[q][0] + B[q][2] + G and P[q][0] < p[0] + B[r][2] + G and p[1] < P[q][1] + B[q][3] + G and P[q][1] < p[1] + B[r][3] + G: return True
        return False
    def cost():
        c = sum(abs(P[a][0] + x - P[b][0] - u) + abs(P[a][1] + y - P[b][1] - v) for a, x, y, b, u, v in L) * 1.0
        X0 = min(P[r][0] for r in rooms); Y0 = min(P[r][1] for r in rooms); W = max(P[r][0] + B[r][2] for r in rooms) - X0; H = max(P[r][1] + B[r][3] for r in rooms) - Y0
        return c + (W + H) * 1.6 + max(W, H) * 1.2
    best = None; cur = cost(); T = 60.0
    for k in range(it):
        T = 60 * (1 - k / it) ** 2 + 0.3; r = rnd.choice(rooms); o = P[r][:]; s = max(2, int(50 * (1 - k / it)))
        if L and rnd.random() < .3:
            e = rnd.choice(L); r = e[0]; o = P[r][:]; b = e[3]; n = [P[b][0] + e[4] - e[1] + rnd.randint(-6, 6), P[b][1] + e[5] - e[2] + rnd.randint(-6, 6)]
        else: n = [o[0] + rnd.randint(-s, s), o[1] + rnd.randint(-s, s)]
        if over(r, n): continue
        P[r] = n; c = cost()
        if c < cur or rnd.random() < np.exp((cur - c) / T): cur = c
        else: P[r] = o
        if best is None or cur < best[0]: best = (cur, {q: v[:] for q, v in P.items()})
    return best


if __name__ == "__main__":
    R = romdata.Rom(gamelib.prg(gamelib.rom_bytes(gamelib.game("sweethome")))); B = {r: crop(R, r) for _, L in AREA for r in L}; out = {"area": [], "room": {}}
    for n, L in AREA:
        b = min((place(R, L, B, s) for s in range(1, 5)), key=lambda q: q[0]); P = b[1]; X0 = min(P[r][0] for r in L); Y0 = min(P[r][1] for r in L); W = max(P[r][0] + B[r][2] for r in L) - X0; H = max(P[r][1] + B[r][3] for r in L) - Y0
        out["area"].append([n, W, H]); print(n, W, H, round(b[0]))
        for r in L: out["room"][str(r)] = [len(out["area"]) - 1, P[r][0] - X0, P[r][1] - Y0] + B[r]
    json.dump(out, open(os.path.join(HERE, "layout.json"), "w"), ensure_ascii=False, separators=(",", ":"))
