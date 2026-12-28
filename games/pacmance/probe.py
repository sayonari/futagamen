"""番地さがし用：タイトルから NORMAL を始め，得点・残り時間が分かっている時点の RAM を比べる"""
import os, pickle, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, "tools"))
from nesrun import Nes
C = os.path.join(ROOT, ".cache", "pacmance")
def save(nes, n): pickle.dump(nes.save_state(), open(os.path.join(C, n + ".st"), "wb"))
def load(nes, n): nes.load_state(pickle.load(open(os.path.join(C, n + ".st"), "rb"))); nes.run(1)
def hexdump(r, a, n):
    for i in range(a, a + n, 16): print("%04X " % i + " ".join("%02X" % x for x in r[i:i + 16]))
if __name__ == "__main__":
    nes = Nes(game="pacmance"); nes.run(700); save(nes, "title")
    nes.press("start", 5, 120); nes.press("start", 5, 120); nes.press("start", 5, 120); nes.press("a", 5, 120)
    snaps = []
    for k in range(6):
        nes.press("a", 5, 120 if k < 2 else 200); snaps.append(nes.ram.astype(int)); nes.screenshot(os.path.join(C, "p%d.png" % k), 1)
        if k == 1: save(nes, "play0")
    save(nes, "play1")
    names = ["0/5'00", "30?", "40 4'58", "40 4'54", "40 4'51", "?"]
    r = snaps[-1]; hexdump(r, 0, 0x100); hexdump(r, 0x300, 0x100); hexdump(r,0x600,0x200)
    secs = [58, 56, 52, 49, 46, 42]
    for a in range(0x800):
        v = [s[a] for s in snaps]
        if v == secs: print("秒（2進） %04X" % a)
        if v == [(x // 10) * 16 + x % 10 for x in secs]: print("秒（BCD） %04X" % a)
        if v == [x % 10 for x in secs]: print("秒の一の位 %04X" % a)
        if v == [x // 10 for x in secs]: print("秒の十の位 %04X" % a)
        if a < 0x7FF and [s[a] | s[a + 1] << 8 for s in snaps] == [240 + x for x in secs]: print("総秒数 %04X" % a)
        if all(s[a] == 4 for s in snaps): print("4 のまま %04X" % a, end="; ")
        if all(s[a] == 3 for s in snaps): print("3 のまま %04X" % a, end="; ")
    print()
