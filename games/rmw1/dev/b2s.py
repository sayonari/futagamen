import sys,os,pickle; sys.path.insert(0,"tools"); sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from nesrun import Nes; import numpy as np; from spr import clusters
n=Nes(game="rmw2"); C=".cache/rmw2/"; sel=pickle.load(open(C+"sel.st","rb"))
for s,last in ((0,22),(1,23),(2,23),(3,24),(4,24),(7,23)):
    n.load_state(sel)
    for k in range(700):
        n.pad=0
        if k%60<5: n.hold("a")
        if k<560: n.poke(0xCF0A,s); n.poke(0xCF0B,last-1)
        n.run(1)
    best=None
    for k in range(700):
        n.poke(0xCFD0,0x98); n.pad=0
        if k<240: n.hold("right")
        n.run(1)
        ks=[int(n.peek(0xCD00+16*i)[0])&0x7F for i in range(6)]
        if any(0x68<=q<=0x6F for q in ks) and k%5==0:
            cs,H=clusters(n); cs=[c for c in cs if len(c)>=6]
            if len(cs)==2 and len(cs[1])>=8 and k>260: best=k; pickle.dump(n.save_state(),open(C+"boss%d.st"%s,"wb")); break
    print(s,best)
