"""解析用：下の床で左右に動きながら B と A を押し，時間・MOXY・TROLLS SILENCED の番地を探す"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
n = nes_at("play"); fr=[]; hist=[]
for k in range(500):
    b=["left" if (k//30)%2 else "right"]
    if k%3==0: b.append("b")
    if k%40==5: b.append("a")
    n.hold(*b); n.run(6); hist.append(n.ram)
    if k%42==41: fr.append(n.frame.copy())
n.pad=0; save(n,"later"); sheet(fr,"bot.png",6)
h=np.array(hist).astype(int)
for a in range(0x800):
    col=h[:,a]; d=np.diff(col)
    if 3<=len(set(col))<=130 and ((d<=0).all() or (d>=0).all()): print("mono %03X"%a, list(map(int,col[::40])))
