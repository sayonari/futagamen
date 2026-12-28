"""ドラゴンズレア：番地さがしと確認用の場面づくり．  python3 games/dragonslair/probe.py
  .cache/dragonslair/start.st（最初の場面で操作できる状態）を作り，右へ歩いて橋のドラゴンにやられるまでの RAM の変化を見る"""
import os, pickle, sys
import numpy as np
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, "tools"))
from nesrun import Nes
GID = "dragonslair"; C = os.path.join(ROOT, ".cache", GID); os.makedirs(C, exist_ok=True)
def save(nes, n): pickle.dump(nes.save_state(), open(os.path.join(C, n + ".st"), "wb"))
def load(nes, n): nes.load_state(pickle.load(open(os.path.join(C, n + ".st"), "rb"))); nes.run(1)
def hexdump(r, a, n):
    for i in range(a, a + n, 16): print("%04X " % i + " ".join("%02X" % x for x in r[i:i + 16]))
def sheet(F, path, cols=6):
    n = len(F); sh = np.zeros(((n + cols - 1) // cols * 240, cols * 256, 3), np.uint8)
    for i, f in enumerate(F): sh[(i // cols) * 240:(i // cols + 1) * 240, (i % cols) * 256:(i % cols + 1) * 256] = f
    Image.fromarray(sh).save(os.path.join(C, path))
if __name__ == "__main__":
    nes = Nes(game=GID); nes.run(600); t = nes.ram.astype(int)
    for _ in range(3): nes.press("start", 5, 120)
    nes.run(240); save(nes, "start"); r0 = nes.ram.astype(int); F = [nes.frame.copy()]
    snaps = {}
    for f in range(1500):
        nes.hold("right"); nes.run(1)
        if f in (100, 400, 730, 1060, 1390): snaps[f] = nes.ram.astype(int)
        if f % 150 == 149: F.append(nes.frame.copy())
    nes.pad = 0; sheet(F, "walk.png"); save(nes, "after")
    ks = sorted(snaps)
    for a in range(0x800):
        v = [snaps[k][a] for k in ks]
        if all(v[i] - v[i + 1] == 1 for i in range(4)): print("やられるたびに 1 減る番地 %04X" % a, v)
        if all(v[i + 1] - v[i] == 1 for i in range(4)): print("やられるたびに 1 増える番地 %04X" % a, v)
