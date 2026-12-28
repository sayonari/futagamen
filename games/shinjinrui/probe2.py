import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
n = nes_at("play"); fr=[]; hist=[]; r0=n.ram
print("80..9F", " ".join("%02X"%x for x in r0[0x80:0xA0]))
ev=[]
for k in range(700):
    b=[]
    if k%2==0: b.append("b")
    if k%4==1: b.append("a")
    b.append("left" if (k//25)%2 else "right")
    if k%7==0: b.append("up")
    n.hold(*b); n.run(4); r=n.ram; hist.append(r)
    if len(hist)>1 and r[0x8A]!=hist[-2][0x8A]: ev.append((k,int(hist[-2][0x8A]),int(r[0x8A]))); fr.append(n.frame.copy())
    if k%70==69: fr.append(n.frame.copy())
n.pad=0; print(ev); sheet(fr,"bot2.png",6)
h=np.array(hist).astype(int)
for a in range(0x800):
    col=h[:,a]; d=np.diff(col)
    if (d>=0).all() and 3<=len(set(col))<=60: print("inc %03X"%a, list(map(int,col[::60])))
print("80..9F", " ".join("%02X"%x for x in n.ram[0x80:0xA0]))
print("--- lives-like")
for a in range(0x800):
    col=h[:,a]
    if col[0]==2 and 1 in col and 0 in col:
        first1=int(np.argmax(col==1)); first0=int(np.argmax(col==0))
        if first1<first0 and set(col[:first1])=={2} and first1>30: print("%03X"%a, first1, first0, sorted(set(map(int,col))))
print("--- score 130")
e=h[-1]
for a in range(0x7fe):
    if e[a]==13 or e[a]==0x13 or (e[a]==1 and e[a+1]==3 and e[a+2]==0) or (e[a]==0 and e[a+1]==3 and e[a+2]==1) or e[a]==130: print("%03X"%a, list(map(int,e[a-1:a+4])), "start", int(h[0,a]))
