"""画面なしで動かす道具（tools/nesrun.py を使う）"""
import os, sys, json
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True; ROOT = os.path.join(R, "..", ".."); sys.path.insert(0, os.path.join(ROOT, "tools"))
import numpy as np
from PIL import Image
from nesrun import Nes
CACHE = os.path.join(ROOT, ".cache", "naraku"); os.makedirs(CACHE, exist_ok=True)
SYM = {l.split()[2][1:]: int(l.split()[1], 16) for l in open(os.environ.get("NK_SYM") or R + "/build/labels.txt") if l.startswith("al ")}
def boot(): return Nes(rom=os.environ.get("NK_ROM", R + "/dist/naraku.nes"))
def rd(n, k, i=0): return int(n.ram[SYM[k] + i])
def sheet(fr, out, cols=4, k=1):
    fr = list(fr)
    while len(fr) % cols: fr.append(np.zeros_like(fr[0]))
    im = Image.fromarray(np.vstack([np.hstack(fr[i:i + cols]) for i in range(0, len(fr), cols)])); im.resize((int(im.width * k), int(im.height * k)), Image.NEAREST if k == int(k) else Image.BOX).save(out)
def to_act(n, act, warp=None):
    """題名の画面で演目を選んで始める（ボタン操作だけ）"""
    while rd(n, "io_mode") != 0 or rd(n, "curt") or not rd(n, "io_cap"): n.run(1)
    n.run(20)
    for _ in range(act): n.press("right", 4, 8)
    n.press("start", 4, 120)
    while rd(n, "io_mode") == 1: n.press("a", 3, 20)
if __name__ == "__main__":
    n = boot(); sh = []
    for op in sys.argv[2].split():
        a, _, f = op.partition(":")
        if a == "shot": sh.append(n.frame.copy())
        elif a == "seq": c, st, *kk = f.split(","); n.hold(*kk); [(n.run(int(st)), sh.append(n.frame.copy())) for _ in range(int(c))]; n.pad = 0
        elif a == "act": to_act(n, int(f))
        elif a == "poke": x, v = f.split("="); q, _, i = x.partition("+"); n.poke(SYM[q] + int(i or 0), int(v))
        else: n.hold(*([] if a == "w" else a.split("+"))); n.run(int(f)); n.pad = 0
    sheet(sh or [n.frame], sys.argv[1], *(float(x) if "." in x else int(x) for x in sys.argv[3:])); r = n.ram; print("mode", r[0x604], "lag", r[0x62E], "hp", r[0x608], "heat", r[0x60A], "x", r[0x613], "st", r[0x615])
