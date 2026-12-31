import json,sys; R=""
def rom(i): return open(R+"roms/"+json.load(open(R+"games/rmw%d/game.json"%i))["rom"],"rb").read()
class M:
    def __init__(s,r,bank): s.r=r; s.o=bank*0x4000-0x4000; s.bank=bank
    def b(s,a): return s.r[(a if a<0x4000 else a+s.o)%len(s.r)]
    def w(s,a): return s.b(a)|s.b(a+1)<<8
def room(m,p):
    d={"p":p,"id":m.b(p),"code":m.w(p+1),"map":m.w(p+3),"ox":m.w(p+5)}; q=p+7; d["ex"]=[]
    for i in range(2):
        a=m.b(q); q+=1
        if a: d["ex"].append((a,m.b(q),m.b(q+1),m.w(q+2))); q+=4
    d["en"]=[]
    while m.b(q): d["en"].append(tuple(m.b(q+k) for k in range(4))); q+=4
    d["w"],d["h"]=m.b(d["map"]),m.b(d["map"]+1); d["end"]=q; return d
def walk(m,start):
    out={}; st=[start]
    while st:
        p=st.pop(0)
        if p in out: continue
        out[p]=d=room(m,p); st+=[e[3] for e in d["ex"]]
    return out
if __name__=="__main__":
    r=rom(1)
    for s in range(1,9):
        o=0x2F82+4*s; ptr=r[o]|r[o+1]<<8; bank=r[o+2]; m=M(r,bank); a=m.w(ptr); hd=m.w(a) if a>=0x4000 else 0
        print("== stage",s,"ptr %04X bank %d a %04X hd %04X"%(ptr,bank,a,hd))
        cps=m.w(hd); bl=m.w(hd+2); n=(bl-cps)//2; print("cp",[ "%04X"%m.w(cps+2*i) for i in range(n)],"bl",[m.b(bl+i) for i in range(6)])
        for i in range(n):
            c=m.w(cps+2*i); print("  cp",i,"b0 %02X quad %04X attr %04X gfx %04X code %04X x %04X y %02X room %04X"%(m.b(c),m.w(c+1),m.w(c+3),m.w(c+5),m.w(c+7),m.w(c+9),m.b(c+11),m.w(c+12)))
        seen={}
        for i in range(n): seen.update(walk(m,m.w(m.w(cps+2*i)+12)))
        for p,d in sorted(seen.items()): print("   room %04X id %d map %04X %dx%d ox %d ex %s en %s"%(p,d["id"],d["map"],d["w"],d["h"],d["ox"]//16,[("%02X %02X %X>%04X"%e) for e in d["ex"]],[("%02X %02X %02X %02X"%e) for e in d["en"]][:30]))
