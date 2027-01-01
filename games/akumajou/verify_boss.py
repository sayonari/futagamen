"""ボス6体に，むち3段階とサブウェポン5種を当て，1発で減る体力（64 が満タン）を数える（先に bossrig.py）"""
import os, pickle, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bossrig import *
from nesrun import Nes
n = Nes(rom=patched()); n.run(5); T = {3: 0x19, 6: 0x1B, 9: 0x1A, 12: 0x1C, 15: 0x18, 18: 0x1D}
for mode in ("", "e"):
    for s in T:
        out = []
        for w in ("w0", "w1", "w2", 8, 9, 11, 13, 15):
            n.load_state(pickle.load(open(os.path.join(C, "boss%d%s.st" % (s, mode)), "rb"))); n.run(1); hp = None; D = []; t = 0
            n.poke(0x70, int(w[1]) if isinstance(w, str) else 2); n.poke(0x15B, 0 if isinstance(w, str) else w); n.poke(0x71, 99); n.poke(0x64, 0)
            while t < 420 and len(D) < 12:
                r = n.ram.astype(int); b = [i for i in range(4, 14) if r[0x434 + i] & 0x7F == T[s]]; n.poke(0x45, 64); n.poke(0x7E, 0); n.poke(0x5B, 200)
                if b and r[0x46C] != 9:
                    i = b[0]; d = (r[0x38C] + 34) if r[0x38C] < 190 else r[0x38C] - 34; n.poke(0x38C + i, d); n.poke(0x354 + i, max(40, r[0x3F] - (8 if w != 11 else -4))); n.poke(0x450, 0 if r[0x38C] < 190 else 1)
                n.hold(*(["b"] if t % 40 < 4 else []), *([] if isinstance(w, str) or t % 40 >= 4 else ["up"])); n.run(1); t += 1; r = n.ram.astype(int); h = r[0x1A9] + r[0x1A8] / 256
                if hp is not None and h < hp: D.append(round(hp - h, 2))
                hp = h
            out.append("%s:%s" % (w if isinstance(w, str) else {8: "短剣", 9: "ブーメラン", 11: "聖水", 13: "斧", 15: "時計"}[w], ",".join("%g" % x for x in D[:7]) + ("…計%g" % sum(D) if len(D) > 7 else "")))
        print("やさしい" if mode else "ふつう", "面", s, " | ".join(out))
