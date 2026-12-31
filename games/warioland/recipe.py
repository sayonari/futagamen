"""宝とワリオの絵が ROM のどこにあるかを recipe.json に書く： python3 games/warioland/recipe.py
states.py で lv<番号>.st を作っておく．宝の部屋へは，扉の表の番地を書いて移る（確認用だけ）"""
import sys,os,pickle,json; sys.path.insert(0,"tools"); sys.path.insert(0,"games/rmw1/dev"); sys.path.insert(0,"games/warioland"); import wl
from nesrun import Nes; import numpy as np; from k import go; from spr import clusters
n=Nes(game="warioland"); C=".cache/warioland/"; rom=bytes(n.romdata); R={"t":{},"w":{}}; P=lambda a,v:n.poke(0x04000000+a-0xA000,v)
def rec(E):
    vr=n.vram.tobytes(); obp=[int(b) for b in n.peek(0xFF48,2)]; x0=min(e[0] for e in E); y0=min(e[1] for e in E); o=[]
    for x,y,t,f in E:
        d=vr[t*16:t*16+16]
        if d==bytes(16): continue
        p=rom.find(d); 
        if p<0: print("無い %02X"%t); continue
        o.append([int(x-x0),int(y-y0),p,int(f>>5&3),obp[f>>4&1]])
    return o
def oam(): return [(int(x)-8,int(y)-16,int(t),int(f)) for y,x,t,f in n.oam.reshape(-1,4) if 0<y<152 and 0<x<168]
for lv in (0,3,4,8,11,13,17,19,20,27,32,35,36,37,42):
    n.load_state(pickle.load(open(C+"lv%d.st"%lv,"rb"))); W=wl.Rom(rom); i=[i for i,d in W.doors(lv).items() if not isinstance(d,int) and d["q"]==0x560A][0]; q=W.w(wl.C+0x4F30+64*lv+2*i); P(0xA98E,q>>8); P(0xA98F,q&255); P(0xA8C3,0x0A); n.run(150)
    if lv==36: n.run(20); P(0xA914,int(sys.argv[1],16) if len(sys.argv)>1 else 0x60)
    go(n,"w:20 right:46 w:20 b:4 w:100" if lv!=36 else "w:50 right:40 w:20 b:4 w:120"); T=[e for e in oam() if 0xE4<=e[2]<=0xE7]; k=int(n.peek(0xA382)[0]); print(lv,k,len(T)); 
    if lv==36: T=[(0,0,0xE4,0),(8,0,0xE5,0),(0,8,0xE6,0),(8,8,0xE7,0)]
    if T: R["t"][k]=rec(T)
for t in range(5):
    n.load_state(pickle.load(open(C+"lv7.st","rb"))); n.run(2); old=int(n.peek(0xA80A)[0])&15
    if t!=old:
        for a,v in ((0xAC87,old),(0xA958,t),(0xA9A8,1),(0xA955,0),(0xA94C,24),(0xA80A,old<<4|t)): P(a,v)
        n.run(150)
    cs,H=clusters(n,gap=5); c=max([c for c in cs if min(e[0] for e in c)<60],key=len); R["w"][t]=rec(c); print("姿",t,len(c))
json.dump(R,open("games/warioland/recipe.json","w"),separators=(",",":"))
