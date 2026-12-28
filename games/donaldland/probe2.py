import sys; sys.path.insert(0,"games/donaldland"); from gl import *
nes=nes_at("after"); nes.poke(0xea,2); nes.poke(0xeb,0); nes.run(150); st=nes.save_state()
H=np.load(C+"/timeout.npy"); R=np.load(C+"/run.npy")
cand=[a for a in list(range(0x100))+list(range(0x600,0x700)) if (R[:,a]==R[0,a]).all() and (H[:,a]==R[0,a]).all() and R[0,a]<4]
print("候補",len(cand),flush=True)
def run(): nes.run(290); return nes.frame[56:80,40:220].copy()
base=run()
for a in cand:
    nes.load_state(st); v=int(nes.ram[a]); nes.poke(a,v+1); b=run(); d=int((b!=base).any(axis=-1).sum())
    if d: print("%03X(%02X):%d"%(a,v,d),flush=True)
