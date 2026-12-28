"""ワールド番号の番地さがし（解析用）：値 0 の番地を 1 つずつ 1 に書き換えてから体力を 0 にしてやられ，復帰後の画面が変わる番地を出す．"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
import numpy as np
n = nes_at("play"); st = n.save_state(); ram = n.ram
def respawn(a=None, v=1):
    n.load_state(st)
    if a is not None: n.poke(a, v)
    n.poke(0x62, 0); n.poke(0x63, 0); n.run(420); return n.frame[40:200].astype(int)
base = respawn(); out = []
for a in list(range(0x100)) + list(range(0x300, 0x800)):
    if ram[a] != 0: continue
    f = respawn(a)
    d = np.abs(f - base).mean()
    if d > 25: out.append((a, round(d))); print("%03X %d" % (a, d), flush=True)
print("done")
