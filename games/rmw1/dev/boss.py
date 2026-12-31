"""python3 boss.py v stages : ボスの手前の再開地点から入り，出口へ進んでボス部屋の状態を作る"""
import sys,os,pickle; sys.path.insert(0,"tools"); sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from nesrun import Nes; import numpy as np; from k import sheet; from rooms2 import *; from walk import V; from rooms2 import walk as rw
CPI=int(sys.argv[3]) if len(sys.argv)>3 else 2;v=int(sys.argv[1]); A=V[v]; n=Nes(game="rmw%d"%v); C=".cache/rmw%d/"%v; w16=lambda a:int(n.peek(a)[0])|int(n.peek(a+1)[0])<<8; shots=[]
VAR={1:0xDF8C,3:0xDF08,4:0xDF0A,5:0xDF0A}[v]; CP={1:0xDF8D,3:0xDE8C,4:0xDE9A,5:0xDE8A}[v]; sel=pickle.load(open(C+"sel.st","rb")); ST=stages(v)
def nxt(m,p):
    al=rw(v,m,p); goal=[q for q,d in al.items() if d["w"]==11 and not d["ex"]]
    if not goal: return None
    prev={p:None}; st=[p]
    while st:
        c=st.pop(0)
        for e in al[c]["ex"]:
            if e[3] not in prev and e[3] in al: prev[e[3]]=(c,e); st.append(e[3])
    g=goal[0]; e=None
    while prev.get(g): g,e=prev[g][0],prev[g][1]
    return [e] if e else None
for s in [int(x) for x in sys.argv[2].split(",")]:
    n.load_state(sel)
    for k in range(1700):
        n.pad=0
        if k%60<5: n.hold("a")
        if k<760: n.poke(VAR,s)
        if k<1690: n.poke(CP,CPI)
        n.run(1)
    n.pad=0; bank,m,hd,g,q=ST[s-1]; hist=[]
    for step in range(12):
        p=w16(A["room"]); 
        if not 0x4000<=p<0x8000: hist.append("?%04X"%p); break
        d=room(v,m,p); hist.append("%04X"%p); ex=nxt(m,p) or [e for e in d["ex"] if e[2]&2] or d["ex"]
        if not ex or (d["w"]==11 and step): break
        a,x,f,to=ex[0]; X=x*16+((a>>4)*8 if not f&1 else 8); ok=False
        for t in range(900):
            up=not f&1 and not f&2
            if t%90==0 and not (f&1 and t%180): yy=(a&15)*16+(24 if up else 8) if not f&1 else (a&15)*16+(a>>4)*16-9; X2=X-(24 if f&1 and x>2 else 0); n.poke(A["x"],X2&255); n.poke(A["x"]+1,X2>>8); n.poke(A["y"],yy&255)
            n.poke(A["hp"],0x98); n.pad=0
            if f&1: n.hold("right" if x>2 else "left")
            elif up: n.hold("up")
            n.run(1)
            if w16(A["room"])!=p: ok=True; break
        n.pad=0; n.run(100)
        if not ok: hist.append("x"); break
    for k in range(200): n.poke(A["hp"],0x98); n.run(1)
    print(s,hist,flush=True); shots.append(n.frame.copy()); pickle.dump(n.save_state(),open(C+"boss%d.st"%s,"wb"))
sheet(shots,".cache/rmw%d/bossq.png"%v,5)
