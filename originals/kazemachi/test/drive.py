"""画面なしで動かす道具．python3 test/drive.py 出力.png "w:60 start:5 right+b:30 shot" """
import os, sys
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True; sys.path.insert(0, os.path.join(R, "..", "..", "tools"))
import numpy as np
from PIL import Image
from nesrun import Nes
SYM = {l.split()[2][1:]: int(l.split()[1], 16) for l in open(R + "/build/labels.txt") if l.startswith("al ")}


def go(out, ops, cols=4, k=1):
    n = Nes(rom=R + "/dist/kazemachi.nes"); sh = []
    for op in ops.split():
        if op == "shot": sh.append(n.frame.copy()); continue
        b, f = op.split(":")
        if b == "poke": a, v = f.split("="); n.poke(SYM[a] if a in SYM else int(a, 16), int(v)); continue
        if b == "seq": 
            c, st, *kk = f.split(","); n.hold(*kk)
            for _ in range(int(c)): n.run(int(st)); sh.append(n.frame.copy())
            n.pad = 0; continue
        n.hold(*([] if b == "w" else b.split("+"))); n.run(int(f)); n.pad = 0
    if not sh: sh = [n.frame]
    while len(sh) % cols: sh.append(np.zeros_like(sh[0]))
    im = Image.fromarray(np.vstack([np.hstack(sh[i:i + cols]) for i in range(0, len(sh), cols)])); im.resize((im.width * k, im.height * k), Image.NEAREST).save(out); return n


if __name__ == "__main__":
    n = go(sys.argv[1], sys.argv[2], *(int(x) for x in sys.argv[3:])); r = n.ram
    print("mode", r[0x604], "stage", r[0x605], "en", r[0x606], "town", r[0x608], "hp", r[0x609], "best", r[0x60B], "left", r[0x60E], "lag", r[0x61C], "auto", r[0x618])
