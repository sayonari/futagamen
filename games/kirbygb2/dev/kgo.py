# 使い方 kgo.py 部屋 x y "操作" out.png [状態名]  … 扉の行き先を変えた写しで部屋に入り，操作し，RAM の変化を見る
import sys,os,pickle; sys.path.insert(0,"tools"); S=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,S)
import kb,kid,numpy as np; from k import sheet
def enter(R,x,y,w=150):
    p=".cache/kirbygb2/kr/g%d.gb"%os.getpid(); kid.patched(R,x,y,p); from nesrun import Nes
    n=Nes(rom=p); n.load_state(pickle.load(open(".cache/kirbygb2/door.st","rb"))); n.hold("up"); n.run(3); n.pad=0; n.run(w); os.remove(p); return n
def ram(n): return bytes(int(q) for q in n.peek(0xA000,0x2000))+bytes(int(q) for q in n.peek(0xC000,0x2000))
def nm(i): return 0xA000+i if i<0x2000 else 0xC000+i-0x2000
def do(n,ops,sh,D):
    for t in ops.split():
        k,_,v=t.partition(":")
        if k=="shot": sh.append(n.frame.copy()); D.append(ram(n)); continue
        if "=" in t: a,v=t.split("="); a=int(a,16); n.poke(a if a>=0xC000 else 0x04000000+a-0xA000,int(v,16)); continue
        v=int(v or 1)
        if k!="w": n.hold(*k.split("+"))
        n.run(v); n.pad=0
if __name__=="__main__":
    n=enter(*[int(q) for q in sys.argv[1:4]]); sh=[];D=[]; do(n,"shot "+sys.argv[4]+" shot",sh,D); sheet(sh,sys.argv[5],min(6,len(sh)))
    if len(sys.argv)>6: pickle.dump(n.save_state(),open(".cache/kirbygb2/%s.st"%sys.argv[6],"wb"))
    d=[i for i in range(0x4000) if D[0][i]!=D[-1][i] and (0x50<=i<0x100 or 0x3B00<=i<0x4000)]; print(" ".join("%04X:%02X>%02X"%(nm(i),D[0][i],D[-1][i]) for i in d))
