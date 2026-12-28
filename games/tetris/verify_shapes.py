"""向き番号 0〜18 の形（4マスの位置）を実測する：向きと位置を書き込み，下を押して置かせ，盤面に増えたマスを中心からのずれで出す．
出力を theme/app.js の SHAPE と見比べる．  python3 games/tetris/verify_shapes.py"""
import json, re, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from probe import boot, ROOT
import numpy as np

js = open(os.path.join(ROOT, "games/tetris/theme/app.js")).read()
shape = json.loads("[" + re.search(r"var SHAPE = \[(.*?)\];", js, re.S).group(1) + "]")
nes = boot(); st = nes.save_state(); ok = True
for pid in range(19):
    nes.load_state(st)
    nes.poke(0x61, 3); nes.poke(0x60, 5); nes.poke(0x62, pid); nes.run(2)
    assert nes.ram[0x42] == pid
    nes.hold("down"); y = 0
    for _ in range(200):
        r = nes.ram
        if r[0x48] != 1: break
        x, y = int(r[0x40]), int(r[0x41]); nes.run(1)
    nes.pad = 0; nes.run(3)
    f = nes.ram[0x400:0x4C8].reshape(20, 10)
    got = sorted([int(rr) - y, int(cc) - x] for rr, cc in zip(*np.nonzero(f != 0xEF)))
    same = got == sorted(shape[pid]); ok &= same
    print(pid, "x,y=%d,%d" % (x, y), got, "OK" if same else "NG  app.js=%s" % sorted(shape[pid]))
print("全部一致" if ok else "不一致あり")
