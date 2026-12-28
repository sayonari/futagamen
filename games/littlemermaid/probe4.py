import sys; sys.path.insert(0,"games/littlemermaid"); from gl import *
nes=nes_at("play"); st=nes.save_state()
def run():
    nes.poke(0x2f,1); nes.run(70); return nes.frame[120:215,90:180].copy()
base=run(); out=[]
for a in list(range(0,0x100))+list(range(0x500,0x600))+list(range(0x300,0x500))+list(range(0x600,0x800)):
    nes.load_state(st)
    if nes.ram[a]!=0 or a==0x2f: continue
    nes.poke(a,2); b=run(); d=(b!=base).any(axis=-1)
    if d.sum():
        ys,xs=np.nonzero(d); print("%03X:%d y%d-%d"%(a,d.sum(),ys.min()+120,ys.max()+120),flush=True)
