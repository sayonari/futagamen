"""python3 spr.py v states out.png : OAM を固まりに分け，固まりごとの絵と ROM の位置を出す"""
import sys,os,pickle,json; sys.path.insert(0,"tools"); sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from nesrun import Nes; import numpy as np; import retro; from PIL import Image
def clusters(n,gap=6):
    o=n.oam.reshape(-1,4).astype(int); tall=bool(n.peek(0xFF40)[0]&4); H=16 if tall else 8
    L=[(int(x)-8,int(y)-16,int(t)&(254 if tall else 255),int(f)) for y,x,t,f in o if 0<y<152 and 0<x<168]; out=[]
    for e in L:
        near=[c for c in out if any(abs(e[0]-q[0])<=8+gap-4 and abs(e[1]-q[1])<=H+gap-4 for q in c)]
        m=[e]
        for c in near: m=c+m; out.remove(c)
        out.append(m)
    return out,H
def pic(n,c,H,pal=(255,170,85,0)):
    vr=n.vram; T=retro.tiles(vr[:0x1800].tobytes(),2); x0=min(e[0] for e in c); y0=min(e[1] for e in c); w=max(e[0] for e in c)+8-x0; h=max(e[1] for e in c)+H-y0; a=np.full((h,w,2),0,np.uint8); obp=[int(b) for b in n.peek(0xFF48,2)]
    for x,y,t,f in reversed(c):
        t2=[t,t+1] if H==16 else [t]; im=np.vstack([T[k] for k in t2])
        if f&64: im=im[::-1]
        if f&32: im=im[:,::-1]
        p=obp[f>>4&1]; v=np.array([pal[p>>s&3] for s in (0,2,4,6)],np.uint8)[im]; q=a[y-y0:y-y0+H,x-x0:x-x0+8]; m=im>0; q[...,0][m]=v[m]; q[...,1][m]=255
    return a
if __name__=="__main__":
    v=int(sys.argv[1]); n=Nes(game="rmw%d"%v); rows=[]
    for s in sys.argv[2].split(","):
        n.load_state(pickle.load(open(".cache/rmw%d/%s.st"%(v,s),"rb"))); n.run(1); cs,H=clusters(n); row=np.full((56,480),120,np.uint8); x=0
        cs=[c for c in cs if len(c)>=(3 if H==16 else 5)]
        for i,c in enumerate(cs):
            a=pic(n,c,H); h,w=a.shape[:2]; h=min(h,56); w=min(w,480-x)
            if w<=0: break
            q=row[:h,x:x+w]; m=a[:h,:w,1]>0; q[m]=a[:h,:w,0][m]; print(s,i,"x",min(e[0] for e in c),"n",len(c),"size",a.shape[:2]); x+=w+8
        rows.append(row)
    im=Image.fromarray(np.vstack(rows)); im.resize((im.width*2,im.height*2),0).save(sys.argv[3])
