"""「ほると どうなる」の計算を，本物のゲームで確かめる： python3 games/drillergb/verify_fall.py [回数=400] [乱数の種=3]
下画面と同じきまり（同じ種類がつながった かたまり．×どうしもつながる．カプセルは 1 つずつ．下から順に ささえをたどる）で，ささえを失うマスを出し，掘ったあと 30 コマの間に ぐらぐらし始めたマスと比べる"""
import os, pickle, random, sys
import numpy as np
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."); sys.path.insert(0, os.path.join(R, "tools"))
from nesrun import Nes, ROOT
n = Nes(game="drillergb"); b = lambda a: int(n.peek(a)[0]); N = int(sys.argv[1]) if len(sys.argv) > 1 else 400; random.seed(int(sys.argv[2]) if len(sys.argv) > 2 else 3); n.load_state(pickle.load(open(os.path.join(ROOT, ".cache", "drillergb", "s0.st"), "rb"))); n.run(1)
cells = lambda: n.ram[0x1000:0x1700].reshape(7, 32, 8).transpose(1, 0, 2)[:, :, 0].copy()
def comps(v):
    H, W = v.shape; lab = -np.ones((H, W), int); L = []
    for y in range(H):
        for x in range(W):
            if lab[y, x] >= 0 or not v[y, x]: continue
            st = [(y, x)]; lab[y, x] = len(L); q = []
            while st:
                a, c = st.pop(); q.append((a, c))
                if v[y, x] == 5: continue
                for d, e in ((a - 1, c), (a + 1, c), (a, c - 1), (a, c + 1)):
                    if 0 <= d < H and 0 <= e < W and lab[d, e] < 0 and v[d, e] == v[y, x]: lab[d, e] = len(L); st.append((d, e))
            L.append(q)
    return lab, L
def loose(v, bottom):
    lab, L = comps(v); ok = [any(a >= bottom for a, _ in q) for q in L]; ch = True
    while ch:
        ch = False
        for i, q in enumerate(L):
            if not ok[i] and any(a + 1 < v.shape[0] and lab[a + 1, c] >= 0 and lab[a + 1, c] != i and ok[lab[a + 1, c]] for a, c in q): ok[i] = ch = True
    return {c for i, q in enumerate(L) if not ok[i] for c in q}
st = dict(ほった=0, 全部一致=0, くずれるかが一致=0, 本当にくずれた=0, 頭の上_当たり=0, 頭の上_見のがし=0, 頭の上_空ぶり=0)
for _ in range(N):
    n.poke(0xC686, 100); n.poke(0xC683, 2); n.press(random.choice(["down", "down", "left", "right", "up"]), 3, random.choice([4, 30, 60])); c0 = cells(); p = (b(0xC607) | b(0xC608) << 8) >> 4 & 31; x = b(0xC604) // 16; f = b(0xC619) & 3
    if (c0 & 0x18).any() or b(0xFF8B) != 6: n.press("a", 3, 20); continue
    v = np.array([c0[(p + k) % 32] & 7 for k in range(-14, 14)]); bot = min([y for y in range(15, 28) if (v[y] == 7).all()] + [28]) - 1; v[bot + 1:] = 0; dy, dx = ((0, 1), (0, -1), (1, 0), (-1, 0))[f]; ty, tx = 14 + dy, x + dx
    if not 0 <= tx < 7 or v[ty, tx] in (0, 5, 6, 7): continue
    lab, L = comps(v); D = set(L[lab[ty, tx]]); w = v.copy(); base = loose(v, bot)
    for q in D: w[q] = 0
    u = loose(w, bot) - base; n.press("a", 3, 0); fall = set(); dug = False
    for t in range(30):
        n.run(1); c1 = cells()
        for a, c in np.argwhere(c1 & 0x18):
            y = (a - p + 14) % 32
            if y < 28: fall.add((int(y), int(c)))
        dug |= c1[(p + dy) % 32, tx] & 7 != v[ty, tx] or (ty, tx) in fall
    n.run(80)
    if not dug: continue
    fall -= D; hit = any(c == x and y < 14 for y, c in u); real = any(c == x and y < 14 for y, c in fall); st["ほった"] += 1; st["全部一致"] += u == fall; st["くずれるかが一致"] += bool(u) == bool(fall); st["本当にくずれた"] += bool(fall); st["頭の上_当たり"] += hit and real; st["頭の上_見のがし"] += real and not hit; st["頭の上_空ぶり"] += hit and not real
print(st)
