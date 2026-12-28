"""解析用：場面の番地さがし．競技中はずっと同じ値で，結果画面・メニューでは別の値になる番地"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
from run import race, t16
men=[nes_at(s).ram for s in ("menu","gsel")]; tit=nes_at("title").ram
evs=[nes_at("ev%d"%i).ram for i in range(6)]
n=nes_at("mino_wait"); pre=[n.ram]; rc=[]
race(n, lambda k: rc.append(n.ram) if k%10==0 else None)
res=[]
for i in range(30): n.run(10); res.append(n.ram)
res=res[12:]; n.screenshot(os.path.join(C,"res.png"))
n.press("down",4,10); n.press("a",5,5); aft=[]
for i in range(40): n.run(10); aft.append(n.ram)
n.screenshot(os.path.join(C,"after_no.png"))
rc=np.array(rc); res=np.array(res); 
for a in range(0x800):
    if len(set(rc[:,a]))==1 and len(set(res[:,a]))==1 and rc[0,a]!=res[0,a] and len(set(e[a] for e in evs))<=2:
        print("%03X race=%02X result=%02X menu=%02X,%02X title=%02X after_no=%02X evs=%s pre=%02X"%(a,rc[0,a],res[0,a],men[0][a],men[1][a],tit[a],aft[-1][a],[int(e[a]) for e in evs],pre[0][a]))
