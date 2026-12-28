"""ドンキーコング3：コングの高さ（$C2）の上限・下限と，ラウンドが進むときの値を実測する．
  python3 games/donkeykong3/probe.py spray|idle   （.cache/donkeykong3/play.st から）"""
import os, pickle, sys
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, "tools"))
from nesrun import Nes
C = os.path.join(ROOT, ".cache", "donkeykong3")
nes = Nes(game="donkeykong3")
nes.load_state(pickle.load(open(os.path.join(C, "play.st"), "rb"))); nes.run(2)
mode = sys.argv[1]; last = None
for i in range(260):
    if mode == "spray": nes.press("a", 4, 6)
    else: nes.run(10)
    r = nes.ram
    cur = (r[0xC2], r[0x92], r[0x75], r[0x3C], r[0x44], r[0x32], r[0x33], r[0x61], r[0xB0], r[0xB7], r[0x70], r[0x3A], r[0x6A], r[0x82], r[0x4E])
    if cur != last: print(i, "C2=%02X lives=%d fl=%d 3C=%d 44=%d 32=%d 33=%d 61=%d B0=%d B7=%d 70=%d 3A=%d 6A=%02X 82=%02X time=%02X" % cur); last = cur
    if i % 65 == 64: nes.screenshot(os.path.join(C, "%s_%d.png" % (mode, i)), 1)
pickle.dump(nes.save_state(), open(os.path.join(C, mode + ".st"), "wb"))
