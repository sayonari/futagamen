"""試験の共通部品：本物の ROM と本物の下画面（tools/harness.js）をつなぎ，ボタンと注文箱だけで遊ぶ"""
import sys,json,subprocess,heapq
from pathlib import Path
import os
P=Path(__file__).resolve().parents[1];ROOT=Path(os.environ.get('HD_ROOT',P.parents[1]));sys.path[:0]=[str(ROOT/'tools'),str(P/'tools')]
def lab():
    d={}
    for l in open(P/'build/labels.txt'):
        a=l.split()
        if len(a)==3:d.setdefault(a[2].lstrip('.'),int(a[1],16))
    return d
L=lab()
import layers
K=layers.K;KN=layers.KN;FL=layers.FLAG
class Game:
    def __init__(s,ds=True,seed=1):
        from nesrun import Nes
        s.n=Nes(rom=str(P/'dist/horidashi.nes'));s.h=None;s.log=[];s.tick=0;s.shots=None;s.ymax=47
        if ds:
            s.h=subprocess.Popen(['node',str(ROOT/'tools/harness.js'),str(P/'dist/theme'),'',str(seed)],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True)
            assert s.h.stdout.readline().strip()=='ready'
    # ---- 下画面
    def ds(s,o):
        s.h.stdin.write(json.dumps(o)+'\n');s.h.stdin.flush();r=json.loads(s.h.stdout.readline());assert not r['err'],r['err']
        for a,v in r['w']:
            assert 0x718<=a<=0x71C,('注文箱の外に書いた',a,v);s.n.poke(a,v)
        s.dbg=r['dbg'];return r
    def feed(s):return s.ds({'v':{'state':[int(x) for x in s.n.ram[0x700:0x800]],'_ext':1}})
    def tap(s,x,y,k=2):s.ds({'tap':[x,y]});s.run(k)
    # ---- 本体
    def run(s,k=1,*keys):
        s.n.hold(*keys)
        for _ in range(k):
            s.n.run(1);s.tick+=1
            if s.h and s.tick%6==0:s.feed()
            if s.shots is not None:s.shots(s)
    def b(s,a,n=1):return int(s.n.peek(L.get(a,a) if isinstance(a,str) else a,1)[0]) if n==1 else [int(x) for x in s.n.peek(L[a] if isinstance(a,str) else a,n)]
    @property
    def scene(s):return s.b(0x704) if s.b(0x704) else s.b('scene')
    def xy(s):
        a=s.b('px',3);c=s.b('py',3);return a[1]|a[2]<<8,c[1]|c[2]<<8
    def cell(s):x,y=s.xy();return (x+8)>>4,(y+27)>>4
    def map(s):return s.n.peek(L['map'],3072).reshape(48,64)
    def name(s,x,y):return KN[int(s.map()[y,x])]
    # ---- 道さがし
    def plan(s,goal,avoid=(),water=True):
        m=s.map();liq=s.b('liq');lava=s.b('liqk_lava');W=64
        fl=[FL[k]&(~4 if k not in('LADDER','TORCH') else 255) for k in KN]+[0]*(64-len(KN));N=lambda x,y:int(m[y,x])
        def pas(x,y):
            if not(0<x<63 and 0<y<47 and y<=s.ymax) or (x,y) in avoid:return None
            k=N(x,y);f=fl[k];nm=KN[k] if k<len(KN) else ''
            if nm in('SPIKE','LAVA','LAVAS') and not(nm=='SPIKE' and y*2>=liq and not lava and False):return None
            if lava and y*2+1>=liq:return None
            if f&1:
                if not f&2:return None
                return 26 if f&128 else 14
            return 0
        def sup(x,y):   # (x,y) に足があるとき落ちないか
            f=fl[N(x,y+1)];return bool(f&1) or fl[N(x,y)]&4 or (f&(32|4) and not fl[N(x,y)]&4)
        def wet(x,y):return not lava and y*2>=liq
        c0=s.cell();st=(c0[0],c0[1],1 if s.b('pst')==2 else 0);Q=[(0,st)];D={st:0};B={}
        while Q:
            d,n=heapq.heappop(Q)
            if d>D[n]:continue
            x,y,l=n
            if goal(x,y):
                r=[n]
                while r[-1]!=st:r.append(B[r[-1]])
                return [(a,b) for a,b,_ in r[::-1]]
            nx=[]
            for dx in(-1,1):
                a,b=pas(x+dx,y),pas(x+dx,y-1)
                if a is None or b is None:continue
                nx.append((x+dx,y,0,10+a+b+(18 if N(x+dx,y-2)==K['BOULDER'] else 0)))
            if sup(x,y) and not l and not wet(x,y):          # とげ・すき間を跳びこえる
                for dx in(-3,3):
                    s1=dx//3;ok=all(pas(x+s1*i,y-1)==0 and pas(x+s1*i,y-2)==0 for i in(0,1,2,3)) and pas(x+dx,y)==0 and sup(x+dx,y)
                    if ok and any(KN[N(x+s1*i,y+j)] in('SPIKE','LAVAS') for i in(1,2) for j in(0,1)):nx.append((x+dx,y,0,60))
            a=pas(x,y+1)
            if a is not None:nx.append((x,y+1,0,6+a))
            a=pas(x,y-2) if y>2 else None
            if a is not None and (l or sup(x,y) or wet(x,y)):
                here=fl[N(x,y)];nx.append((x,y-1,1,(14 if here&4 or wet(x,y) else 22)+a+(30 if N(x,y-2)==K['BOULDER'] or N(x,y-3)==K['BOULDER'] else 0)))
            for X,Y,LL,c in nx:
                yy=Y
                if not LL and not goal(X,Y):
                    bad=False
                    while not sup(X,yy) and not wet(X,yy):
                        yy+=1
                        if yy>=47 or pas(X,yy) is None:bad=True;break
                    if bad:continue
                    c+=(yy-Y)*3
                if wet(X,yy):c+=40
                nd=d+c;k=(X,yy,LL)
                if nd<D.get(k,1e9):D[k]=nd;B[k]=n;heapq.heappush(Q,(nd,k))
        return None
    def goto(s,tx,ty,near=0,limit=6000,hook=None,avoid=()):
        """(tx,ty) に足が来るまで．場面が変わったら戻る"""
        t0=s.tick;stuck=0;last=None;block=set(avoid)
        while s.tick-t0<limit:
            if s.b('scene')!=2:s.run(1);return s.b('scene')
            if hook and hook():return 'hook'
            c=s.cell()
            if abs(c[0]-tx)+abs(c[1]-ty)<=near and s.b('digt')==0:s.run(1);return True
            p=s.plan(lambda x,y:abs(x-tx)+abs(y-ty)<=near,block)
            if not p or len(p)<2:
                s.run(6)
                if not p and s.b('liqk_lava') and s.b('escape'):s.run(6);continue       # 溶岩に追いつかれた：倒れて やり直し
                if not p and s.name(*c) in('LAVA','LAVAS','SPIKE'):          # 落ちたら跳んで出る
                    s.run(26,'a','right' if (s.tick//40)%2 else 'left');s.run(4);continue
                if not p:
                    if block!=set(avoid):block=set(avoid);stuck=0;continue
                    stuck+=1
                    if stuck>12:
                        import numpy as np;np.save(ROOT/('.cache/dowsing2/fail%d.npy'%s.b('layer')),s.map());print('  失敗時',s.cell(),s.xy(),'pst',s.b('pst'),'liq',s.b('liq'),flush=True)
                    if stuck>12:raise AssertionError(('道がない',s.b('layer'),c,(tx,ty),s.b('liq')))
                    if stuck>6:block=set(avoid)
                continue
            q=p[1];s.aim=next(('right' if a>c[0] else 'left' for a,_ in p if a!=c[0]),'right');s.step(c,q)
            if s.cell()==c:
                stuck+=1
                if stuck>45:
                    if q not in block:block.add(q);stuck=20
                    s.run(8,'a','right' if stuck%2 else 'left')
            else:stuck=0
        raise AssertionError(('時間切れ',s.b('layer'),s.cell(),(tx,ty)))
    def step(s,c,q):
        x,y=s.xy();wet=s.b('inwater')
        for d,r in((1,'right'),(-1,'left')):          # 近くの敵は先に払う
            if s.foe(d) and s.b('digt')==0 and s.b('inv')<60:
                s.run(1,r);s.run(8,'b');return
        if abs(q[0]-c[0])==3:
            r='right' if q[0]>c[0] else 'left';e=c[0]*16+(2 if q[0]>c[0] else -2)
            if abs(x-e)>1:s.run(1,'right' if x<e else 'left');return
            s.run(2);s.run(30,r,'a')
            for _ in range(20):
                if s.b('ground') or s.cell()[0]==q[0]:break
                s.run(1,r)
            s.run(4);return
        if q[0]!=c[0]:
            r='right' if q[0]>c[0] else 'left'
            m=s.map();sol=[(q[0],c[1]),(q[0],c[1]-1)];need=any(FL[KN[int(m[b,a])]]&1 for a,b in sol if int(m[b,a])<len(KN))
            foe=s.foe(1 if r=='right' else -1)
            if s.b('pst')==2 and need:s.run(3,r,'b')
            elif s.b('pst')==2:s.run(1);s.run(9,r)
            elif need or foe:s.run(3,r,'b')
            elif wet:s.run(2,r,*(('a',) if s.tick%14<2 and y>c[1]*16-26 else ()))
            else:s.run(3,r)
            if wet and s.b('ground')==0 and s.tick%30<3:s.run(2,r,'a')
        elif q[1]>c[1]:
            m=s.map();k=KN[int(m[c[1]+1,c[0]])]
            dx=(x+8)-(c[0]*16+8)
            if FL[k]&1:s.run(3,'down','b')
            elif abs(dx)>1 and s.b('pst')!=2:s.run(1,'right' if dx<0 else 'left')
            else:s.run(3,'down')
        else:
            m=s.map();k=KN[int(m[max(0,c[1]-2),c[0]])];dx=(x+8)-(c[0]*16+8)
            if s.b('pst')!=2:
                if wet and s.b('ground')==0:
                    if s.xy()[1]+2<s.b('liq')*8:s.run(14,'a');s.run(26,s.aim,'a');return
                    s.run(2,'a');s.run(10);return
                if abs(dx)>2:s.run(1,'right' if dx<0 else 'left');return
                s.run(1);s.run(3,'up');return
            if FL[k]&1 and (y+4)>>4<=c[1]-1 and (y-2)>>4<=c[1]-2:s.run(3,'up','b')
            else:s.run(4,'up')
    def foe(s,d):
        x,y=s.xy();T=s.b('e_type',8);xl=s.b('e_xl',8);xh=s.b('e_xh',8);yl=s.b('e_yl',8);yh=s.b('e_yh',8)
        for i in range(8):
            if T[i]>1 and T[i] not in(7,8):
                a=(xl[i]|xh[i]<<8)-x;b=(yl[i]|yh[i]<<8)-y
                if 0<=a*d<34 and -8<b<26:return True
        return False
    # ---- 始める
    def begin(s,en=False):
        s.run(70)
        if en:s.run(3,'up');s.run(6);s.run(3,'a');s.run(20);assert s.b(0x72C)==1;s.run(3,'down');s.run(10)
        s.run(3,'start');s.run(20)
        while s.b('scene')!=2:s.run(3,'a');s.run(12)
        s.run(60)
    def close(s):
        if s.h:s.h.terminate();s.h.wait(timeout=5)

import random,collections
class Human(Game):
    """人なみ：敵と矢は 0.25〜0.4 秒前の姿しか見えず，払う・跳ぶ・よける の 2 割をしくじる（道は分かっているものとする）"""
    def __init__(s,ds=True,seed=1):
        Game.__init__(s,ds,seed);s.r=random.Random(seed);s.past=collections.deque(maxlen=26);s.d=20;s.enc={};s.hits=[];s.hp0=None
    def run(s,k=1,*keys):
        for _ in range(k):
            Game.run(s,1,*keys)
            s.past.append([s.b(q,8) for q in('e_type','e_xl','e_xh','e_yl','e_yh','e_vx','e_st')])
            h=s.b('hp')
            if s.hp0 is not None and h<s.hp0:s.hits.append((s.b('layer')+1,s.cell(),s.cause()))
            s.hp0=h
    def cause(s):
        x,y=s.xy();T,xl,xh,yl,yh=[s.b(q,8) for q in('e_type','e_xl','e_xh','e_yl','e_yh')];N=['','落石','歩く敵','こうもり','魚','胞子','火の玉','番人','矢'];c=[]
        for i in range(8):
            if T[i]:c.append((abs((xl[i]|xh[i]<<8)-x)+abs((yl[i]|yh[i]<<8)-y-8),N[T[i]]))
        if c and min(c)[0]<34:return min(c)[1]
        a,b=s.cell();m=s.map();return 'とげ・溶岩' if any(KN[int(m[min(47,b+j),min(63,max(0,a+i))])] in('SPIKE','LAVA','LAVAS') for i in(-1,0,1) for j in(-1,0,1)) else '暑さ・息'
    def seen(s):
        if len(s.past)<26:return []
        T,xl,xh,yl,yh,vx,st=s.past[-1-s.d];return [(i,T[i],xl[i]|xh[i]<<8,yl[i]|yh[i]<<8,vx[i]-256*(vx[i]>127),st[i]) for i in range(8) if T[i]]
    def ok(s,key):
        """出会いごとに 1 回だけ，しくじるかどうかを決める"""
        t,o=s.enc.get(key,(-999,1))
        if s.tick-t>50:o=s.r.random()>=.2;s.d=s.r.randint(15,24)
        s.enc[key]=(s.tick,o);return o
    def foe(s,d):
        x,y=s.xy()
        for i,T,ex,ey,vx,st in s.seen():
            if T>1 and T not in(7,8) and 0<=(ex-x)*d<40 and -10<ey-y<28 and s.ok(('敵',i)):return True
        return False
    def step(s,c,q):
        x,y=s.xy()
        for i,T,ex,ey,vx,st in s.seen():          # 矢：飛んで来たら跳ぶ．番人：近くで動いていたら跳びこえる
            if T==8 and st and abs(ex-x)<90 and (ex-x)*vx<0 and -4<ey-y<30 and s.b('ground') and s.ok(('矢',i)):s.run(18,'a');s.run(8);return
            if T==7 and abs(ex-x)<34 and -4<ey-y<30 and s.b('ground') and q[0]!=c[0] and (ex-x)*(q[0]-c[0])>0 and s.ok(('番人',i)):s.run(26,'a','right' if q[0]>c[0] else 'left');s.run(8,'right' if q[0]>c[0] else 'left');return
        if abs(q[0]-c[0])==3 and s.r.random()<.2:          # とげの前で踏み切りをまちがえる
            r='right' if q[0]>c[0] else 'left';s.run(s.r.randint(2,6),r);s.run(s.r.randint(8,30),r,'a');s.run(10,r);return
        Game.step(s,c,q)
