"""金・銀・クリスタルを自動で動かして，確認用の状態を作る： python3 games/pokegold/states.py gold|silver|crystal
→ .cache/poke<版>/ に ecru（エンジュ），r37（37 番道路），btl（野生との戦い），pc（ポケモンセンター），cherry（ヨシノ），cave（つながりのどうくつ）
好きな場所へ行く方法：場所を書いてから，ゲームの中でレポートを書き，電源を入れ直して続きから始める．となりの地図へ歩いて渡ると，人や建物も正しくそろう"""
import glob, os, pickle, sys
HERE = os.path.dirname(os.path.realpath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE)); sys.path[:0] = [HERE, os.path.join(ROOT, "tools")]; os.chdir(ROOT)
import numpy as np, gen2
from collections import deque
from nesrun import Nes
from PIL import Image
N=dict(gold='ポケットモンスター 金',silver='ポケットモンスター 銀',crystal='クリスタル'); CR=dict(gold='524478D4',silver='BE1B928A',crystal='270C4ECC')
X=0x5000000-0xC000   # C000〜DFFF（組1）を通し番号に
class G:
    def __init__(s,k):
        s.k=k; s.n=Nes(rom=[p for p in glob.glob('roms/gb/*') if N[k] in p][0]); s.S=[]; s.R=gen2.Rom(s.n.romdata,CR[k]); s.M=s.R.mons(); s.n.run(3)
        s.MAP=0xDC7B if k=='crystal' else 0xD9C6; s.P=s.MAP+0x22; s.mp=s.R.maps(); s.inv={v:a for a,v in gen2.CH.items()}; s.ts=None
    def pk(s,a,n): return s.n.peek(X+a,n)
    def b(s,a): return int(s.pk(a,1)[0])
    def w(s,a): return s.b(a)<<8|s.b(a+1)
    def pokes(s,a,l):
        for i,v in enumerate(l): assert s.n.poke(X+a+i,v)
    def load(s,f): s.n.load_state(pickle.load(open(f,'rb'))); s.n.run(2)
    def save(s,f): pickle.dump(s.n.save_state(),open(f,'wb'))
    def snap(s): s.S.append(s.n.frame.copy())
    def sheet(s,f,W=10):
        S=s.S+[s.S[-1]*0]*(-len(s.S)%W); Image.fromarray(np.vstack([np.hstack(S[i:i+W]) for i in range(0,len(S),W)])).save(f); s.S=[]
    def pos(s): return (s.b(s.MAP),s.b(s.MAP+1)),s.b(s.MAP+3),s.b(s.MAP+2)
    def stats(s,sp,lv,dv=(9,8,8,8)):
        B=s.M[sp-1]['base']; h=(dv[0]&1)<<3|(dv[1]&1)<<2|(dv[2]&1)<<1|dv[3]&1; D=[h,dv[0],dv[1],dv[2],dv[3],dv[3]]; f=[(B[j]+D[j])*2*lv//100+5 for j in range(6)]; f[0]+=lv+5; return f
    def party(s,ms):
        mv=s.R.moves(); s.pokes(s.P,[len(ms)]+[m[0] for m in ms]+[0xFF])
        for i,(sp,lv,ws,it) in enumerate(ms):
            f=s.stats(sp,lv); w=(ws+[0]*4)[:4]; e=lv**3
            r=[sp,it]+w+[0x12,0x34,e>>16&255,e>>8&255,e&255]+[0]*10+[0x98,0x88]+[mv[x-1][5] if x else 0 for x in w]+[120,0,0,0,lv,0,0,f[0]>>8,f[0]&255]
            for q in f: r+=[q>>8,q&255]
            assert len(r)==48; s.pokes(s.P+8+48*i,r); s.pokes(s.P+8+288+6*i,[s.inv[c] for c in 'サトシ']+[0x50]*3); s.pokes(s.P+8+288+36+6*i,([s.inv[c] for c in s.M[sp-1]['name']]+[0x50]*6)[:6])
    def grid(s):
        m=s.mp[s.pos()[0]]; s.ts=s.ts or s.R.tilesets(33 if s.k=='crystal' else 29); t=s.ts[m['t']]; W,H=m['w']*2,m['h']*2; g=np.zeros((H,W),int)
        for y in range(H):
            for x in range(W): g[y,x]=t['coll'][m['blk'][(y//2)*m['w']+x//2]*4+(y&1)*2+(x&1)]
        return g
    def walk(s,x,y,batt=None):
        g=s.grid(); ok=np.isin(g,[0,0x18,0x14,0x10,0x1c,0x70,0x71,0x78,0x7a,0x7b,0x23,0x48,0x49]); m=s.mp[s.pos()[0]]
        for o in m['objs']:
            if 0<=o['y']<g.shape[0] and 0<=o['x']<g.shape[1]: ok[o['y'],o['x']]=False
        for a,b,_ in m['warps']: ok[b,a]=False
        ok[y,x]=True
        for _ in range(300):
            mm,cx,cy=s.pos()
            if (cx,cy)==(x,y) or mm!=m['id']: return True
            if batt and s.b(batt): return False
            q=deque([(x,y)]); D={(x,y):None}
            while q:
                a=q.popleft()
                if a==(cx,cy): break
                for dx,dy in ((1,0),(-1,0),(0,1),(0,-1)):
                    c=(a[0]+dx,a[1]+dy)
                    if 0<=c[1]<ok.shape[0] and 0<=c[0]<ok.shape[1] and c not in D and (ok[c[1],c[0]] or c==(cx,cy)): D[c]=a; q.append(c)
                c=(a[0],a[1]-2)
                if c[1]>=0 and g[a[1]-1,a[0]]==0xA3 and c not in D and (ok[c[1],c[0]] or c==(cx,cy)): D[c]=(a[0],a[1]-1); D[(a[0],a[1]-1)]=a; q.append(c)
            if (cx,cy) not in D: return False
            t=D[(cx,cy)]; d={(1,0):'right',(-1,0):'left',(0,1):'down',(0,-1):'up'}[(t[0]-cx,t[1]-cy)]
            s.n.hold(d)
            for _ in range(40):
                s.n.run(1)
                if s.pos()!=(mm,cx,cy): break
            s.n.pad=0; s.n.run(17)
        return False
    def place(s,mid,x,y,debug=False):
        """場所を書いて，ゲームの中でレポートを書き，電源を入れ直して続きから始める（確認用）"""
        n=s.n; s.ts=s.ts or s.R.tilesets(33 if s.k=='crystal' else 29); t=s.ts[s.mp[mid]['t']]; free=next(i for i in range(1,128) if not any(t['coll'][i*4:i*4+4]))
        B=0xC800 if s.k=="crystal" else 0xC700; (om,ox,oy)=s.pos(); ow=s.mp[om]['w']+6; m=s.mp[mid]
        def blk(bx,by):      # 置く先の本物の並び．外は歩ける地面
            return m['blk'][by*m['w']+bx] if 0<=bx<m['w'] and 0<=by<m['h'] else free
        for j in range(5):
            for i in range(6): s.pokes(B+(oy//2+1+j)*ow+ox//2+1+i,[blk(x//2-2+i,y//2-2+j)])
        s.pokes(s.MAP,[mid[0],mid[1],y,x]); s.pokes(0xD4D9 if s.k=='crystal' else 0xD200,[x+4,y+4]*3); n.press('start',5,60); s.snap()
        for _ in range(8):
            if debug: s.snap()
            n.press('down',4,12) if _<s.savepos else None
        s.snap(); n.press('a',5,60)
        for _ in range(12): n.press('a',5,60); debug and s.snap()
        n.lib.retro_reset(); n.run(1200)
        for _ in range(12): n.press('start' if _<4 else 'a',5,70); debug and s.snap()
        n.run(120); s.snap()
    savepos=3
    def go(s,d,t=60):
        m=s.pos()[0]
        for _ in range(4):
            s.n.hold(d); s.n.run(t); s.n.pad=0; s.n.run(30)
            if s.pos()[0]!=m: break
        s.n.run(100)
    def cells(s,mid):
        m=s.mp[mid]; s.ts=s.ts or s.R.tilesets(33 if s.k=='crystal' else 29); t=s.ts[m['t']]; return np.array([[t['coll'][m['blk'][(y//2)*m['w']+x//2]*4+(y&1)*2+(x&1)] for x in range(m['w']*2)] for y in range(m['h']*2)])
    def cross(s,a,d):
        """地図 a の端 d から，となりへ渡れる所 [(x,y)]"""
        t,ya,xa=s.mp[a]['con'][d]; A=s.cells(a); B=s.cells(t); H,W=A.shape; out=[]
        for i in range(W if d in 'ns' else H):
            x,y={'n':(i,0),'s':(i,H-1),'w':(0,i),'e':(W-1,i)}[d]; u,v=(x+xa,ya) if d in 'ns' else (xa,y+ya)
            if A[y,x]==0 and 0<=v<B.shape[0] and 0<=u<B.shape[1] and B[v,u]==0: out.append((x,y))
        return out
    def step(s,d):
        p=s.pos(); s.n.hold(d)
        for _ in range(45):
            s.n.run(1)
            if s.pos()!=p: break
        s.n.pad=0; s.n.run(18)
    def hop(s,a,d,at=None):
        """地図 a の端に置いて，となりへ歩いて渡る"""
        c=s.cross(a,d); x,y=at or c[0]; s.place(a,x,y); u,v=('left','right') if d in 'ns' else ('up','down'); s.step(u); s.step(v); D=dict(n='up',s='down',w='left',e='right')[d]
        while s.pos()[1:] not in c: 
            p=s.pos(); s.step(v if p[1]+p[2]<x+y else u); s.pos()==p and s.step(v if p[1]+p[2]<x+y else u)
            if s.pos()==p: break
        for _ in range(6):
            s.step(D)
            if s.pos()[0]!=a: break
        s.n.run(60)


if __name__ == "__main__":
    k = sys.argv[1]; g = G(k); n = g.n; o = ".cache/poke%s/" % k; os.makedirs(o, exist_ok=True); n.run(1200)
    for _ in range(5): n.press("start", 4, 70)
    for _ in range(150): n.press("a", 4, 50)
    for _ in range(6): n.press("b", 4, 30)
    g.party([(156, 26, [33, 43, 108, 52], 0), (25, 16, [84, 45, 86], 0), (16, 9, [33, 28], 0xAD)]); s = n.save_state()
    g.hop((10, 4), "n"); g.save(o + "ecru.st"); print(g.pos())
    for _ in range(3): g.step("down")
    n.run(60); g.save(o + "r37.st"); print(g.pos())
    gr = g.grid(); c = [(x, y) for y, x in zip(*np.nonzero(gr == 0x18))]; c.sort(key=lambda q: abs(q[0] - g.pos()[1]) + abs(q[1] - g.pos()[2])); BTL = 0xD25E if k == "crystal" else 0xD108
    for q in c[:5]:
        if g.walk(*q): break
    for i in range(400):
        n.hold("left" if i // 2 % 2 else "right"); n.run(16)
        if g.b(BTL): break
    n.pad = 0; n.run(500)
    for _ in range(5): n.press("b", 4, 60)
    g.save(o + "btl.st"); print("戦い", g.b(BTL))
    for frm, x, y, f in (((26, 3), 29, 4, "pc"), ((10, 1), 6, 80, "cave")):
        n.load_state(s); n.run(2); g.place(frm, x, y); g.step("up"); n.run(210); g.save(o + f + ".st"); print(f, g.pos())
        if f == "pc": g.step("down"); n.run(150); g.save(o + "cherry.st")
