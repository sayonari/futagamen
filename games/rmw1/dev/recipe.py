"""状態から「どの絵が ROM のどこにあるか」だけを書き出す → games/rmwN/recipe.json"""
import sys,os,pickle,json; sys.path.insert(0,"tools"); sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from nesrun import Nes; import numpy as np; from spr import clusters,pic; from gfx import runs
import gfx
v=int(sys.argv[1]); n=gfx.n; rom=bytes(n.romdata); C=".cache/rmw%d/"%v; HP={2:0xCFD0,1:0xDFA3,3:0xDE9C,4:0xDEAE,5:0xDE9E}[v]
CF={1:("st5",0xDFA1,0xDFA0,0xC300,11),2:("st1",0xCFDD,0xCFDF,0xCFDF,13),3:("st4",0xDE9A,0xDE99,0xD980,12),4:("st8",0xDEAC,0xDEAB,0xD1ED,13),5:("st7",0xDE9C,0xDE9B,0xD1ED,13)}
STG={1:range(1,9),2:range(0,9),3:range(1,12),4:list(range(1,13))+[19],5:list(range(1,10))+[13,17]}[v]
POSE={1:{4:7},2:{6:3},3:{1:1,2:0,5:1},4:{},5:{7:9}}[v]; BOSS={1:(1,2,3,4),2:range(8),3:range(1,9),4:range(1,9),5:range(1,9)}[v]
PICK={1:{0:0,1:20,2:55,3:20,4:341,5:20,6:19,8:0,9:19,10:18},2:{0:152,1:295,2:295,3:295,5:166,6:0,7:251,8:215,9:215,10:395,11:215,12:295},3:{0:0,1:60,2:0,3:452,4:332,5:0,6:0,7:61,8:0,9:11,10:298,11:0},4:{0:0,1:60,2:126,4:0,5:144,6:0,7:148,8:61,9:0,10:4,11:112},5:{0:116,1:60,2:154,3:101,4:171,5:146,7:134,8:61,10:30}}[v]
def ld(s): n.load_state(pickle.load(open(C+s+".st","rb")))
def find(t):
    p=rom.find(t); return p
def rec(c,H):
    vr=n.vram.tobytes(); obp=[int(b) for b in n.peek(0xFF48,2)]; x0=min(e[0] for e in c); y0=min(e[1] for e in c); out=[]
    for x,y,t,f in c:
        for k in range(2 if H==16 else 1):
            tt=t+(1-k if f&64 and H==16 else k); d=vr[tt*16:tt*16+16]
            if d==bytes(16): continue
            o=find(d)
            if o<0: print("  無い絵 %02X"%tt); continue
            out.append([x-x0,y-y0+k*8,o,(f>>5&3),obp[f>>4&1]])
    return [max(e[0] for e in c)+8-x0,max(e[1] for e in c)+H-y0,out]
R={"tiles":{},"bgp":{},"spr":{}}
for s in STG:
    if not os.path.exists(C+"st%d.st"%s): continue
    ld("st%d"%s); n.run(1); vr=n.vram.tobytes(); o,m=runs(vr,0x80,0x180); o2,_=runs(vr,0x100,0x180); R["tiles"][s]=[[a,k,p] for a,k,p in o]; b=int(n.peek(0xFF47)[0]); R["bgp"][s]=b
for s in BOSS:
    ld("boss%d"%s); K=POSE.get(s,0)
    for k in range(K+1): n.poke(HP,0x98); n.run(12 if k else 1)
    cs,H=clusters(n); cs=[c for c in cs if len(c)>=6]; me=cs[0] if K==0 else min(cs,key=lambda c:min(e[0] for e in c)); 
    cs2=[c for c in cs if min(e[0] for e in c)>40]; b=max(cs2,key=len); R["spr"]["b%d"%s]=rec(b,H); print("b",s,R["spr"]["b%d"%s][:2],len(b))
    if "me" not in R["spr"] and min(e[0] for e in cs[0])<40: R["spr"]["me"]=rec(cs[0],H)
st,ow,wid,cur,N=CF[v]; ld(st); n.run(2); n.poke(ow,255); n.poke(ow+1,255); n.run(2); base=n.save_state()
for w,px in PICK.items():
    n.load_state(base); n.press("start",4,0); n.run(40); n.poke(cur,w); n.run(3); n.press("start",4,0); n.run(70); cs,H=clusters(n,gap=5); known=set(e[2] for c in cs for e in c); x=0; seen=set(); best=None; n.hold("b")
    for k in range(1,90):
        n.run(1)
        if k==4: n.pad=0
        if k%2: continue
        cs,H=clusters(n,gap=5)
        for c in cs:
            q=[e for e in c if e[2] not in known]
            if not q: continue
            a=pic(n,q,H); h,ww=a.shape[:2]; key=a.tobytes()
            if key in seen or x+ww+2>1000 or h>34: continue
            seen.add(key)
            if best is None or abs(x-px)<best[0]: best=(abs(x-px),rec(q,H))
            x+=ww+3
    R["spr"]["w%d"%w]=best[1]; print("w",w,"差",best[0],best[1][:2])
json.dump(R,open("games/rmw%d/recipe.json"%v,"w"),separators=(",",":")); print(os.path.getsize("games/rmw%d/recipe.json"%v))
