"""解析用：番地を 1 つずつ +1 して右へ歩き，背景が大きく変わる番地を探す（縦の画面番号さがし）"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
n = nes_at("play"); st=n.save_state(); ram=n.ram
def after(a=None):
    n.load_state(st)
    if a is not None: n.poke(a,(int(ram[a])+1)&255)
    n.hold("right"); n.run(150); n.pad=0; return n.frame[48:192].astype(int)
base=after(); out=[]
for a in list(range(0x100))+list(range(0x400,0x500)):
    d=(np.abs(after(a)-base).sum(-1)>0).mean()
    if d>0.05: out.append((a,d)); print("%03X(%02X) %.2f"%(a,ram[a],d),flush=True)
