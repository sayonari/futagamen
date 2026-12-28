import sys; sys.path.insert(0,"games/littlemermaid"); from gl import *
lo,hi=int(sys.argv[1],16),int(sys.argv[2],16)
nes=nes_at("play"); st=nes.save_state()
def run():
    nes.hold("start"); nes.run(5); nes.pad=0; nes.run(70); return nes.frame[30:60,20:256].copy()
base=run(); out=[]
for a in range(lo,hi):
    nes.load_state(st)
    if nes.ram[a]!=0: continue
    nes.poke(a,1); b=run(); d=(b!=base).any(axis=-1)
    if d.sum():
        ys,xs=np.nonzero(d); out.append("%03X:%d x%d-%d"%(a,d.sum(),xs.min(),xs.max()))
print(out[:40])
