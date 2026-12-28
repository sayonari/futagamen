"""面（SCENE）の番地さがし（解析用）：番地を 1 つずつ書き換えてから時間切れでやられ，直後の「SCENE xx」の画面が変わる番地を出す．"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
import numpy as np
n = nes_at("play"); n.run(10); st = n.save_state(); ram = n.ram
def after(a=None, v=3):
    n.load_state(st)
    if a is not None: n.poke(a, v)
    n.poke(0x2A, 1); n.run(190); return n.frame[40:100].astype(int)
base = after()
for a in list(range(0x100)) + list(range(0x300, 0x500)):
    if ram[a] > 2 or a in (0x2A, 0x2C): continue
    d = np.abs(after(a) - base).mean()
    if d > 0.2: print("%03X(%d) %.1f" % (a, ram[a], d), flush=True)
print("done")
