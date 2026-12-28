import sys; sys.path.insert(0,"games/hellokitty"); from gl import *
nes=nes_at("ground"); nes.hold("left"); nes.run(668); save(nes,"predeath"); st=nes.save_state()
D=np.load(C+"/death.npy"); R=np.load(C+"/run.npy")
cand=[a for a in range(0x800) if (R[:,a]==R[0,a]).all() and (D[:,a]==R[0,a]).all() and (a<0x100 or a>=0x300)]
print("候補",len(cand),flush=True)
def run(): nes.hold("left"); nes.run(140); return nes.frame.copy()
base=run()
for a in cand:
    nes.load_state(st); v=int(nes.ram[a]); nes.poke(a,(v+1)&255); b=run(); d=int((b!=base).any(axis=-1).sum())
    if d>2000: print("%03X(%02X):%d"%(a,v,d),flush=True)
