"""面の番地さがし（解析用）：番地を 1 つずつ +1 してから URAN を 1 にして時間切れにし，組み立て直しのあと再開した画面が変わる番地を出す"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
n = nes_at("play"); st=n.save_state(); ram=n.ram
def after(a=None):
    n.load_state(st)
    if a is not None: n.poke(a,int(ram[a])+1)
    for x,v in ((0x96,1),(0x97,0),(0x98,0),(0x99,0)): n.poke(x,v)
    n.run(170)
    for i in range(150):
        n.press("a",3,3)
        if n.frame[208:216].mean()>60 and i>8: break     # HUD が戻った＝再開
    n.run(60); return n.frame[16:200].astype(int), i
base,i0=after(); print("resume i",i0,flush=True)
if "-1" in sys.argv: n.screenshot(os.path.join(C,"resume.png")); sys.exit()
for a in range(0x100):
    if ram[a]>3 or a in (0x96,0x97,0x98,0x99,0x83,0x84): continue
    f,i=after(a); d=(np.abs(f-base).sum(-1)>0).mean()
    if d>0.08: print("%03X(%d) %.2f i=%d"%(a,ram[a],d,i),flush=True)
print("done")
