"""python3 boot.py v : 全部の面に入り，VRAMなどを .cache/rmwV/st<N>.st に"""
import sys,os,pickle; sys.path.insert(0,"tools"); sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from nesrun import Nes; import numpy as np; from k import go,sheet
v=int(sys.argv[1]); n=Nes(game="rmw%d"%v); C=".cache/rmw%d/"%v
VAR={2:0xCF0A,1:0xDF8C,3:0xDF08,4:0xDF0A,5:0xDF0A}[v]; HP={2:0xCFD0,1:0xDFA3,3:0xDE9C,4:0xDEAE,5:0xDE9E}[v]
PRE={2:"w:700 start:5 w:120",1:"w:700 start:5 w:60 start:5 w:90",3:"w:700 start:5 w:60 start:5 w:90",4:"w:700 start:5 w:60 "+"a:5 w:40 "*40+"start:5 w:60",5:"w:700 start:5 w:60 "+"a:5 w:40 "*40+"start:5 w:60"}[v]
go(n,PRE); sel=n.save_state(); pickle.dump(sel,open(C+"sel.st","wb")); shots=[n.frame.copy()]
want=[int(x) for x in sys.argv[2].split(",")]
for s in want:
    n.load_state(sel); 
    for k in range(900):
        n.pad=0
        if k%60<5: n.hold("a")
        if k<760: n.poke(VAR,s)
        n.run(1)
    n.pad=0; n.run(60); shots.append(n.frame.copy()); pickle.dump(n.save_state(),open(C+"st%d.st"%s,"wb")); print(s,"var",n.peek(VAR)[0],flush=True)
sheet(shots,".cache/rmw%d/boot.png"%v,5)
