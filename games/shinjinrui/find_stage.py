"""面の番地さがし（解析用）：番地を 1 つずつ +1 してから自動操作でやられ，直後の「STAGE x - y」の画面が変わる番地を出す"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
n = nes_at("play"); st=n.save_state(); ram=n.ram
def after(a=None, v=None):
    n.load_state(st)
    if a is not None: n.poke(a,(int(ram[a])+1)&255 if v is None else v)
    for k in range(200):
        b=["b"] if k%2==0 else []
        if k%4==1: b.append("a")
        b.append("left" if (k//25)%2 else "right")
        if k%7==0: b.append("up")
        n.hold(*b); n.run(4)
        if n.ram[0x7D]!=ram[0x7D]: break
    n.pad=0
    for i in range(40):
        n.run(10)
        if n.frame.mean()<12 and n.frame[56:76].max()>100: break       # 黒い画面に STAGE の字
    return n.frame[56:140].astype(int)
if __name__=="__main__":
    base=after(); n.screenshot(os.path.join(C,"stage_base.png"))
    for a in range(0x100):
        if ram[a]>8 or a==0x7D: continue
        d=(np.abs(after(a)-base).sum(-1)>0).sum()
        if d>0: print("%03X(%d) %d"%(a,ram[a],d),flush=True)
    print("done")
