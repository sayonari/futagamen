"""解析用：場面の番地さがし（プレイ中は一定で，タイトル・ゲームオーバーでは別の値）"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
n=nes_at(); tit=[]
for k in range(4): n.run(100); tit.append(n.ram)
n=nes_at("play"); pl=[]; go=[]
for k in range(175): n.run(10); pl.append(n.ram)
pl=pl[:160]
for k in range(30): n.run(10); go.append(n.ram)
go=go[8:]; n.screenshot(os.path.join(C,"go.png"),1)
n.press("start",5,60); n.run(120); n.screenshot(os.path.join(C,"go2.png"),1); aft=n.ram
tit=np.array(tit); pl=np.array(pl); go=np.array(go)
for a in range(0x800):
    if len(set(pl[:,a]))==1 and len(set(go[:,a]))==1 and len(set(tit[1:,a]))==1 and pl[0,a]!=go[0,a] and pl[0,a]!=tit[1,a]:
        print("%03X play=%02X over=%02X title=%02X after=%02X"%(a,pl[0,a],go[0,a],tit[1,a],aft[a]))
