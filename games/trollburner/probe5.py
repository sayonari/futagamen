"""解析用：最初の部屋から右の部屋へ歩き，部屋の変わり目で変わる番地を見る"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
n = nes_at("play"); hist=[]; fr=[]
for k in range(150):
    n.hold("right"); n.run(4); hist.append(n.ram)
    if k%25==24: fr.append(n.frame.copy())
n.pad=0
for k in range(12):
    n.press("a",4,30); hist.append(n.ram); 
    if k%3==2: fr.append(n.frame.copy())
for k in range(60):
    n.hold("right"); n.run(4); hist.append(n.ram)
    if k%20==19: fr.append(n.frame.copy())
sheet(fr,"rooms.png",7)
h=np.array(hist).astype(int)
for a in [0x10A,0x116,0x49B,0x4A3,0x4B1,0x4B3,0x4BB,0x4C3,0x4C9,0x591,0x173,0x9E,0x492,0xA6,0x634]:
    col=h[:,a]; out=[(0,int(col[0]))]
    for i in range(1,len(col)):
        if col[i]!=col[i-1]: out.append((i,int(col[i])))
    print("%03X"%a, out[:14])
