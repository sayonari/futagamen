import sys,subprocess,os; S=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,S); import kb
from concurrent.futures import ThreadPoolExecutor
F={}
for i in range(178):
    if i in (11,24,40,60,91,128,177): continue
    for j,(sx,sy,x,y,k) in enumerate(kb.objs(kb.room(i))[2]): F.setdefault(k,[]).append((i,sx,sy,x,y,j))
def go(k):
    o=""
    for c in F[k][:4]:
        q=subprocess.run([sys.executable,S+"/kabil.py",str(k)]+[str(z) for z in c],capture_output=True,text=True); o=q.stdout.strip() or "%d 誤 "%k+q.stderr[-150:]
        L=globals().setdefault("LL",{}); L.setdefault(k,[]).append(o.split(" ",1)[-1])
    o="%d %s"%(k," / ".join(LL.get(k,[])))
    return o
W=[int(q) for q in sys.argv[1].split(",")] if len(sys.argv)>1 else sorted(F)
with ThreadPoolExecutor(3) as e:
    for l in e.map(go,W): print(l,flush=True)
