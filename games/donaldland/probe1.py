import sys; sys.path.insert(0,"games/donaldland"); from gl import *
nes=nes_at("after"); nes.poke(0xea,2); nes.poke(0xeb,0); nes.run(386); save(nes,"preready"); st=nes.save_state()
def run(): nes.run(40); return nes.frame[56:80,40:220].copy()
base=run(); print("基準に文字あり", int((base>100).any(axis=-1).sum()),flush=True)
for a in list(range(0,0x100))+list(range(0x600,0x700))+list(range(0x300,0x600))+list(range(0x700,0x800)):
    nes.load_state(st)
    if nes.ram[a]!=0: continue
    nes.poke(a,1); b=run(); d=int((b!=base).any(axis=-1).sum())
    if d: print("%03X:%d"%(a,d),flush=True)
