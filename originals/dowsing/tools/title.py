"""題名の一枚絵：月夜の丘と，光のもれる大穴（断面図）"""
import numpy as np, math
from nespal import RGB,png
from terrain import pnoise,rng,BAY
from pathlib import Path
W,H=256,208
ROWS=(0,5,11,19,26)          # 絵を差し替える段の境目（8 ドット単位）
CONST=dict(L1=ROWS[1]*8,L2=(ROWS[2]-ROWS[1])*8-1,L3=206-ROWS[2]*8-1,HX=104,HY=108,GX=146,GY=196,JX=132,HOLE=150)
GY0=136
YY,XX=np.mgrid[0:H,0:W]
def horizon(x):return GY0+ (3*math.sin(x/19)+2*math.sin(x/7+1) if x<84 else 0)
def draw():
    a=np.full((H,W),0x0F);r=rng(3)
    # 空：上は黒，下へ青く
    for y in range(0,130):
        t=max(0,(y-67)/56)
        for x in range(W):
            if BAY[y%4,x%4]<t*.95:a[y,x]=0x01
            if y>96 and BAY[y%4,x%4]<(y-96)/40*.8:a[y,x]=0x11
    for i in range(62):
        x,y=r.randint(W),r.randint(94);a[y,x]=0x31 if i%3 else 0x30
        if i%13==0:
            for d in(-1,1):a[y,min(W-1,max(0,x+d))]=0x11;a[max(0,y+d),x]=0x11
    # 月
    d=np.hypot(XX-214,YY-40)
    for y in range(8,76):
        for x in range(178,250):
            q=d[y,x]
            if q<21:
                c=0x30
                if math.hypot(x-207,y-34)<6 or math.hypot(x-221,y-47)<4.5 or math.hypot(x-212,y-51)<2.6 or math.hypot(x-224,y-33)<2.5:c=0x31
                if (x-214)*.6+(y-40)*.6>9+BAY[y%4,x%4]*7:c=0x31
                if (x-214)*.6+(y-40)*.6>14+BAY[y%4,x%4]*6:c=0x11
                a[y,x]=c
            elif q<31 and BAY[y%4,x%4]<(31-q)/19:a[y,x]=0x01
            elif q<23:a[y,x]=0x01
    # 雲
    for cx,cy,w in((196,56,30),(238,64,26),(30,84,34),(150,88,40)):
        for x in range(cx-w,cx+w):
            if 0<=x<W:
                h=4*math.sqrt(max(0,1-((x-cx)/w)**2))*(1+.5*math.sin(x*.5))
                for y in range(int(cy-h),cy+2):a[y,x]=0x11 if y<=int(cy-h)+1 else 0x01
    # 山なみ 2 重
    for x in range(W):
        h1=104-20*abs(math.sin(x/37+.6))-9*abs(math.sin(x/13))-3*abs(math.sin(x/5));h2=122-11*abs(math.sin(x/29+2))-5*abs(math.sin(x/9+1))
        for y in range(int(h1),GY0+8):
            lit=math.sin(x/37+.6)*math.cos(x/37+.6)>0
            a[y,x]=0x11 if y==int(h1) or (y-h1<7 and lit and BAY[y%4,x%4]<.45-(y-h1)*.05) else 0x01
        for y in range(int(h2),GY0+8):a[y,x]=0x01 if y==int(h2) else 0x0F
        if (x*7)%9<4:
            for k in range(r.randint(2,6)):a[int(h2)-k,x]=0x0F
    # 村（あかりの消えた家と塔）
    def house(x,y,w,h,ro):
        a[y-h:y,x:x+w]=0x0F
        for k in range(ro):a[y-h-k,x-2+k:x+w+2-k]=0x0F
        for k in range(ro):a[y-h-k,x-2+k]=0x11;
        a[y-h-ro,x-2+ro:x+w+2-ro]=0x11
        for wx in range(x+3,x+w-3,6):a[y-h+3:y-h+6,wx:wx+3]=0x01
    house(6,131,18,12,7);house(28,133,13,9,6);house(44,132,22,14,8);house(54,132,7,30,6);house(70,135,12,8,5)
    # 地面の断面
    n=pnoise(256,128,8,5) if False else np.tile(pnoise(64,64,8,5),(4,4))
    pit=lambda y:(146-3*math.sin(y/9)-(4 if y>172 else 0)-(y-GY0)*.10,190+3*math.sin(y/11+1)+(y-GY0)*.12)
    for x in range(W):
        g=horizon(x)
        for y in range(int(g),H):
            l,rr=pit(y);dep=y-g
            if l<=x<=rr:
                # 穴の中の光
                q=min(x-l,rr-x);t=(y-GY0)/(H-GY0)
                c=0x0F
                v=t*1.25-.12+.25*(1-abs(x-168)/22)
                b=BAY[y%4,x%4]
                if v>.30+b*.35:c=0x07
                if v>.62+b*.35:c=0x17
                if v>.92+b*.3:c=0x27
                if v>1.18+b*.22:c=0x37
                if q<2 and y>GY0+4:c=0x27 if t>.45 else 0x17
                a[y,x]=c
            else:
                q=min(abs(x-l),abs(x-rr));b=BAY[y%4,x%4]
                c=0x07
                if n[y,x]>.66 and b<.5:c=0x17
                if (x*13+y*7)%61==0 or n[y,x]<.16 and b<.3:c=0x0F
                if q<9 and b<(9-q)/9*(.35+t_(y)):c=0x17
                if q<3 and t_(y)>.3 and b<.7:c=0x27
                L=[2,3,5,3,2,4,2,3,4,2,3,2,4,3,2,3][x%16]
                if dep<L:c=0x2A if dep<L-1 or b<.6 else 0x1A
                elif dep==L:c=0x0F
                # 地層の帯
                if abs(y-(166+3*math.sin(x/21)))<1:c=0x17 if x%7<5 else 0x0F
                if y>186+2*math.sin(x/15) :c={0x07:0x0F if b<.4 else 0x07}.get(c,c)
                a[y,x]=c
    # 草むら
    for x in range(0,W,3):
        l,rr=pit(GY0)
        if l-2<x<rr+2:continue
        g=int(horizon(x))
        for k in range(r.randint(1,5)):a[g-k,min(W-1,x+(k//3))]=0x2A if k else 0x1A
    # はしご（穴の右の壁）
    for y in range(GY0-9,H):
        x0=183+(y-GY0)//14
        a[y,x0]=a[y,x0+8]=0x37 if y<150 else 0x27
        if y%6==0:a[y,x0:x0+9]=0x37;a[y+1 if y+1<H else y,x0+1:x0+8]=0x17
    # 立て札とランプの柱
    a[GY0-22:GY0+1,196:198]=0x17;a[GY0-22,190:198]=0x17;a[GY0-20:GY0-13,189:194]=0x17;a[GY0-19:GY0-14,190:193]=0x0F
    # 埋まった宝：貝・つぼ・骨・結晶
    from items import render
    R=globals().setdefault('_R',render())
    for i,(x,y) in((0,(18,150)),(8,(60,172)),(20,(100,158)),(22,(214,168)),(5,(232,146)),(32,(112,184))):
        s=R[i][::2,::2]
        for j in range(24):
            for k in range(24):
                if s[j,k]>=0 and 0<=y+j<H and x+k<W:
                    lum=RGB[s[j,k]].mean();a[y+j,x+k]=0x0F if s[j,k]==0x0F else 0x07 if lum<70 else 0x17 if lum<140 else 0x27 if lum<205 else 0x37
    logo(a);return a
def t_(y):return min(1,max(0,(y-GY0)/60))
GL={
'ホ':[[(3,13),(38,12)],[(20,3),(21,38),(15,43)],[(11,20),(4,34)],[(30,20),(38,33)]],
'リ':[[(9,6),(10,27)],[(30,4),(30,24),(25,35),(14,43)]],
'ダ':[[(14,2),(10,12),(2,22)],[(12,10),(33,10),(29,25),(20,35),(6,43)],[(11,19),(27,30)]],
'シ':[[(6,8),(15,13)],[(3,20),(12,25)],[(7,42),(21,38),(31,27),(38,10)]]}
def logo(a):
    ox=20;oy=13
    k=np.zeros((H,W));k[:]=99
    for n,ch in enumerate('ホリダシ'):
        X=ox+n*44
        for st in GL[ch]:
            for (x0,y0),(x1,y1) in zip(st,st[1:]):
                dx,dy=x1-x0,y1-y0;L=dx*dx+dy*dy or 1
                t=np.clip(((XX-X-x0)*dx+(YY-oy-y0)*dy)/L,0,1);px=np.abs(XX-X-x0-t*dx);py=np.abs(YY-oy-y0-t*dy)
                d=np.maximum(np.maximum(px,py),(px+py)*.74);k=np.minimum(k,d)
        if ch=='ダ':
            for (x0,y0) in((36,-1),(43,3)):
                d=np.maximum(np.abs(XX-X-x0-(YY-oy-y0)*.4),np.abs(YY-oy-y0)*.8)+2;k=np.minimum(k,np.where(d<4.8,d,99))
    m=k<4.3;r=rng(9)
    sh=np.zeros_like(m)
    for s in range(1,5):sh|=np.roll(np.roll(m,s,0),s,1)
    out=np.zeros_like(m)
    for dx in(-1,0,1):
        for dy in(-1,0,1):out|=np.roll(np.roll(m|sh,dx,1),dy,0)
    a[out]=0x0F;a[sh]=0x07
    nz=np.tile(pnoise(64,32,4,8),(7,4))[:H]
    for y in range(H):
        for x in range(W):
            if not m[y,x]:continue
            t=(y-oy)/46;b=BAY[y%4,x%4]
            c=0x37 if t<.22+b*.2 else 0x27 if t<.66+b*.3 else 0x17
            up=not m[y-1,x] or not m[y,x-1];dn=not m[y+1,x] or not m[y,x+1]
            if up:c=0x37
            elif dn:c=0x17
            if nz[y,x]<.2 and not up and t>.25:c=0x17 if c!=0x17 else 0x07
            if abs(nz[y,x]-.5)<.018 and t>.35:c=0x07
            a[y,x]=c
PALS=[[0x0F,0x01,0x11,0x31],[0x0F,0x07,0x17,0x2A],[0x0F,0x07,0x17,0x27],[0x0F,0x17,0x27,0x37]]
# 計器盤（下の 32 行）は 3 組目が「赤・金・白」．題名では 金・白 が要るので 3 組目の色 3 を $37 のまま使う
def quant(a):
    pal=np.zeros((13,16),int);ix=np.zeros((H,W),np.uint8);cost=np.zeros((13,16,4))
    F=RGB.astype(float)
    alt={0x1A:0x2A,0x30:0x31}
    for by in range(13):
        for bx in range(16):
            b=a[by*16:by*16+16,bx*16:bx*16+16];best=None
            for p,P in enumerate(PALS):
                C=F[P];d=((F[b][:,:,None,:]-C[None,None])**2).sum(-1);e=d.min(-1).sum()
                if best is None or e<best[0]-1:best=(e,p,d.argmin(-1))
            pal[by,bx]=best[1];ix[by*16:by*16+16,bx*16:bx*16+16]=best[2]
    return pal,ix
def build(put,bank):
    a=draw();pal,ix=quant(a);nam=np.zeros((30,32),np.uint8)
    for b in range(4):
        r0,r1=ROWS[b],ROWS[b+1];T=[];cnt=[];pos=[]
        for y in range(r0,r1):
            for x in range(32):
                t=ix[y*8:y*8+8,x*8:x*8+8];k=t.tobytes()
                for i,(kk,tt) in enumerate(T):
                    if kk==k:break
                else:T.append((k,t));cnt.append(0);i=len(T)-1
                cnt[i]+=1;pos.append((y,x,i))
        n0=len(T);A=np.array([t for _,t in T]).astype(int);Wt=np.array(cnt,float);alive=list(range(len(T)));rep=list(range(len(T)))
        LUM=np.array([0,1,2.1,3.2])[A]
        D=((LUM[:,None]-LUM[None])**2).sum((-1,-2));D+=.5*((LUM.mean(-1)[:,None]-LUM.mean(-1)[None])**2).sum(-1)*8
        np.fill_diagonal(D,1e9);ok=np.ones(len(T),bool)
        while ok.sum()>128:
            E=D*np.minimum(Wt[:,None],Wt[None]);E[~ok]=1e9;E[:,~ok]=1e9
            i,j=np.unravel_index(E.argmin(),E.shape)
            if Wt[i]<Wt[j]:i,j=j,i
            ok[j]=False;Wt[i]+=Wt[j];rep=[i if q==j else q for q in rep]
        idx={i:n for n,i in enumerate([i for i in range(len(T)) if ok[i]])}
        base=(b&1)*128
        for i,n in idx.items():put(bank+b*2,n,A[i].astype(np.uint8))
        for y,x,i in pos:
            nam[y,x]=base+idx[rep[i]];ix[y*8:y*8+8,x*8:x*8+8]=A[rep[i]]
        print('題名の絵 段%d: %d → %d 枚'%(b,n0,len(idx)))
    at=np.zeros(64,np.uint8)
    for y in range(13):
        for x in range(16):at[(y//2)*8+x//2]|=pal[y,x]<<((y%2)*4+(x%2)*2)
    o=np.zeros((H,W),int)
    for y in range(13):
        for x in range(16):o[y*16:y*16+16,x*16:x*16+16]=np.array(PALS[pal[y,x]])[ix[y*16:y*16+16,x*16:x*16+16]]
    c=Path(__file__).resolve().parents[1]/'build'/'title.png';png(o,c,3)
    spr=[0x0F,0x0F,0x27,0x37,0x0F,0x0F,0x16,0x37,0x0F,0x00,0x10,0x30,0x0F,0x17,0x27,0x37]
    dawn=[]
    for st in([[0x0F,0x02,0x12,0x32],[0x0F,0x07,0x17,0x2A],[0x0F,0x07,0x17,0x27],PALS[3]],[[0x0F,0x04,0x14,0x35],[0x0F,0x07,0x17,0x2A],[0x0F,0x07,0x17,0x27],PALS[3]],
              [[0x0F,0x05,0x16,0x37],[0x0F,0x17,0x27,0x3A],[0x0F,0x17,0x27,0x37],PALS[3]],[[0x0F,0x16,0x27,0x38],[0x0F,0x17,0x27,0x2A],[0x0F,0x17,0x27,0x37],[0x0F,0x27,0x37,0x30]]):
        for p in st:dawn+=p
    return nam.tobytes()+at.tobytes()+bytes(sum(PALS,[])+spr)+bytes(dawn)
if __name__=='__main__':
    build(lambda *a:None,0)
