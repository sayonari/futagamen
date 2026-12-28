"""ボーナス面でコインを取ったときに変わる番地を実測する（bonus0.st から，はねながら左右へ動いてコインを取る）"""
import os, pickle, sys
import numpy as np
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, "tools"))
from nesrun import Nes
GID = "mariobrosclassic"; C = os.path.join(ROOT, ".cache", GID)
nes = Nes(game=GID); nes.load_state(pickle.load(open(os.path.join(C, "bonus0.st"), "rb"))); nes.run(60)
prev = nes.ram.astype(int); F = []
def slots(r): return sum(1 for s in range(2, 12) if r[0x300 + s * 0x20] and r[0x300 + s * 0x20 + 0x0F] == 0xF0)
n0 = slots(prev)
for f in range(700):
    nes.hold(*(["left" if f < 330 else "right"] + (["a"] if f % 45 < 18 else []))); nes.run(1); r = nes.ram.astype(int)
    if slots(r) != slots(prev):
        print("コマ", f, "コインのスロット", slots(prev), "→", slots(r), "score %02X%02X%02X" % tuple(r[0x95:0x98]),
              "変わった番地:", [("%04X" % a, prev[a], r[a]) for a in range(0x4A0, 0x4D0) if prev[a] != r[a] and a not in (0x4B1, 0x4B2, 0x4B3)])
        F.append(nes.frame.copy())
    prev = r
nes.pad = 0; F.append(nes.frame.copy()); pickle.dump(nes.save_state(), open(os.path.join(C, "bonus2.st"), "wb"))
print("4B0..:", " ".join("%02X" % x for x in r[0x4B0:0x4C0]))
Image.fromarray(np.hstack(F[-3:])).save(os.path.join(C, "bonus_coin.png"))
