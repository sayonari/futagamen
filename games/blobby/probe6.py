import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
fr=[]
for N in (375,395,415,435):
    n = nes_at("play")
    n.hold("right"); n.run(N); n.pad=0; n.run(200); n.press("left",3,10); n.run(60)
    n.poke(0x99,12); n.run(10); n.press("a",3,30); n.run(220); fr.append(n.frame.copy()); r0=n.ram; ok=False
    for i in range(30):
        n.press("left",3,25)
        if len(diff(r0,n.ram))>300: ok=True; break
    n.run(150); fr.append(n.frame.copy()); print(N, i, len(diff(r0,n.ram)), diff(r0,n.ram,0,0x100)[:70])
    if ok: save(n,"down"); break
sheet(fr,"hole.png",4)
