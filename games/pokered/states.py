"""初代 4 本を自動で動かして，確認用の状態を作る： python3 games/pokered/states.py red|green|blue|yellow
→ .cache/poke<版>/ に btl（野生との戦い），town，cave，forest．手持ちや出口の行き先は，この道具がメモリに書いて用意する（下画面はしない）"""
import glob, os, pickle, sys
HERE = os.path.dirname(os.path.realpath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE)); sys.path[:0] = [HERE, os.path.join(ROOT, "tools")]; os.chdir(ROOT)
import numpy as np, gen1
from nesrun import Nes
from PIL import Image
CR=dict(red='13652705',green='BAEACD2B',blue='E4468D14',yellow='4EC85504'); N=dict(red='赤',green='緑',blue='青',yellow='ピカチュウ')
class G:
    def __init__(s,k):
        s.k=k; s.n=Nes(rom=[p for p in glob.glob('roms/gb/*') if 'モンスター '+N[k] in p][0]); s.S=[]; s.R=gen1.Rom(s.n.romdata,CR[k]); s.M=s.R.mons(); s.n.run(3)
    def b(s,a): return int(s.n.peek(a)[0])
    def w(s,a): return s.b(a)<<8|s.b(a+1)
    def load(s,f): s.n.load_state(pickle.load(open(f,'rb'))); s.n.run(2)
    def save(s,f): pickle.dump(s.n.save_state(),open(f,'wb'))
    def snap(s): s.S.append(s.n.frame.copy())
    def sheet(s,f,W=8):
        S=s.S+[s.S[-1]*0]*(-len(s.S)%W); Image.fromarray(np.vstack([np.hstack(S[i:i+W]) for i in range(0,len(S),W)])).save(f); s.S=[]
    def step(s,d,c=1):
        for _ in range(c): s.n.hold(d); s.n.run(10); s.n.pad=0; s.n.run(12)
    def pos(s): return s.b(0xD2DD),s.b(0xD2E1),s.b(0xD2E0)
    def pokes(s,a,bs):
        for i,v in enumerate(bs): s.n.poke(a+i,v)
    def enc(s,t):
        inv={v:k for k,v in gen1.CH.items()}; return [inv[c] for c in t]
    def stats(s,i,lv,dv=(9,8,8,8)):
        B=s.M[i-1]['base']; h=(dv[0]&1)<<3|(dv[1]&1)<<2|(dv[2]&1)<<1|dv[3]&1; D=[h]+list(dv); f=[(B[j]+D[j])*2*lv//100+5 for j in range(5)]; f[0]+=lv+5; return f
    def party(s,ms):
        """[(中の番号, レベル, わざ)]"""
        mv=s.R.moves(); s.pokes(0xD123,[len(ms)]+[m[0] for m in ms]+[0xFF])
        for i,(sp,lv,ws) in enumerate(ms):
            f=s.stats(sp,lv); m=s.M[sp-1]; w=(ws+[0]*4)[:4]; e=lv**3
            r=[sp,f[0]>>8,f[0]&255,lv,0]+m['type']+[m['catch']]+w+[0x12,0x34,e>>16&255,e>>8&255,e&255]+[0]*10+[0x98,0x88]+[mv[x-1][5] if x else 0 for x in w]+[lv]
            for q in f: r+=[q>>8,q&255]
            s.pokes(0xD12B+44*i,r); s.pokes(0xD233+6*i,s.enc('サトシ')+[0x50]*3); s.pokes(0xD257+6*i,(s.enc(m['name'])+[0x50]*6)[:6])
    def go(s,x,y,lim=60):
        m=s.b(0xD2DD)
        for _ in range(lim):
            c=s.pos()
            if c[0]!=m or c[1:]==(x,y): return True
            d='right' if c[1]<x else 'left' if c[1]>x else 'down' if c[2]<y else 'up'
            s.n.hold(d); 
            for _ in range(40):
                s.n.run(1)
                if s.pos()!=c: break
            s.n.pad=0; s.n.run(16)
        return False
    def grid(s):
        if not hasattr(s,'mp'): s.mp=s.R.maps(); s.ts=s.R.tilesets()
        m=s.mp[s.b(0xD2DD)]; t=s.ts[m['t']]; W,H=m['w']*2,m['h']*2
        g=np.zeros((H,W),int)
        for y in range(H):
            for x in range(W): g[y,x]=t['blk'][m['blk'][(y//2)*m['w']+x//2]*16+((y&1)*2+1)*4+(x&1)*2]
        ok=np.isin(g,t['coll'])
        for o in m['objs']:
            if 0<=o['y']<H and 0<=o['x']<W: ok[o['y'],o['x']]=False
        for x,y,_ in m['warps']: ok[y,x]=False
        return ok,g,t
    def walk(s,x,y,warp=False,stop=None):
        """道を探して歩く．戦いになったら False"""
        from collections import deque
        for _ in range(400):
            m,cx,cy=s.pos()
            if getattr(s,'rep',0): s.n.poke(s.rep,250)
            if (cx,cy)==(x,y): return True
            if s.b(0xD034): return False
            ok,_,_=s.grid(); ok[y,x]=True; q=deque([(x,y)]); D={(x,y):None}
            while q:
                a=q.popleft()
                if a==(cx,cy): break
                for dx,dy in ((1,0),(-1,0),(0,1),(0,-1)):
                    c=(a[0]+dx,a[1]+dy)
                    if 0<=c[1]<ok.shape[0] and 0<=c[0]<ok.shape[1] and c not in D and (ok[c[1],c[0]] or c==(cx,cy)): D[c]=a; q.append(c)
            if (cx,cy) not in D: return False
            t=D[(cx,cy)]; d={(1,0):'right',(-1,0):'left',(0,1):'down',(0,-1):'up'}[(t[0]-cx,t[1]-cy)]
            s.n.hold(d)
            for _ in range(40):
                s.n.run(1)
                if s.pos()!=(m,cx,cy): break
            s.n.pad=0; s.n.run(17)
            if s.pos()[0]!=m: return True
        return False
    def out(s,mapid,wid=0):
        """自分の家の1階から，好きな地図の好きな出入口へ（出口の行き先を書き換える．確認用だけ）"""
        s.walk(2,6); s.n.poke(0xD2E4,mapid if mapid<0x25 else 0)
        for k in (0,1): s.n.poke(0xD32E+k*4+2,wid); s.n.poke(0xD32E+k*4+3,0xFF if mapid<0x25 else mapid)
        s.walk(2,7); s.n.hold('down'); s.n.run(40); s.n.pad=0; s.n.run(150)
    def grass(s,limit=300):
        """草むらを行ったり来たりして，戦いにする"""
        ok,g,t=s.grid(); c=[(x,y) for y,x in zip(*np.nonzero(g==t['grass'])) if ok[y,x]] or [(x,y) for y,x in zip(*np.nonzero(ok))]; p=s.pos(); c.sort(key=lambda q:abs(q[0]-p[1])+abs(q[1]-p[2]))
        for q in c[:12]:
            if s.walk(*q): break
            if s.b(0xD034): break
        for i in range(limit):
            if s.b(0xD034): return True
            s.n.hold('left' if i//2%2 else 'right'); s.n.run(16)
        s.n.pad=0; return False


if __name__ == "__main__":
    k = sys.argv[1]; g = G(k); n = g.n; o = ".cache/poke%s/" % k; os.makedirs(o, exist_ok=True); PARTY = [(0x99, 14, [33, 45, 73]), (0x54, 16, [84, 45, 86]), (0xB0, 20, [10, 45, 52])]
    n.run(1500)
    for _ in range(6): n.press("start", 4, 60)
    for _ in range(70): n.press("a", 4, 46)
    for _ in range(12): n.press("b", 4, 30)
    g.walk(7, 1); n.run(120); g.party(PARTY); g.pokes(0xD27B, [0b1101, 0, 0b11, 1]); g.pokes(0xD28E, [0x7F, 0xFF, 0x7F, 3]); s = n.save_state()
    for f, m, w, q in (("town", 3, 2, None), ("cave", 0x3B, 0, None), ("forest", 0x33, 0, (2, 4))):
        n.load_state(s); n.run(2); g.out(m, w); n.run(30)
        if q: g.walk(*q)
        n.run(20); g.save(o + f + ".st"); print(f, g.pos())
    g.pokes(0xD2A1, [2, 4, 12, 3, 3, 255]); print("戦い", g.grass()); n.pad = 0; n.run(260)
    for _ in range(5): n.press("b", 4, 60)
    g.save(o + "btl.st")
