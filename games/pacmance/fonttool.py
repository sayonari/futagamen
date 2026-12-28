"""番地さがし用：ゲーム画面の 8×8 のマスが CHR のどのタイルかを形で探す（フォントの場所を知るため）．
  python3 fonttool.py <id> <場面.st> <行（8ドット単位）> [ずれy]"""
import os, pickle, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import gamelib
from nesrun import Nes


def canon(a):
    m = {}; out = []
    for x in a.flatten():
        if x not in m: m[x] = len(m)
        out.append(m[x])
    return tuple(out)


if __name__ == "__main__":
    gid, st, row = sys.argv[1], sys.argv[2], int(sys.argv[3]); dy = int(sys.argv[4]) if len(sys.argv) > 4 else 0
    g = gamelib.game(gid); rom = open(g["rom_path"], "rb").read(); tiles = gamelib.chr_tiles(rom)
    tc = {}
    for i, t in enumerate(tiles):
        c = canon(t)
        if len(set(c)) >= 2: tc.setdefault(c, []).append(i)
    nes = Nes(game=gid); nes.run(3); nes.load_state(pickle.load(open(os.path.join(ROOT, ".cache", gid, st + ".st"), "rb"))); nes.run(2)
    fr = nes.frame.astype(int); key = fr[:, :, 0] * 65536 + fr[:, :, 1] * 256 + fr[:, :, 2]
    for col in range(32):
        c = canon(key[row * 8 + dy:row * 8 + dy + 8, col * 8:col * 8 + 8])
        print(col, ["%04X" % x for x in tc.get(c, [])[:6]])
