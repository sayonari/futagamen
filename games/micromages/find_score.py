"""得点の番地さがし（解析用）：やられる直前の状態で，値 0 の番地を 1 つずつ 5 に書き換え，直後の中間画面の得点の行が変わるものを出す．"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
n = nes_at("dying"); st = n.save_state()
def inter():
    for k in range(60):
        n.run(5)
        if (n.frame.sum(axis=-1) < 30).mean() > 0.9: break
    n.run(40); return n.frame[100:112, 90:170].copy()
base = inter(); out = []
n.load_state(st); ram = n.ram
for a in list(range(0x100, 0x300)) + list(range(0x400, 0x800)):
    if ram[a] != 0: continue
    n.load_state(st); n.poke(a, 5); f = inter()
    if (f != base).any(): out.append("%03X" % a); print("%03X" % a, flush=True)
print("done", out)
