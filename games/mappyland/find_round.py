"""面（R-x・y）の番地さがし（解析用）：値 0 の番地を 1 つずつ 1 に書き換えてから，でたらめに歩いてやられ，再開時の HUD と画面が変わる番地を出す．"""
import sys, os, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
import numpy as np
n = nes_at("play"); st = n.save_state(); ram = n.ram
def after(a=None, v=1):
    n.load_state(st); random.seed(3)
    if a is not None: n.poke(a, v)
    for i in range(26): n.hold(random.choice(["left", "right"])); n.run(20)
    n.pad = 0; return n.frame.astype(int), int(n.ram[0x50])
base, l0 = after()
for a in list(range(0x100)) + list(range(0x580, 0x640)):
    if ram[a] != 0: continue
    f, l = after(a)
    d1 = np.abs(f[8:34, 150:256] - base[8:34, 150:256]).mean(); d2 = np.abs(f[40:] - base[40:]).mean()
    if d1 > 1 or d2 > 25: print("%03X hud%.1f screen%.0f lives%d" % (a, d1, d2, l), flush=True)
print("done", l0)
