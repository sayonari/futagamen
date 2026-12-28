"""解析用：最初の部屋で左へ歩いてトロルに当たり，MOXY のゲージ（赤むらさきの幅を画面から測る）と合う番地を探す"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
n = nes_at("play"); hist=[]; g=[]
def gauge(f):
    r=f[12:20,44:100].astype(int); return int(((r[:,:,0]>60)&(r[:,:,1]<40)).any(axis=0).sum())
for k in range(260):
    n.hold("left"); n.run(2); f=n.frame
    if f[16:24,8:40].max()<100: continue
    hist.append(n.ram); g.append(gauge(f))
h=np.array(hist).astype(int); g=np.array(g); print(len(g), list(map(int,g[::6])))
for a in range(0x800):
    col=h[:,a]
    if len(set(col))>=3 and abs(np.corrcoef(col,g)[0,1])>0.97: print("corr %03X %.3f"%(a,np.corrcoef(col,g)[0,1]), list(map(int,col[::6])))
print("after: 69B..699", list(n.ram[0x699:0x69C]), "634", n.ram[0x634])
