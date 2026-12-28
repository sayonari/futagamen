"""地層ごとの土・岩・背景の絵．8x8 の「四半分」を隣の様子で選ぶ方式．
四半分の種類: 0 内側 / 1 横が空 / 2 縦が空 / 3 両方空（外角） / 4 斜めだけ空（内角）"""
import numpy as np, math
def rng(s): return np.random.RandomState(s)
def pnoise(w,h,cell,seed):
    """周期的なノイズ 0..1"""
    r=rng(seed);gw,gh=w//cell,h//cell;g=r.rand(gh,gw);o=np.zeros((h,w))
    for y in range(h):
        for x in range(w):
            fx,fy=x/cell,y/cell;ix,iy=int(fx),int(fy);u,v=fx-ix,fy-iy;u=u*u*(3-2*u);v=v*v*(3-2*v)
            a=g[iy%gh,ix%gw]*(1-u)+g[iy%gh,(ix+1)%gw]*u;b=g[(iy+1)%gh,ix%gw]*(1-u)+g[(iy+1)%gh,(ix+1)%gw]*u
            o[y,x]=a*(1-v)+b*v
    return o
BAY=np.array([[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]])/16+1/32
def stamp(a,x,y,s):
    """文字の絵を周期的に置く（. は透明）"""
    H,W=a.shape
    for j,l in enumerate(s):
        for i,c in enumerate(l):
            if c!='.':a[(y+j)%H,(x+i)%W]=int(c)
# ---------- 内側の模様（64x32） ----------
def tex_soil(seed):
    a=np.ones((32,64),np.uint8);n=pnoise(64,32,8,seed)
    for y in range(32):
        for x in range(64):
            if n[y,x]>.70 and BAY[y%4,x%4]<(n[y,x]-.62)*2.2:a[y,x]=2
    P=[["022.","2110","0110"],[".22.","2112","1111",".00."],["22","11"],["2..","122"],[".2","21"],["0..","..0"],["00.",".00"]]
    r=rng(seed+1)
    for i in range(17):stamp(a,r.randint(64),r.randint(32),P[i%len(P)])
    return a
def tex_clay(seed):
    a=np.ones((32,64),np.uint8);r=rng(seed)
    for k,y0 in enumerate((3,11,18,27)):
        for x in range(64):
            y=int(round(y0+1.6*math.sin(x*2*math.pi/64*(1+k%2)+k)))
            if (x*7+k*13)%23>5:a[y%32,x]=2
            if (x*5+k*11)%19>9:a[(y+1)%32,x]=0
    for i in range(9):stamp(a,r.randint(64),r.randint(32),[["22.","..2"],["0"],["222"],[".22.","2..2",".22."]][i%4])
    return a
def tex_sand(seed):
    """風紋：とぎれとぎれの波すじと，明るい吹きだまり"""
    a=np.ones((32,64),np.uint8);r=rng(seed);n=pnoise(64,32,16,seed)
    for k,(y0,am,ph) in enumerate(((2,2.4,0),(9,1.6,2.1),(15,2.8,4),(22,1.5,1),(28,2,3))):
        gaps=[(r.randint(64),r.randint(7,20)) for _ in range(2)]
        for x in range(64):
            if any((x-g)%64<w for g,w in gaps):continue
            y=int(round(y0+am*math.sin(x*2*math.pi/64*(1+(k%2))+ph)))
            a[y%32,x]=2
            if (x+k)%5:a[(y+1)%32,x]=2 if (x+y)%2 else 1
            if x%6==k%6:a[(y+3)%32,x]=0
    for y in range(32):
        for x in range(64):
            if n[y,x]>.72 and (x+y)%2==0:a[y,x]=2
    for i in range(7):stamp(a,r.randint(64),r.randint(32),[["2"],["0"],[".2.","222"]][i%3])
    return a
