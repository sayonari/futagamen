from rooms import rom,M
TAB={1:(0x2F86,8),3:(0x3159,16),4:(0x337C,32),5:(0x3299,31)}
def stages(v):
    r=rom(v); t,n=TAB[v]; o=[]
    for s in range(n):
        if v==1: a=t+4*s; p=r[a]|r[a+1]<<8; bank=r[a+2]; gfx=None; m=M(r,bank); q=m.w(p)
        else:
            a=t+6*s
            if r[a]==0xFF: o.append(None); continue
            gfx=(r[a],r[a+1]|r[a+2]<<8); bank=r[a+3]; p=r[a+4]|r[a+5]<<8; m=M(r,bank); q=p
        hd=m.w(q) if q<0x8000 and (bank+1)*0x4000<=len(r) else 0
        if not 0x4000<=hd<0x8000: o.append(None); continue
        o.append((bank,m,hd,gfx,q))
    return o
def room(v,m,p):
    d={"p":p,"id":m.b(p),"code":m.w(p+1),"map":m.w(p+3),"ox":m.w(p+5)}; q=p+7; d["ex"]=[]; d["en"]=[]; d["pre"]=[]
    if 0:
        while m.b(q) in ((0xFF,) if v==4 else (0xFF,0xFE)): d["pre"].append((m.b(q),m.b(q+1))); q+=2
    for i in range(2):
        a=m.b(q); q+=1
        if a: d["ex"].append((a,m.b(q),m.b(q+1),m.w(q+2))); q+=4
    while m.b(q) and len(d["en"])<80:
        if v>=4 and m.b(q) in (0xFF,0xFE): d["pre"].append((m.b(q),m.b(q+1))); q+=2; continue
        d["en"].append(tuple(m.b(q+k) for k in range(4))); q+=4
    d["w"],d["h"]=m.b(d["map"]),m.b(d["map"]+1); return d
def walk(v,m,start):
    out={}; st=[start]
    while st:
        p=st.pop(0)
        if p in out or len(out)>120: continue
        out[p]=d=room(v,m,p); st+=[e[3] for e in d["ex"]]
    return out
def cps(v,m,hd):
    c=m.w(hd); bl=m.w(hd+2); return [dict(zip(("b0","quad","attr","gfx","code","x","y","room"),(m.b(q),m.w(q+1),m.w(q+3),m.w(q+5),m.w(q+7),m.w(q+9),m.b(q+11),m.w(q+12)))) for q in (m.w(c+2*i) for i in range(max(0,min(12,(bl-c)//2))))],[m.b(bl+i) for i in range(6)]
if __name__=="__main__":
    import sys; v=int(sys.argv[1])
    for s,x in enumerate(stages(v)):
        if not x: print("stage",s+1,"-"); continue
        bank,m,hd,gfx,q=x
        try: cs,bl=cps(v,m,hd)
        except IndexError: print("stage",s+1,"bad"); continue
        print("== stage",s+1,"bank %X q %04X hd %04X gfx"%(bank,q,hd),gfx and "%X:%04X"%gfx,"cp",len(cs),"bl",bl)
        if len(sys.argv)>2:
            for c in cs: print("  "," ".join("%s=%X"%kv for kv in c.items()))
        seen={}
        for c in cs: seen.update(walk(v,m,c["room"]))
        en={}; 
        for d in seen.values():
            for e in d["en"]: en[e[0]]=en.get(e[0],0)+1
        print("   rooms",len(seen),"sizes",sorted({(d["w"],d["h"]) for d in seen.values()}),"ids",sorted({d["id"]&63 for d in seen.values()}),"en",{("%02X"%k):v for k,v in sorted(en.items())})
        if len(sys.argv)>2:
            for p,d in sorted(seen.items()): print("   room %04X id %d map %04X %dx%d ox %d ex %s en %s %s"%(p,d["id"],d["map"],d["w"],d["h"],d["ox"]//16,[("%02X %02X %X>%04X"%e) for e in d["ex"]],[("%02X %02X %02X %02X"%e) for e in d["en"]][:30],d["pre"]))
