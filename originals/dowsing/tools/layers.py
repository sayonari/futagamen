"""6 つの地層：地図・飾り・色・仕掛けの置き場所"""
import numpy as np, math
W,H=64,48
KN="AIR SOFT HARD ROCK BOULDER SAND SOFTT SOFTG SOFTB SOFTH LADDER HCRK BWOB SPIKE MUSH MUSHON SWOFF SWON VALVE VALVEON RELIC PEDEST EXIT0 EXIT1 SIGN DOOR0 DOOR1 DOOR2 WSAC PLAT LAVA LAVAS LM0 LM1 LM2 LM3 DC0 DC1 DC2 DC3 DC4 DC5 LP0 LP1 LP2 LP3 TORCH".split()
K={n:i for i,n in enumerate(KN)}
SOLID,DIG,CLIMB,HURT,PICK,PLAT,USE,HARD=1,2,4,8,16,32,64,128
FLAG={k:0 for k in KN}
FLAG.update(SOFT=3,HARD=SOLID|DIG|HARD,ROCK=1,BOULDER=SOLID|DIG|HARD,SAND=3,SOFTT=3,SOFTG=3,SOFTB=3,SOFTH=3,LADDER=CLIMB,HCRK=3,BWOB=1,SPIKE=HURT,SWOFF=1,SWON=1,VALVE=USE,VALVEON=USE,RELIC=USE,EXIT0=USE,EXIT1=USE,SIGN=USE,TORCH=CLIMB,MUSH=CLIMB,MUSHON=CLIMB,PEDEST=CLIMB,LM0=CLIMB,LM1=CLIMB,LM2=CLIMB,LM3=CLIMB,DOOR0=1,DOOR1=1,DOOR2=1,WSAC=3,PLAT=PLAT,LAVA=HURT,LAVAS=HURT,LP0=PLAT,LP1=PLAT,LP2=SOLID,LP3=SOLID)
CLS={k:0 for k in KN}
CLS.update(SOFT=1,HARD=2,ROCK=3,BOULDER=4,SAND=5,SOFTT=6,LADDER=7,SOFTG=8,SOFTB=8,SOFTH=8,HCRK=1,BWOB=4,SPIKE=10,MUSH=11,MUSHON=11,SWOFF=13,SWON=0,VALVE=13,VALVEON=13,RELIC=14,EXIT0=14,EXIT1=14,DOOR0=12,DOOR1=12,DOOR2=12,WSAC=9,PLAT=15,LAVA=9,LAVAS=9,LP0=15,LP1=15,LP2=3,LP3=3,SIGN=0,TORCH=11)
EARTH={'SOFT','HARD','ROCK','SOFTT','SOFTG','SOFTB','SOFTH','HCRK','LP2','LP3','WSAC','SAND'}
class M:
    def __init__(s,seed):
        s.a=np.full((H,W),K['SOFT'],np.uint8);s.r=np.random.RandomState(seed);s.en=[];s.cand=[];s.start=(32,6);s.relic=(0,0);s.exit=(0,0);s.lock=np.zeros((H,W),bool)
        s.valves=[];s.vl=[96]*8;s.sw=[];s.doors=[]
    def set(s,x,y,k):
        if 0<=x<W and 0<=y<H:s.a[y,x]=K[k]
    def rect(s,x0,y0,x1,y1,k):
        for y in range(y0,y1+1):
            for x in range(x0,x1+1):s.set(x,y,k)
    def ell(s,cx,cy,rx,ry,k='AIR',wob=.25):
        ph=s.r.rand()*6.28
        for y in range(int(cy-ry-2),int(cy+ry+3)):
            for x in range(int(cx-rx-2),int(cx+rx+3)):
                dx,dy=(x-cx)/rx,(y-cy)/ry;t=math.atan2(dy,dx)
                if math.hypot(dx,dy)<1+wob*math.sin(3*t+ph)*.6+wob*math.sin(5*t+ph*2)*.4:s.set(x,y,k)
    def tun(s,pts,r=1,k='AIR'):
        """曲がりくねった坑道（高さは 2 以上）"""
        for (x0,y0),(x1,y1) in zip(pts,pts[1:]):
            n=int(max(abs(x1-x0),abs(y1-y0))*2)+1
            for i in range(n+1):
                x=x0+(x1-x0)*i/n;y=y0+(y1-y0)*i/n+.7*math.sin(i*.45)*(abs(x1-x0)>4)
                for dy in range(-r,r+1):
                    for dx in range(-(r//2),r//2+1):s.set(int(round(x+dx)),int(round(y+dy)) if dy<r or r>1 else int(round(y)),k)
    def sprinkle(s,k,on,n,cond=None):
        ys,xs=np.where(s.a==K[on]);o=s.r.permutation(len(xs));c=0
        for i in o:
            x,y=int(xs[i]),int(ys[i])
            if 1<x<W-2 and 1<y<H-2 and not s.lock[y,x] and (cond is None or cond(x,y)):
                s.a[y,x]=K[k];c+=1
                if c>=n:break
    def patch(s,k,on,thr,cell,seed):
        from terrain import pnoise
        n=pnoise(64,48,cell,seed)
        for y in range(H):
            for x in range(W):
                if s.a[y,x]==K[on] and n[y,x]>thr:s.a[y,x]=K[k]
    def shelf(s,x0,x1,y,k='ROCK'):
        """不ぞろいな岩の棚"""
        h=1
        for x in range(x0,x1+1):
            e=min(x-x0,x1-x);
            if s.r.rand()<.3:h=1+(s.r.rand()<.55)+(s.r.rand()<.15)
            hh=min(h,1+e//2);o=-1 if s.r.rand()<.12 and e>2 else 0
            for j in range(o,hh):s.set(x,y+j,k)
    def border(s,b=2):
        s.a[:, :1]=s.a[:, -1:]=K['ROCK'];s.a[-b:,:]=K['ROCK'];s.a[:1,:]=K['ROCK']
        for y in range(H):
            if s.r.rand()<.55:s.a[y,1]=K['ROCK']
            if s.r.rand()<.55:s.a[y,-2]=K['ROCK']
    def g(s,x,y):return KN[s.a[min(max(y,0),H-1),min(max(x,0),W-1)]]
    def solid(s,x,y):return FLAG[s.g(x,y)]&1
    def floor(s,x,y):return s.g(x,y)=='AIR' and s.solid(x,y+1)
    def deco(s,ks,p):
        """床の上の飾り"""
        for y in range(1,H-2):
            for x in range(1,W-1):
                if s.floor(x,y) and s.g(x,y+1) in('SOFT','HARD','ROCK') and s.r.rand()<p:s.set(x,y,ks[s.r.randint(len(ks))])
    def smooth(s):
        """1 マスだけの出っぱり・穴をならす"""
        a=s.a.copy()
        for y in range(1,H-1):
            for x in range(1,W-1):
                k=KN[s.a[y,x]]
                nb=[s.g(x-1,y),s.g(x+1,y),s.g(x,y-1),s.g(x,y+1)]
                if k=='SOFT' and sum(n=='AIR' for n in nb)>=3:a[y,x]=0
                if k=='AIR' and sum(n!='AIR' for n in nb)==4:a[y,x]=K['SOFT']
        s.a=a
    def foe(s,t,x,y):s.en.append((t,x,y))
    def place(s,x,y,k):s.set(x,y,k);s.lock[max(y-1,0):y+2,max(x-1,0):x+2]=True
    def stand(s,x,y,k='SOFT',w=1):
        """(x,y) に物を置ける床を作る"""
        for i in range(-w,w+1):
            if not s.solid(x+i,y+1):s.set(x+i,y+1,k)
            if s.solid(x+i,y):s.set(x+i,y,'AIR')
            if s.solid(x+i,y-1):s.set(x+i,y-1,'AIR')
WALK,BAT,FISH,FLOAT,JUMP,GUARD,ARROW=2,3,4,5,6,7,8
# ---------------------------------------------------------------- 1 ねっこの つち
def map1():
    m=M(11);m.border()
    m.patch('HARD','SOFT',.74,8,21)
    # 入口の竪穴と広間
    m.rect(29,0,34,4,'AIR');m.ell(32,7,10,3.4);m.start=(33,8)
    # 化石の広間（見どころ）
    m.ell(14,21,10,4.5)
    m.ell(47,18,8,3.5)
    m.ell(33,31,9,4)
    m.ell(54,33,6,5)
    m.ell(10,38,7,4)
    m.ell(46,43,14,2.2,wob=.1)
    m.tun([(24,8),(16,11),(8,12)],1);m.tun([(8,12),(7,16),(12,19)],1)
    m.tun([(40,8),(50,9),(56,12),(54,16)],1)
    m.tun([(40,19),(33,22),(33,28)],1);m.tun([(22,23),(27,29)],1)
    m.tun([(41,33),(49,34)],1);m.tun([(24,33),(16,37)],1)
    m.smooth()
    # 掘れない岩の棚：回り道を作る
    m.rect(2,15,6,15,'ROCK');m.shelf(20,40,14);m.shelf(44,62,25)
    m.shelf(14,24,28);m.shelf(23,40,38);m.shelf(57,62,20)
    # 広間の床と土台
    m.rect(6,25,22,26,'SOFT');m.rect(10,26,18,26,'HARD')
    # 化石（2x2）
    for i,(dx,dy) in enumerate(((0,0),(1,0),(0,1),(1,1))):
        m.place(13+dx,21+dy,'LM%d'%i);m.place(56+dx,35+dy,'LM%d'%i)
    # ともしびの部屋
    m.relic=(9,40);m.stand(9,40,'HARD',2);m.place(9,40,'RELIC')
    m.place(6,40,'TORCH');m.place(12,40,'TORCH')
    for x in range(5,14):
        if not m.solid(x,41):m.set(x,41,'HARD')
    m.exit=(57,43);m.stand(57,43,'HARD',2);m.stand(57,42,'HARD',0);m.set(57,43,'AIR')
    m.place(57,42,'EXIT0');m.place(57,43,'EXIT1');m.set(57,44,'HARD')
    m.place(37,m_floor(m,37,7),'SIGN')
    # 落石：坑道の天井
    for x,y in((12,9),(47,6),(52,7),(30,20),(20,30),(45,30),(34,24),(28,34)):
        if m.g(x,y) in('SOFT','HARD'):m.place(x,y,'BOULDER')
    m.cand=[(5,9),(20,10),(42,11),(58,8),(26,17),(4,24),(37,25),(59,23),(19,33),(40,28),(3,33),(22,42),(33,42),(60,38),(29,24),(50,22)]
    m.en=[(WALK,24,8),(WALK,10,24),(WALK,18,24),(WALK,46,20),(WALK,36,34),(WALK,30,34),(BAT,14,17),(BAT,20,18),(BAT,48,15),(BAT,34,27),(BAT,54,28),(WALK,50,43),(BAT,40,41),(WALK,54,36)]
    finish(m,28,8,4);m.deco(['DC0','DC1','DC2','DC0'],.42);roots(m);return m
def m_floor(m,x,y):
    while not m.solid(x,y+1):y+=1
    return y
def roots(m):
    """天井から下がる根 DC3"""
    for y in range(2,H-3):
        for x in range(1,W-1):
            if m.g(x,y)=='AIR' and m.g(x,y-1) in('SOFT','HARD') and m.g(x,y+1)=='AIR' and m.r.rand()<.3:m.set(x,y,'DC%d'%(3+m.r.randint(2)))
TORCH={'map1':[(24,8),(47,20),(33,34),(52,43)],'map2':[(16,10),(48,14),(9,22),(53,32),(40,42)],'map3':[(30,9),(33,35),(56,27),(38,45)],'map4':[(32,11),(55,24),(22,24),(33,37),(53,43)],'map5':[(19,13),(24,24),(16,32),(54,28),(46,18)],'map6':[(20,9),(34,9),(6,19),(48,19),(55,36)]}
def finish(m,gem,bat,heart):
    import sys
    for x,y in TORCH[sys._getframe(1).f_code.co_name]:
        ok=[(abs(a-x)+abs(b-y),a,b) for a in range(x-4,x+5) for b in range(y-4,y+5) if 2<a<61 and 2<b<45 and m.g(a,b)=='AIR' and m.solid(a,b+1) and not m.lock[b,a] and m.g(a,b-1)=='AIR' and b*2<getattr(m,'liq',96)]
        if ok:m.place(*min(ok)[1:],'TORCH')
    for i,(x,y) in enumerate(m.cand):
        if m.g(x,y) not in('SOFT','HARD'):
            # 近くの土へ寄せる
            best=min(((abs(a-x)+abs(b-y),a,b) for a in range(2,W-2) for b in range(2,H-3) if m.g(a,b)=='SOFT' and not m.lock[b,a]))
            m.cand[i]=best[1:]
        x,y=m.cand[i];m.set(x,y,'SOFT');m.lock[y,x]=True
    m.sprinkle('SOFTG','SOFT',gem);m.sprinkle('SOFTB','SOFT',bat);m.sprinkle('SOFTH','SOFT',heart)
    e=[]
    for t,x,y in m.en:
        if t in(WALK,GUARD):
            while y<H-2 and not m.solid(x,y+1):y+=1
        if t==BAT:
            while y>1 and not m.solid(x,y-1):y-=1
        if not m.solid(x,y):e.append((t,x,y))
    m.en=e
def box(m,x0,y0,x1,y1,k='ROCK',t=1):
    """岩で囲んだ部屋（中は空）"""
    m.rect(x0-t,y0-t,x1+t,y1+t,k);m.rect(x0,y0,x1,y1,'AIR')
def put2(m,x,y,ks):
    for i,(dx,dy) in enumerate(((0,0),(1,0),(0,1),(1,1))):m.place(x+dx,y+dy,ks[i])
def fall(m,x,y,h):
    """滝・溶岩の落ち口"""
    m.place(x,y,'LM0')
    for i in range(1,h-1):m.place(x,y+i,'LM1')
    m.place(x,y+h-1,'LM2')
def spikes(m,x0,x1,y):
    for x in range(x0,x1+1):
        if not m.solid(x,y+1):m.set(x,y+1,'ROCK')
        m.place(x,y,'SPIKE')
def lift(m,x,y,k='HARD'):
    m.exit=(x,y);m.rect(x-1,y-1,x+1,y,'AIR');m.rect(x-1,y+1,x+1,y+1,k);m.place(x,y-1,'EXIT0');m.place(x,y,'EXIT1')
def altar(m,x,y,k='HARD'):
    m.relic=(x,y);m.rect(x-1,y+1,x+1,y+1,k);m.place(x,y,'RELIC')
def put(m,k,pts):
    for x,y in pts:
        if m.g(x,y) in('SOFT','HARD'):m.place(x,y,k)
# ---------------------------------------------------------------- 2 みずの みち
def map2():
    """水位 3 つの水門．高い水＝とげの谷を泳いで越える／低い水＝深い坑道に入れる"""
    m=M(22);m.border();m.patch('HARD','SOFT',.72,8,5)
    m.ell(10,7,7,3.4);m.start=(7,7)
    m.tun([(15,8),(20,11)],1)
    # とげの谷：天井と壁は岩
    m.rect(19,9,46,24,'ROCK');m.rect(22,12,43,21,'AIR')
    for x in range(22,44):
        h=int(1.6+1.3*math.sin(x*.9)+.8*math.sin(x*.37));m.rect(x,12,x,11+max(0,min(2,h)),'ROCK')
    m.rect(19,12,23,14,'AIR');m.rect(42,12,46,14,'AIR');m.rect(19,15,22,24,'ROCK');m.rect(43,15,46,24,'ROCK')
    spikes(m,23,42,21)
    for x,h in((28,4),(35,5)):m.rect(x,22-h,x+1,21,'ROCK');m.place(x,21-h,'SPIKE');m.place(x+1,21-h,'SPIKE')
    m.rect(31,1,32,8,'ROCK');m.rect(33,25,34,30,'ROCK')
    # 右の広間・滝
    m.ell(54,13,7,5);m.tun([(46,13),(50,14)],1);m.rect(48,18,60,18,'HARD')
    fall(m,57,8,10)
    m.tun([(50,18),(50,24),(56,28)],1);m.ell(55,29,6,3.5)
    # 深い坑道：岩にはさまれて長い
    m.rect(14,31,50,31,'ROCK');m.rect(14,36,48,36,'ROCK');m.rect(15,32,50,35,'AIR')
    for x in range(16,48):
        if m.r.rand()<.4:m.set(x,32,'ROCK')
        if m.r.rand()<.3:m.set(x,35,'ROCK')
    m.rect(49,30,52,33,'AIR')
    # ともしびの底：岩で囲む
    box(m,4,33,13,42);m.rect(14,33,15,35,'AIR');altar(m,8,42,'ROCK');m.rect(4,42,6,42,'ROCK');m.place(5,41,'TORCH');m.place(12,42,'TORCH')
    fall(m,11,33,7)
    # 左の土の部分
    m.ell(9,19,6,3.5);m.tun([(8,11),(7,17)],1);m.ell(8,27,5,3);m.tun([(9,22),(8,26)],1)
    # 出口
    m.ell(44,41,14,2.6);lift(m,56,42);m.tun([(56,33),(54,39)],1);m.rect(16,38,30,38,'ROCK');m.tun([(30,41),(20,42)],1)
    m.valves=[(12,m_floor(m,12,7)),(53,17),(55,m_floor(m,55,28))]
    for x,y in m.valves:m.place(x,y,'VALVE')
    m.liq=48;m.liqspd=9;m.vl=[48,28,68,48,80,48,94,68]
    m.place(5,m_floor(m,5,7),'SIGN')
    m.cand=[(3,14),(17,6),(26,5),(38,5),(56,4),(60,22),(3,23),(15,26),(28,27),(40,28),(59,36),(34,39),(24,45),(48,27),(16,20),(46,38)]
    m.en=[(WALK,14,8),(FISH,26,17),(FISH,33,18),(FISH,39,16),(WALK,52,16),(WALK,57,16),(FISH,20,34),(FISH,30,33),(FISH,40,34),(WALK,8,20),(FISH,9,28),(FISH,55,30),(FISH,42,41),(WALK,48,42),(FISH,34,41),(FISH,8,37)]
    finish(m,24,8,4);m.deco(['DC0','DC1','DC0','DC2'],.4);roots(m);return m
# ---------------------------------------------------------------- 3 ながれる すな
def map3():
    """崩れる砂．モグだけが通れる細い岩穴の先にスイッチ"""
    m=M(33);m.border();
    m.ell(12,7,9,3.2);m.start=(8,7)
    m.tun([(20,8),(28,9),(34,8)],1);m.ell(40,9,8,3.5)
    # 大きな砂だまり
    for cx,cy,rx,ry in((30,19,8,4),(53,15,5,5),(12,27,7,4),(46,35,8,3)):
        m.ell(cx,cy+2,rx+1,ry+1,'AIR');m.ell(cx,cy,rx,ry,'SAND',.12)
        for x in range(cx-rx-1,cx+rx+2):
            y=cy+ry-1
            while y<46 and m.g(x,y) in('SAND',):y+=1
    m.shelf(20,40,27);m.shelf(4,22,36);m.shelf(36,58,42)
    m.tun([(12,33),(22,34),(32,31)],1);m.ell(33,33,6,3)
    # 石像の広間
    m.ell(55,27,6,4);put2(m,54,26,['LM0','LM1','LM2','LM3']);m.rect(52,28,58,28,'ROCK')
    # とびら 0：ともしびの部屋
    box(m,5,40,15,43);m.rect(16,42,16,43,'DOOR0');m.doors=[(16,42),(16,43)];altar(m,8,43,'ROCK');m.place(6,43,'TORCH');m.place(12,43,'TORCH');m.rect(16,41,16,41,'ROCK');m.rect(17,42,22,43,'AIR');m.rect(17,44,22,44,'ROCK')
    m.tun([(22,42),(30,40),(33,36)],1)
    # スイッチ 0：岩の細道（高さ 1 マス）
    m.rect(19,37,31,39,'ROCK');m.rect(21,38,30,38,'AIR');m.sw=[(20,38)];m.place(20,38,'SWOFF');m.lock[37:40,19:32]=True;m.set(31,38,'SOFT')
    # スイッチ 1：とびら 1 の近道（出口側）
    m.rect(40,44,46,46,'ROCK');lift(m,58,45,'ROCK');m.rect(48,43,57,45,'AIR');m.rect(47,43,47,45,'DOOR1');m.doors+=[(47,43),(47,44),(47,45)]
    m.rect(36,43,46,45,'AIR');m.rect(36,46,60,46,'ROCK')
    m.rect(48,38,58,40,'ROCK');m.rect(49,39,57,39,'AIR');m.sw+=[(58,39)];m.place(58,39,'SWOFF');m.rect(59,38,60,40,'ROCK');m.set(48,39,'SOFT');m.lock[38:41,47:61]=True
    m.tun([(33,36),(38,40),(38,44)],1);m.tun([(44,30),(47,38)],1)
    m.tun([(40,12),(42,20),(42,28)],1);m.tun([(47,24),(50,26)],1)
    m.place(15,m_floor(m,15,7),'SIGN')
    put(m,'BOULDER',[(24,6),(31,6),(26,30),(18,31),(35,29),(44,25),(28,37),(40,37)])
    m.cand=[(3,12),(18,13),(27,4),(46,4),(60,10),(38,17),(20,22),(5,20),(60,33),(25,30),(3,33),(33,44),(28,43),(44,39),(61,24),(50,6)]
    m.en=[(WALK,16,8),(WALK,26,9),(BAT,40,8),(WALK,42,11),(BAT,30,12),(WALK,33,34),(BAT,55,24),(WALK,26,40),(WALK,57,27),(BAT,12,31),(WALK,40,44),(WALK,52,44)]
    finish(m,26,8,4);m.deco(['DC0','DC1','DC2','DC2'],.3);roots(m);return m
# ---------------------------------------------------------------- 4 ひかりごけの もり
def map4():
    m=M(44);m.border()
    for i,(cx,cy,rx,ry) in enumerate(((10,7,7,3.2),(28,10,8,4),(48,8,9,4),(56,20,5,5),(38,21,9,4),(18,22,9,4.5),(8,34,6,5),(26,35,9,4.5),(46,33,8,4),(56,41,6,3))):m.ell(cx,cy,rx,ry)
    m.start=(7,7);m.tun([(16,8),(22,10)],1);m.tun([(36,10),(41,9)],1);m.tun([(54,11),(56,16)],1);m.tun([(51,21),(46,21)],1);m.tun([(30,22),(26,22)],1);m.tun([(12,25),(8,30)],1);m.tun([(14,35),(18,36)],1);m.tun([(35,35),(39,33)],1);m.tun([(53,35),(56,39)],1)
    m.tun([(20,26),(24,31)],1);m.tun([(42,24),(46,30)],1)
    m.smooth()
    m.shelf(18,34,16);m.shelf(38,52,15);m.shelf(4,14,14);m.shelf(12,30,29);m.shelf(36,52,27);m.shelf(16,40,42)
    # 大きなキノコ（かさは乗れる）
    for x,y in((27,12),(47,10),(19,25),(39,23),(27,38),(45,35),(10,37)):
        y=m_floor(m,x,y-2)
        h=2+(x%2)
        for k in range(h):
            m.set(x,y-k,'LM2');m.set(x+1,y-k,'LM3')
            if not m.solid(x+1,y+1):m.set(x+1,y+1,'SOFT')
        for i in(0,1):m.place(x+i,y-h,'LP%d'%i)
    for x0,x1,y in((22,25,13),(34,37,24),(14,17,25),(48,51,36),(30,33,38)):
        spikes(m,x0,x1,m_floor(m,x0,y-1))
    altar(m,7,m_floor(m,7,36),'ROCK');lift(m,58,m_floor(m,58,41));m.place(4,m_floor(m,4,36),'TORCH')
    for x,y in((13,8),(23,10),(31,9),(43,9),(52,8),(57,21),(44,21),(33,21),(24,22),(13,22),(9,31),(18,34),(32,35),(42,33),(50,32),(55,41)):
        fy=m_floor(m,x,y)
        if m.g(x,fy)=='AIR' and m.solid(x,fy+1):m.place(x,fy,'MUSH')
    m.place(5,m_floor(m,5,7),'SIGN')
    m.cand=[(4,12),(17,12),(37,5),(60,6),(60,14),(48,18),(28,18),(6,20),(3,27),(20,31),(36,30),(60,30),(12,42),(38,39),(50,44),(30,26)]
    m.en=[(FLOAT,28,9),(FLOAT,48,7),(BAT,50,5),(FLOAT,38,20),(BAT,36,18),(FLOAT,18,20),(BAT,14,18),(FLOAT,26,34),(BAT,30,31),(FLOAT,46,32),(BAT,56,16),(BAT,8,30),(FLOAT,55,40)]
    finish(m,24,12,5);m.deco(['DC0','DC1','DC2','DC5'],.4);roots(m);return m
# ---------------------------------------------------------------- 5 ひの かまど
def map5():
    """下で ともしびを取ると溶岩が上がる．出口はいちばん上"""
    m=M(55);m.border();m.patch('HARD','SOFT',.7,8,51)
    m.ell(9,7,6,3);m.start=(7,7)
    m.tun([(14,8),(20,12),(14,17),(20,22),(12,27),(18,33),(24,38)],1)
    m.ell(20,12,5,3);m.ell(13,18,6,3);m.ell(20,24,6,3.2);m.ell(11,30,6,3.4)
    m.ell(32,40,11,4.6);altar(m,32,42,'ROCK');m.rect(29,43,35,45,'ROCK')
    # 逃げ道：右の竪穴（はしごが残っている）
    m.tun([(42,39),(46,37)],1);m.rect(45,28,47,38,'AIR');m.tun([(47,29),(54,27)],1);m.ell(54,26,5,3);m.rect(55,18,57,25,'AIR');m.tun([(55,18),(46,16)],1);m.ell(43,16,5,3);m.rect(41,9,43,14,'AIR');m.tun([(43,9),(50,7)],1);m.ell(53,7,6,3)
    m.smooth()
    for x,y0,y1 in((46,28,38),(56,18,27),(42,9,18)):
        for y in range(y0,y1+1):
            if m.g(x,y)=='AIR' and (y*7+x)%9!=0:m.place(x,y,'LADDER')
    lift(m,57,8);m.rect(50,10,60,11,'HARD')
    m.shelf(24,40,14);m.shelf(26,38,28);m.shelf(4,16,22);m.shelf(24,40,34);m.shelf(48,61,31);m.shelf(30,38,8)
    # 溶岩だまり
    for x0,x1,y in((17,22,14),(9,14,20),(18,23,26),(8,13,33),(41,45,18),(52,54,28)):
        for x in range(x0,x1+1):
            m.set(x,y,'LAVAS');m.set(x,y+1,'LAVA');m.lock[y-1:y+3,x]=True
            if not m.solid(x,y+2):m.set(x,y+2,'HARD')
        for x in(x0-1,x1+1):
            for yy in(y,y+1):
                if not m.solid(x,yy):m.set(x,yy,'HARD')
    for x0,x1,y in((18,21,12),(10,13,18),(19,22,24),(9,12,31)):     # 飛び石
        for x in range(x0,x1+1,2):m.place(x,y+1,'PLAT')
    fall(m,28,37,6);fall(m,38,37,6)
    for x in(26,27,28,36,37,38):m.place(x,43,'ROCK')
    for x in range(20,45):
        if m.g(x,44)=='AIR' or m.g(x,44).startswith(('LM','PL')):
            if m.g(x,44)=='AIR':m.set(x,44,'LAVAS')
            if m.g(x,45) in('AIR','SOFT'):m.set(x,45,'LAVA')
    m.liq=96;m.liqspd=27;m.vl=[24]*8
    put(m,'WSAC',[(15,6),(24,11),(8,16),(26,23),(6,26),(22,30),(24,36),(48,33),(50,24),(47,13),(38,13)])
    put(m,'BOULDER',[(22,8),(16,14),(24,20),(14,25),(8,25),(30,34),(50,22)])
    m.place(5,m_floor(m,5,7),'SIGN')
    m.cand=[(3,12),(26,5),(35,5),(30,18),(36,22),(5,20),(28,24),(4,36),(16,38),(60,14),(60,22),(50,14),(34,31),(58,35),(52,39),(8,41)]
    m.en=[(WALK,17,11),(JUMP,20,14),(JUMP,11,20),(WALK,15,18),(JUMP,21,26),(WALK,24,23),(JUMP,10,33),(WALK,14,30),(JUMP,43,18),(WALK,26,42),(JUMP,53,28),(JUMP,24,44)]
    finish(m,24,8,6);m.deco(['DC0','DC1','DC2','DC0'],.3);roots(m);return m
# ---------------------------------------------------------------- 6 だいちの へや
def map6():
    m=M(66);m.border();m.patch('HARD','SOFT',.76,8,61)
    def hall(x0,y0,x1,y1,step=6):
        box(m,x0,y0,x1,y1)
        for x in range(x0+2,x1-1,step):
            m.place(x,y0,'LM0')
            for y in range(y0+1,y1):m.place(x,y,'LM1')
            m.place(x,y1,'LM2')
    hall(4,4,24,9);m.start=(6,8)
    m.rect(25,8,25,9,'AIR');m.rect(26,8,29,9,'AIR')
    hall(30,4,59,9);m.rect(27,10,29,10,'ROCK')
    # 中央の聖所
    hall(22,16,41,25,7);altar(m,31,25,'ROCK');m.rect(31,24,32,24,'AIR');m.place(28,25,'TORCH');m.place(35,25,'TORCH');m.place(31,20,'LM3');m.place(32,20,'LM3');m.place(30,20,'TORCH');m.place(33,20,'TORCH')
    m.rect(21,23,21,25,'DOOR0');m.rect(42,23,42,25,'DOOR1');m.doors=[(21,23),(21,24),(21,25),(42,23),(42,24),(42,25)]
    # 左：番人の回廊
    m.rect(2,14,19,14,'ROCK');hall(4,16,17,19,5);m.rect(18,16,19,19,'AIR');m.rect(18,20,20,25,'AIR');m.rect(18,26,20,26,'ROCK')
    m.rect(10,10,12,15,'AIR');m.rect(11,10,11,15,'AIR')
    for y in range(9,20):m.place(11,y,'LADDER')
    hall(3,23,14,27,5);m.rect(15,24,17,25,'AIR');m.rect(15,26,17,26,'ROCK')
    # 右：矢の回廊
    m.rect(56,10,57,15,'AIR')
    for y in range(9,20):m.place(57,y,'LADDER')
    hall(46,16,60,19,5);m.rect(43,17,45,19,'AIR');m.rect(43,20,44,25,'AIR');m.rect(43,26,45,26,'ROCK')
    # スイッチ：0 は左の奥，1 は岩の中（モグ），2 は下の間
    m.sw=[(4,27),(50,24),(36,36)]
    m.place(4,27,'SWOFF')
    m.rect(47,22,60,26,'ROCK');m.rect(50,24,59,24,'AIR');m.rect(59,22,59,24,'AIR');m.set(59,21,'SOFT');m.set(59,20,'SOFT');m.place(50,24,'SWOFF');m.lock[20:27,47:61]=True
    # 下：大祭壇への間．とびら 2
    m.rect(43,26,45,26,'SOFT');m.rect(43,27,45,30,'SOFT');hall(34,31,58,36,6);m.rect(38,30,40,30,'SOFT');m.rect(33,34,33,36,'DOOR2');m.doors+=[(33,34),(33,35),(33,36)]
    m.set(36,36,'AIR');m.sw[2]=(57,36);m.place(57,36,'SWOFF')
    hall(6,32,32,40,8);m.rect(33,34,33,36,'DOOR2');lift(m,18,40,'ROCK');m.place(14,40,'TORCH');m.place(22,40,'TORCH');m.place(10,40,'TORCH');m.place(26,40,'TORCH')
    for i in range(3):m.rect(15-i*2,41+i,21+i*2,41+i,'ROCK')
    m.rect(33,37,40,41,'ROCK')
    m.place(8,9,'SIGN')
    for x0,x1,y in((38,39,9),(48,49,9),(43,44,36),(51,52,36)):spikes(m,x0,x1,y)
    m.cand=[(3,12),(26,13),(36,12),(44,12),(61,12),(8,29),(17,29),(28,28),(38,28),(50,28),(60,28),(3,30),(44,40),(52,41),(60,40),(22,45)]
    m.en=[(GUARD,16,8),(ARROW,30,8),(ARROW,59,8),(WALK,44,8),(GUARD,8,18),(GUARD,14,18),(GUARD,10,26),(ARROW,46,18),(ARROW,60,18),(GUARD,53,18),(BAT,30,17),(BAT,38,17),(GUARD,40,35),(ARROW,58,34),(ARROW,34,33),(GUARD,47,35),(BAT,12,33),(BAT,26,33)]
    finish(m,24,8,5);m.deco(['DC0','DC1','DC2','DC0'],.22);roots(m);return m
MAPS=[map1,map2,map3,map4,map5,map6]
