import os,sys; TOP=os.path.join(os.path.dirname(os.path.abspath(__file__)),"..","..",".."); sys.path[:0]=[os.path.join(TOP,"tools"),os.path.join(TOP,"games","rmw1","dev")]
import numpy as np, retro; from PIL import Image
r=open(TOP+"/roms/kirbygb2.gb","rb").read()
def P(o): return r[o]|r[o+1]<<8, r[o+2]
def at(a,b): return a if a<0x4000 else (b&0x1F)*0x4000+a-0x4000
def dec(o):
    out=bytearray()
    while r[o]!=0xFF:
        c=r[o]; k=c>>5; 
        if k==7: k=c>>2&7; n=((c&3)<<8|r[o+1])+1; o+=2
        else: n=(c&31)+1; o+=1
        if k==0: out+=r[o:o+n]; o+=n
        elif k==1: out+=bytes([r[o]])*n; o+=1
        elif k==2: out+=bytes([r[o],r[o+1]])*n; o+=2
        elif k==3: out+=bytes((r[o]+i)&255 for i in range(n)); o+=1
        else:
            s=r[o]<<8|r[o+1]; o+=2
            for i in range(n):
                b=out[s+i] if k!=6 else out[s-i]
                out.append(int("{:08b}".format(b)[::-1],2) if k==5 else b)
    return bytes(out),o+1
def room(i):
    a,b=P(8*0x4000+0x10BB+3*i); o=at(a,b); d=dict(i=i,o=o,w=r[o],h=r[o+1],lim=r[o+2:o+6]); d["map"],_=dec(o+16); m=at(*P(o+6)); g=at(*P(m)); n=r[m+3]; t,_=dec(m+4); d["n"]=n; d["q"]=[t[k*n:k*n+n] for k in range(5)]
    gn=r[g]; gx,_=dec(g+1); d["gn"]=gn; d["gfx"]=gx; d["fl"]=r[o+15]; d["obj"]=at(*P(o+9)); d["dp"]=at(*P(o+12)); return d
def draw(d,bgp=0xE4):
    T=np.zeros((256,8,8),np.uint8); g=retro.tiles(d["gfx"],2); base=0x63-d["gn"]      # 0x9630 で終わる
    for k in range(min(len(g),d["gn"])): T[(base+k)&255]=g[k]
    pal=np.array([[255,170,85,0][bgp>>k&3] for k in (0,2,4,6)],np.uint8); w,h=d["w"]*16,d["h"]*16; im=np.zeros((h*16,w*16),np.uint8)
    for y in range(h):
        for x in range(w):
            c=d["map"][((y>>4)*d["w"]+(x>>4))*256+(y&15)*16+(x&15)]
            for k in range(4): t=d["q"][k][c] if c<d["n"] else 0; im[y*16+(k>>1)*8:y*16+(k>>1)*8+8,x*16+(k&1)*8:x*16+(k&1)*8+8]=pal[T[t]]
    return im
if __name__=="__main__":
    ok=0
    for i in range(0,200):
        try: d=room(i)
        except Exception as e: print(i,"NG",e); break
        if not 0<d["w"]<=16 or not 0<d["h"]<=16 or len(d["map"])!=d["w"]*d["h"]*256: print(i,"変",d["w"],d["h"],len(d["map"])); continue
        ok+=1
        if i<16: print(i,d["w"],d["h"],d["n"],len(d["q"][4]),d["gn"],len(d["gfx"])//16,"%02X"%d["fl"],"扉",r[d["dp"]:d["dp"]+24].hex(" "),"物",r[d["obj"]:d["obj"]+16].hex(" "))
    print(ok)
def doors(d):
    o=d["dp"]; L=[]
    while r[o]!=0xFF:
        x,y=r[o],r[o+1]; o+=2; sc=[]
        while r[o]>=0x20: sc.append(r[o]); o+=1
        t=r[o]; o+=1
        if t==1: L.append((x,y,sc,t,None)); 
        else: L.append((x,y,sc,t,(r[o],r[o+1],r[o+2]))); o+=3
        if len(L)>40: break
    return L
def objs(d):
    o=d["obj"]; g=[]; c=[]
    while r[o]!=0xFF: g.append(r[o]); o+=1
    o+=1
    while r[o]!=0xFF: c.append(r[o]); o+=1
    o+=1; N=sum(c); p=[(r[o+i],r[o+N+i]) for i in range(N)]; o+=2*N; ids=list(r[o:o+N]); rest=list(r[o+N:o+3*N]); out=[]; k=0
    for s,n in enumerate(c):
        for _ in range(n): out.append((s%d["w"],s//d["w"],p[k][0],p[k][1],ids[k])); k+=1
    return g,c,out,rest