def tex_fungus(seed):
    a=np.ones((32,64),np.uint8);r=rng(seed)
    for i in range(7):   # 菌糸
        x,y,d=r.randint(64),r.randint(32),r.rand()*6.28
        for k in range(18):
            a[int(y)%32,int(x)%64]=2 if k%6 else 0
            d+=r.uniform(-.7,.7);x+=math.cos(d);y+=math.sin(d)
    for i in range(8):stamp(a,r.randint(64),r.randint(32),[["00","00"],[".22","2..","2.."],["2"],["00."]][i%4])
    return a
def tex_basalt(seed):
    r=rng(seed);a=np.ones((32,64),np.uint8)
    pts=[(x*11+ (y%2)*5+r.randint(3),y*8+r.randint(3)) for y in range(4) for x in range(6)]
    for y in range(32):
        for x in range(64):
            d=sorted((min(abs(x-p),64-abs(x-p))**2+min(abs(y-q),32-abs(y-q))**2*1.4,i) for i,(p,q) in enumerate(pts))
            e=math.sqrt(d[1][0])-math.sqrt(d[0][0])
            if e<.9:a[y,x]=0
            elif e<2 and (d[0][1]*7)%5<2 and x%3:a[y,x]=2
    return a
def tex_ruin(seed):
    a=np.ones((32,64),np.uint8);r=rng(seed)
    for row in range(4):
        y=row*8;off=(0,8,4,12)[row]
        a[y,:]=2;a[y+7,:]=0
        for x in range(off,off+64,16):
            a[y:y+8,x%64]=0;a[y+1:y+7,(x+1)%64]=2
        for x in range(off,off+64,16):
            k=r.randint(5)
            if k==0:stamp(a,x+4,y+2,["2222222","2.....2","2.222.2"])
            elif k==1:stamp(a,x+5,y+3,["0..",".0.","..0"])
            elif k==2:stamp(a,x+4,y+3,["22.22.22","..2..2.."])
    return a
# ---------- 縁 ----------
WOB=dict(soil=[0,0,1,1,0,0,0,1,1,1,0,0,1,1,0,0],clay=[0]*4+[1]*5+[0]*3+[1]*4,sand=[0]*16,fungus=[0,1,1,0,0,1,0,0,1,1,1,0,0,0,1,0],basalt=[0,0,1,2,1,0,1,1,2,1,0,0,1,1,1,0],ruin=[0]*16)
def cap(style,x,d):
    """上の縁（草など）．d=表面からの深さ．返り値 None なら土"""
    k=x%16
    if style=='soil':
        L=[2,3,2,1,2,4,2,1,3,2,1,2,3,1,2,2][k]
        if d<L:return 3
        if d==L:return 1
    if style=='clay':
        if d==0:return 3
        if d==1 and k%5:return 2
        if d==2 and k in(3,4,11):return 3
    if style=='sand':
        if d==0:return 3
        if d==1:return 3 if k%4==1 else 2
    if style=='fungus':
        L=[1,2,3,1,1,1,2,1,1,3,4,2,1,1,2,1][k]
        if d<L:return 3
        if d==L:return 0 if k%3==0 else 2
    if style=='basalt':
        if d==0:return 3 if k%3 else 2
        if d==1:return 2
    if style=='ruin':
        return [3,2,3,0,2,1][d] if d<6 and d!=2 else ((3 if k%4 in(1,2) else 0) if d==2 else None)
    return None
