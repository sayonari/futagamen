"""バルーンファイト：バルーントリップを始め，A を連打して飛び続けさせて，距離・ランクらしい番地を探す（実測用）．
  python3 games/balloonfight/probe.py  →  .cache/balloonfight/trip.st，trip.png と表"""
import os, pickle, sys
import numpy as np
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, "tools"))
from nesrun import Nes
C = os.path.join(ROOT, ".cache", "balloonfight")
nes = Nes(game="balloonfight")
nes.run(200); nes.press("select", 4, 10); nes.press("select", 4, 10); nes.press("start", 4, 200)
pickle.dump(nes.save_state(), open(os.path.join(C, "trip.st"), "wb"))
S = []; F = []
for i in range(40):
    for k in range(5): nes.press("a", 3, 6 if nes.ram[0x9B] > 0x60 else 14)
    S.append(nes.ram.astype(int))
    if i % 8 == 7: F.append(nes.frame.copy())
    print(i, "mode16=%d score=%s 3C=%d 41=%d 88=%02X y=%02X" % (nes.ram[0x16], list(nes.ram[3:8]), nes.ram[0x3C], nes.ram[0x41], nes.ram[0x88], nes.ram[0x9B]), "C1..=", list(nes.ram[0xC0:0xD0]))
S = np.array(S)
# ずっと増え続ける（減らない）番地
for a in range(0x800):
    d = np.diff(S[:12, a])
    if (d >= 0).all() and (d > 0).sum() >= 4 and a not in range(0x200, 0x300): print("inc %03X" % a, S[:12, a].tolist())
sh = np.zeros((240, len(F) * 256, 3), np.uint8)
for i, f in enumerate(F): sh[:, i * 256:(i + 1) * 256] = f
Image.fromarray(sh).save(os.path.join(C, "trip.png"))
