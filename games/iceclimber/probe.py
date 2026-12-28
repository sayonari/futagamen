"""アイスクライマー：適当にジャンプし続けて登らせ，番地の動きを見る（実測用）．
  python3 games/iceclimber/probe.py [開始の状態名=play] [回数=150]  →  .cache/iceclimber/climb.png と表，climb.st"""
import os, pickle, sys
import numpy as np
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, "tools"))
from nesrun import Nes
C = os.path.join(ROOT, ".cache", "iceclimber")
nes = Nes(game="iceclimber")
nes.load_state(pickle.load(open(os.path.join(C, (sys.argv[1] if len(sys.argv) > 1 else "play") + ".st"), "rb"))); nes.run(2)
F = []; last = None; N = int(sys.argv[2]) if len(sys.argv) > 2 else 150
for i in range(N):
    d = "right" if (i // 7) % 2 == 0 else "left"
    nes.hold(d); nes.run(6); nes.hold(d, "a"); nes.run(14); nes.pad = 0; nes.run(22)
    r = nes.ram
    cur = (r[0x20], r[0x55], r[0x59], r[0x8A], r[0x8D], r[0x90], r[0x56]) + tuple(r[0x361:0x365])
    if cur != last: print(i, "lives=%d mode=%d mt=%d 8A=%d 8D=%d 90=%d done=%d  ice=%d veg=%d bird=%d brick=%d" % cur, "y=%02X" % r[0x66]); last = cur
    if i % (N // 10) == N // 10 - 1: F.append(nes.frame.copy())
pickle.dump(nes.save_state(), open(os.path.join(C, "climb.st"), "wb"))
sh = np.zeros((240, len(F) * 256, 3), np.uint8)
for i, f in enumerate(F): sh[:, i * 256:(i + 1) * 256] = f
Image.fromarray(sh[::, ::]).save(os.path.join(C, "climb.png"))
