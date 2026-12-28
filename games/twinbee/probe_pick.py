"""調査用：ベルの種類の番地（$0506＋置き場所）を 5 通りに書き換えて取り，どの装備の番地が変わるか・ベルが何色に見えるかを記録する．
  .cache/venv/bin/python games/twinbee/probe_pick.py"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
nes = boot(); slot = None
for f in range(3000):
    pad = (("b",) if f % 6 < 3 else ()) + (("left",) if f % 160 < 50 else ("right",) if 80 <= f % 160 < 130 else ())
    nes.hold(*pad); nes.run(1); r = nes.ram
    for s in range(0, 0x60, 16):
        if r[0x400 + s] & 0x80 and r[0x40A + s] == 0x10 and r[0x506 + s] == 0x19 and r[0x405 + s] < 120: slot = s
    if slot is not None: break
print("ベルの置き場所 %02X  f=%d  x=%d y=%d  自機 x=%d" % (slot, f, r[0x403 + slot], r[0x405 + slot], r[0xC3]))
S = nes.save_state(); save(nes, "bell"); frames = []
for K in (0x19, 0x1A, 0x1B, 0x1C, 0x1D):
    nes.load_state(S); nes.run(1); r0 = nes.ram; got = None; shot = None
    for f in range(900):
        r = nes.ram
        if not (r[0x400 + slot] & 0x80) or r[0x40A + slot] != 0x10: got = f; break
        nes.poke(0x506 + slot, K)
        bx, px = int(r[0x403 + slot]), int(r[0xC3]); pad = ("left",) if px > bx + 2 else ("right",) if px < bx - 2 else ()
        if r[0x405 + slot] > 150: pad += ("up",)
        nes.hold(*pad); nes.run(1)
        if f == 40: shot = nes.frame.copy()
    nes.pad = 0; nes.run(30); r1 = nes.ram; frames += [shot, nes.frame.copy()]
    print("種類 %02X: %s コマ目に消えた．変わった番地（$57-$A0, $7C0-$7CF）: %s | %s" % (K, got, fmt(diff(r0, r1, 0x57, 0x60)) + " " + fmt(diff(r0, r1, 0x80, 0xA0)), fmt(diff(r0, r1, 0x7C0, 0x7D0))))
montage(frames, "bell_pick.png", 2)
