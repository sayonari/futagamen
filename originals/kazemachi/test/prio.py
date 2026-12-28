"""主人公と敵の弾が，横 8 個の決まりで消えていないか：python3 test/prio.py 面"""
from bot import *
st = int(sys.argv[1]); b = Bot(1, 3); n = b.n; b.begin(st, 2); fr = dh = db = 0; G = {l.split()[0]: int(l.split()[2]) for l in open(R + "/build/gen.inc") if "=" in l}
for i in range(1800):
    v = b.step(1)
    if v["mode"] != 2: break
    o = n.ram[0x200:0x300].reshape(64, 4).astype(int); L = np.zeros(272, int); fr += 1; h = k = 0
    for y, t, a, x in o:
        if y >= 239: continue
        s = t >> 1; lost = (L[y + 1:y + 17] >= 8).any(); L[y + 1:y + 17] += 1
        h += lost and s < 32; k += lost and s in (G["SL_RAIN"], G["SL_ICE"], G["SL_NEED"], G["SL_ORB"])
    dh += h > 0; db += k > 0
print(dict(面=st, コマ=fr, 主人公が欠けた=dh, 弾が欠けた=db))
