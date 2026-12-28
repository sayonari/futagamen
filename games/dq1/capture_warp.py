"""capture_tiles.py の出発点 warp.st（城から出た直後）を電源投入から作る．
capture_tiles.py の make_warp() は最後の「下」が1回だけで，城の出口を踏めずに落ちる（2回目で外へ出る）"""
import os, pickle, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from capture_tiles import C, Nes, goto, keys
os.makedirs(C, exist_ok=True); nes = Nes(game="dq1")
nes.run(300); nes.press("start", 5, 60); nes.press("start", 5, 60)
for _ in range(4): nes.press("a", 5, 30)
for _ in range(24): nes.press("a", 5, 120)
nes.poke(0xBF, 1)
goto(nes, [(4, 4), (4, 6)]); keys(nes, "a w30 down down down a w60")
goto(nes, [(4, 8), (8, 8)]); keys(nes, "a w30 down down a w150")
assert nes.ram[0x45] == 4, "城の1階に出られなかった"
nes.poke(0x3A, 11); nes.poke(0x3B, 29)
for _ in range(4):
    nes.hold("down"); nes.run(14); nes.pad = 0
    for _ in range(120):
        if nes.ram[0x45] == 1: break
        nes.run(1)
    if nes.ram[0x45] == 1: break
assert nes.ram[0x45] == 1, "城の外へ出られなかった"
pickle.dump(nes.save_state(), open(os.path.join(C, "warp.st"), "wb"))
