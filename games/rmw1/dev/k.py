"""python3 k.py game "操作列" out.png [--load st] [--save st]；操作：btn:frames w:n shot poke:ADDR=VAL"""
import sys,os,pickle; sys.path.insert(0,"tools")
from nesrun import Nes; import numpy as np; from PIL import Image
def go(n,ops,shots=None):
    for op in ops.split():
        k,_,v=op.partition(":")
        if k=="w": n.pad=0; n.run(int(v))
        elif k=="shot": shots.append(n.frame.copy())
        elif k=="poke": a,b=v.split("="); n.poke(int(a,16),int(b,16))
        else: n.hold(*k.split("+")); n.run(int(v)); n.pad=0; n.run(2)
def sheet(shots,out,cols=6):
    h,w=shots[0].shape[:2]
    while len(shots)%cols: shots.append(np.zeros_like(shots[0]))
    a=np.vstack([np.hstack(shots[i:i+cols]) for i in range(0,len(shots),cols)]); im=Image.fromarray(a); im.resize((im.width*3//2,im.height*3//2),0).save(out)
if __name__=="__main__":
    a=sys.argv; n=Nes(game=a[1]); c=".cache/%s/"%a[1]
    if "--load" in a: n.load_state(pickle.load(open(c+a[a.index("--load")+1]+".st","rb")))
    s=[]; go(n,a[2],s); s and sheet(s,a[3])
    if "--save" in a: pickle.dump(n.save_state(),open(c+a[a.index("--save")+1]+".st","wb"))
