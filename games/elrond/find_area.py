"""面（エリア）番号の番地さがし（解析用）：値 0 の番地を 1 つずつ 1 に書き換えてから体力を 0 にし，コンティニュー後の画面が変わる番地を出す．"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
import numpy as np
n = nes_at("play"); st = n.save_state(); ram = n.ram
def respawn(a=None, v=1):
    n.load_state(st)
    if a is not None: n.poke(a, v)
    n.poke(0x78, 0); n.run(330); n.press("start", 5, 300); return n.frame[:180].astype(int)
base = respawn()
for a in list(range(0x600, 0x700)) + list(range(0x100)):
    if ram[a] != 0: continue
    d = np.abs(respawn(a) - base).mean()
    if d > 20: print("%03X %d" % (a, d), flush=True)
print("done")
