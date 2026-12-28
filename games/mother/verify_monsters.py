"""monsters.py が組み立てた敵の絵が，実際の戦闘画面の中に画素単位でそのまま出ているかを確かめる．  python3 games/mother/verify_monsters.py"""
import os, pickle, sys
sys.path.insert(0, "tools"); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import gamelib, monsters
from nesrun import Nes
rom = gamelib.rom_bytes(gamelib.game("mother")); prg = gamelib.prg(rom); chr_ = rom[16 + len(prg):]; pals = monsters.palettes(prg); nes = Nes(game="mother"); bad = 0
for st, wait in (("g8", 3), ("group", 3), ("party3", 3), ("group0", 700)):
    nes.load_state(pickle.load(open(".cache/mother/%s.st" % st, "rb"))); best = None
    for _ in range(wait // 3):
        nes.run(3); r = nes.ram
        if r[0xF0] == 0x78 and r[0x680]:
            i = (int(r[0x698]) | int(r[0x699]) << 8) - 0x8000 >> 5; p = monsters.picture(prg, chr_, i, pals); m = p[..., 3] > 0; f = nes.frame; h, w = m.shape
            for y in range(4, 200 - h):
                for x in range(8, 250 - w):
                    if (f[y, x:x + w][m[0]] != p[0, :, :3][m[0]]).any(): continue
                    d = int((f[y:y + h, x:x + w][m] != p[..., :3][m]).any(-1).sum())
                    if best is None or d < best[0]: best = (d, i, x, y, int(m.sum()))
            if best and best[0] == 0: break
    ok = best is not None and best[0] == 0; bad += not ok; print(st, "一致" if ok else "ちがう", best)
sys.exit(bad)
