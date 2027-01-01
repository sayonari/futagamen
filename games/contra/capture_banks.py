"""面のはじめとボスの前で，背景の絵の組（CHR の 1KB ×4）と色を写す → banks.json（数字だけ．ふだんは使わない）．先に bossrig.py"""
import json
from scene import *
if __name__ == "__main__":
    n = boot(); o = []
    for lv in range(1, 9):
        L = []
        for nm in ("lv%d" % lv, "boss%d" % lv):
            get(n, nm)
            for _ in range(20 if nm[0] == "l" else 400): god(n); n.poke(0x334, 60) if nm[0] == "b" and lv not in (2, 4) else None; n.run(1)
            r = n.ram; L.append([[int(v) for v in r[0x7F4:0x7F8]], [int(v) & 63 for v in r[0x7C0:0x7D0]]])
        o.append(L); print(lv, L)
    json.dump(o, open(os.path.join(HERE, "banks.json"), "w"), separators=(",", ":"))
