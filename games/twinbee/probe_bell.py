"""調査用：ベルを撃った回数の番地（$07C6）と，ベルの種類（$0506＋置き場所）の関係を，自動操作で遊ばせて記録する．
  .cache/venv/bin/python games/twinbee/probe_bell.py"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
prg = gamelib.prg(gamelib.rom_bytes(gamelib.game(GID))); TBL = list(prg[0x6903:0x6923])
nes = boot(); prev = nes.ram; seen = {}; crops = []; n_ok = n_ng = 0; log = []
for f in range(14000):
    pad = (("b",) if f % 6 < 3 else ()) + (("left",) if f % 160 < 50 else ("right",) if 80 <= f % 160 < 130 else ()) + (("up",) if f % 400 < 30 else ("down",) if 200 <= f % 400 < 230 else ())
    nes.hold(*pad); nes.poke(0x80, 3); nes.run(1); r = nes.ram
    if r[0x7C6] != prev[0x7C6]:
        cols = [(s, int(r[0x506 + s]), int(r[0x40A + s])) for s in range(0, 0x60, 16) if r[0x400 + s] & 0x80]
        log.append((f, int(prev[0x7C6]), int(r[0x7C6]), cols, int(r[0x85]), int(r[0x90]), int(r[0x9E]), int(r[0x82])))
    for s in range(0, 0x60, 16):
        if r[0x400 + s] & 0x80 and r[0x40A + s] and r[0x506 + s] not in seen and 0x19 <= r[0x506 + s] <= 0x1D:
            seen[int(r[0x506 + s])] = f; x, y = int(r[0x403 + s]), int(r[0x405 + s])
            crops.append(nes.frame.copy())
            print("f%d 種類 %02X が出た：置き場所 %02X x=%d y=%d  $7C6=%d 表[%d]=%02X" % (f, r[0x506 + s], s, x, y, r[0x7C6], r[0x7C6], TBL[r[0x7C6] & 31]))
    prev = r
for l in log[:80]: print(l)
print("表", " ".join("%02X" % x for x in TBL))
montage(crops, "bell_kinds.png", 5)
print("装備 speed=%d(%02X) twin=%d barrier=%d bunshin(9E)=%d 84=%d" % (r[0x82], r[0x81], r[0x85], r[0x90], r[0x9E], r[0x84]))
