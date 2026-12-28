"""種類 0〜6 × 向き 0〜3 の形（4マスの位置）を実測する：種類・向き・形の表の位置を書き込み，下を押して置かせ，盤面に増えたマスを
「中心のマス（横＝(X−$48)/8−1，縦＝(Y−7)/8−1）」からのずれで出し，theme/app.js の SHAPE と見比べる．
  python3 games/tetris2bombliss/verify_shapes.py"""
import json, re, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from probe import boot, ROOT
import numpy as np

js = open(os.path.join(ROOT, "games/tetris2bombliss/theme/app.js")).read()
shape = json.loads("[" + re.search(r"var SHAPE = \[(.*?)\];", js, re.S).group(1) + "]")
nes = boot("ta2"); st = nes.save_state(); ok = True
for t in range(7):
    for rot in range(4):
        nes.load_state(st)
        p = 0xE3AF + 20 * t
        for a, v in ((0xBD, 0x1F), (0xBB, 0x70), (0xBF, p & 255), (0xC1, p >> 8), (0xB7, t), (0xB9, rot), (0xB1, 0xA0)): nes.poke(a, v)
        nes.run(3); nes.hold("down"); bx = by = 0
        for _ in range(400):            # 盤面に書かれた瞬間（着地から 20 コマの猶予のあと）の位置を使う
            r = nes.ram
            if (r[0x320:0x3FC] != 0x10).any(): break
            bx, by = int(r[0xBB]), int(r[0xBD]); nes.run(1)
        nes.pad = 0
        f = nes.ram[0x320:0x3FC].reshape(22, 10); cx = ((bx - 0x48) >> 3) - 1; cy = ((by - 7) >> 3) - 1
        got = sorted([int(rr) - cy, int(cc) - cx] for rr, cc in zip(*np.nonzero(f != 0x10)))
        same = got == sorted(shape[t][rot]); ok &= same
        if not same: print(t, rot, "x,y=%d,%d" % (cx, cy), got, "NG  app.js=%s" % sorted(shape[t][rot]))
print("28 通り 全部一致" if ok else "不一致あり")
