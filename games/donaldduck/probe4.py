"""解析用：競技選択のカーソルと，各競技の開始直後の画面・RAM"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
fr=[]; rams=[]
moves=[[],["right"],["down"],["down","right"],["down","down"],["down","down","right"]]
for i,mv in enumerate(moves):
    n = nes_at("gsel"); r0=n.ram
    for m in mv: n.press(m,4,12)
    r1=n.ram
    if i in (1,2): print(i, "cursor diff", diff(r0,r1,0,0x800)[:20])
    n.press("start",5,60); n.run(560); fr.append(n.frame.copy()); n.run(200); fr.append(n.frame.copy()); rams.append(n.ram); save(n,"ev%d"%i)
sheet(fr,"events.png",4)
h=np.array(rams).astype(int)
for a in range(0x800):
    col=list(h[:,a])
    if len(set(col))==6: print("%03X"%a, col)