def quads(style,tex,seed=0):
    """(種類1..4, 四半分0..3)→8x8．縁の絵．種類0は tex を直接使う"""
    w=WOB[style];out={}
    for kind in (1,2,3,4):
        for q in range(4):
            qx,qy=q&1,q>>1;t=np.zeros((8,8),np.uint8)
            for j in range(8):
                for i in range(8):
                    x,y=qx*8+i,qy*8+j
                    dx=(15-x if qx else x);dy=(15-y if qy else y)     # 縁からの距離
                    ox=dx-w[y];oy=dy-(w[(x+5)%16] if qy else (0 if style!='basalt' else w[x]))
                    if kind==1:d,side=ox,'h'
                    elif kind==2:d,side=oy,'v'
                    elif kind==3:
                        R=5 if style not in('ruin',) else 1
                        if dx<R and dy<R:
                            d=R-math.hypot(R-dx-.5,R-dy-.5);d=math.floor(d);side='v' if dy<=dx+1 else 'h'
                        else:d,side=(oy,'v') if oy<=ox else (ox,'h')
                    else:
                        d=math.floor(math.hypot(dx,dy)-1.2);side='v' if qy==0 and dx<5 else 'h'
                    if d<0:t[j,i]=0;continue
                    c=None
                    if side=='v' and qy==0:c=cap(style,x,d)
                    if c is None:
                        base=tex[y,x]
                        if side=='v' and qy==1 and d==0:c=1
                        elif d==0:c=1 if side=='h' and qx==1 or qy==1 else 2
                        else:
                            lit=[.0,1,.95,.8,.6,.42,.25,.1][min(d,7)]
                            if qy==1 and side=='v':lit*=.55
                            c=2 if BAY[y%4,x%4]<lit else base
                            if base==0 and d>2:c=0
                            elif base==2 and lit>.6 and d>2:c=1
                    t[j,i]=c
            out[kind,q]=t
    return out
def facets(seed,n=7):
    """16x32 の割れた岩肌（2 枚ぶん）：面ごとに明るさを変え，左上を光らせる"""
    r=rng(seed);W,H=32,16
    pts=[(r.uniform(0,W),r.uniform(0,H),r.randint(3)) for _ in range(n*2)]
    def owner(x,y):
        return min(range(len(pts)),key=lambda i:min(abs(x-pts[i][0]),W-abs(x-pts[i][0]))**2+1.5*min(abs(y-pts[i][1]),H-abs(y-pts[i][1]))**2)
    o=np.array([[owner(x,y) for x in range(W)] for y in range(H)]);a=np.ones((H,W),np.uint8)
    for y in range(H):
        for x in range(W):
            k=o[y,x];up=o[(y-1)%H,x]!=k;lf=o[y,(x-1)%W]!=k;rt=o[y,(x+1)%W]!=k;dn=o[(y+1)%H,x]!=k
            u2=o[(y-2)%H,x]!=k or o[y,(x-2)%W]!=k
            if rt or dn:a[y,x]=0
            elif up or lf:a[y,x]=3 if pts[k][2]==0 else 2
            elif u2:a[y,x]=2 if (x+y)%2==0 or pts[k][2]==0 else 1
            elif pts[k][2]==1 and (x+y)%4==0:a[y,x]=2
    return a
def rock(style,seed):
    """掘れない岩：割れた面のある石．四半分×5種"""
    out={};tex=facets(seed*7+2);w=WOB['basalt']
    for kind in range(5):
        for q in range(4):
            qx,qy=q&1,q>>1;t=np.zeros((8,8),np.uint8)
            for j in range(8):
                for i in range(8):
                    x,y=qx*8+i,qy*8+j;dx=(15-x if qx else x);dy=(15-y if qy else y)
                    ox=dx-w[y]//2;oy=dy-w[x]//2
                    if kind==0:d=9
                    elif kind==1:d=ox
                    elif kind==2:d=oy
                    elif kind==3:
                        d=min(ox,oy)
                        if dx<5 and dy<5:d=min(d,math.floor(5-math.hypot(5-dx-.5,5-dy-.5)))
                    else:d=math.floor(math.hypot(dx,dy)-1)
                    if d<0:t[j,i]=0;continue
                    light=(kind in(2,3) and qy==0 and oy<=ox) or (kind in(1,3) and qx==0 and ox<=oy) or kind==4 and q==0
                    if d==0:c=0
                    elif d==1:c=3 if light else 1
                    elif d==2:c=2 if light else 1
                    else:c=tex[y,x]
                    t[j,i]=c
            out[kind,q]=t
    out['alt']=[tex[y:y+8,16+x:24+x] for y in(0,8) for x in(0,8)]
    return out
STYLE=['soil','clay','sand','fungus','basalt','ruin']
TEX=dict(soil=tex_soil,clay=tex_clay,sand=tex_sand,fungus=tex_fungus,basalt=tex_basalt,ruin=tex_ruin)
