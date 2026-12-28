import sys; sys.path.insert(0,"games/littlemermaid"); from gl import *
mode=sys.argv[1]
nes=nes_at()
if mode=="score":
    nes=nes_at("play"); st=nes.save_state()
    def run():
        nes.hold("start"); nes.run(5); nes.pad=0; nes.run(70); return nes.frame[30:60,20:256].copy()
else:
    seq(nes,"w:200 start:5 w:120 start:5 w:120"); st=nes.save_state(); save(nes,"precard")
    def run():
        nes.hold("start"); nes.run(5); nes.pad=0; nes.run(100); return nes.frame[80:140,60:200].copy()
base=run(); out=[]
for a in range(0,0x100):
    nes.load_state(st)
    if nes.ram[a]!=0: continue
    nes.poke(a,1); b=run(); d=(b!=base).any(axis=-1)
    if d.sum():
        ys,xs=np.nonzero(d); out.append("%02X:%d x%d-%d"%(a,d.sum(),xs.min(),xs.max()))
print(mode,out[:30])
