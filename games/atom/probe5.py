"""解析用：右へ進みながらジャンプとパンチをくり返し，URAN が大きく動く所（やられた所）を探す"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
n = nes_at("play"); fr=[]
def uran(r):
    r=r.astype(int); return r[0x99]*1000+r[0x98]*100+r[0x97]*10+r[0x96]
last=uran(n.ram); prev=n.ram
for t in range(700):
    b=["right"]
    if t%9<5: b.append("a")
    if t%4==0: b.append("b")
    n.hold(*b); n.run(6)
    r=n.ram; u=uran(r)
    if abs(u-last)>3:
        print("t",t,"uran",last,">",u, [d for d in diff(prev,r,0,0x110) if int(d[:3],16) not in (0x31,0x3B,0x3C,0x3D,0x41,0x5B,0x7F)][:40]); fr.append(n.frame.copy())
        if len(fr)==1: save(n,"hit")
    last=u; prev=r
    if t%100==99: fr.append(n.frame.copy())
n.pad=0; save(n,"far"); sheet(fr[:18],"bot.png",6)
