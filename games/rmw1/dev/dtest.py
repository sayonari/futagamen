import sys,os,pickle; sys.path.insert(0,"tools"); sys.path.insert(0,"games/rmw1"); sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from nesrun import Nes; import rmw; from build import CONF
CF={1:(0xDFA1,0xDFA0,0xC300),2:(0xCFDD,0xCFDF,0xCFDF),3:(0xDE9A,0xDE99,0xD980),4:(0xDEAC,0xDEAB,0xD1ED),5:(0xDE9C,0xDE9B,0xD1ED)}
v=int(sys.argv[1]); ow,wid,cur=CF[v]; HP={2:0xCFD0,1:0xDFA3,3:0xDE9C,4:0xDEAE,5:0xDE9E}[v]; B={1:0xC101,2:0xCE04}.get(v,0xDD01); n=Nes(game="rmw%d"%v); rom=bytes(n.romdata)
for t in sys.argv[2].split(","):
    s,w=[int(x) for x in t.split(":")]; n.load_state(pickle.load(open(".cache/rmw%d/boss%d.st"%(v,s),"rb"))); n.run(60)
    for a in (ow,ow+1): n.poke(a,255)
    n.run(2); n.press("start",4,0); n.run(45); n.poke(cur,w); n.run(3); n.press("start",4,0); n.run(60)
    p=int(n.peek(B)[0]); D={}
    for k in range(1500):
        n.poke(HP,0x98); n.poke(HP+w,0x98); n.pad=0; ph=k%300; btn=[]
        if k%24<4: btn.append("b")
        if k%80<18: btn.append("a")
        if ph>220: btn.append("right" if (k//300)%2==0 else "left")
        if btn: n.hold(*btn)
        n.run(1); q=int(n.peek(B)[0])
        if q<p: d=p-q; D[d]=D.get(d,0)+1
        p=q
        if q==0 and D: break
    dm=rmw.damage(v,rom,CONF[v]["boss"][s][1]); print(v,CONF[v]["boss"][s][0],CONF[v]["w"][w][1],"wid",n.peek(wid)[0],"表 ×%d"%dm[w],"減り方",D,flush=True)
