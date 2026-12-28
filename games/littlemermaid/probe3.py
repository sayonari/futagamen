import sys,time; sys.path.insert(0,"games/littlemermaid"); from gl import *
nes=nes_at("prehit"); nes.poke(0xb1,1); nes.hold("right"); nes.run(12); nes.pad=0; st=nes.save_state()
H=np.load(C+"/right.npy"); D=np.load(C+"/death.npy")
const=[a for a in range(0x100) if len(set(H[::50,a]))==1 and D[5,a]==D[699,a]]
print("候補",len(const),flush=True)
t=time.time(); nes.run(260); base=nes.frame.copy(); print("260コマ %.1f秒"%(time.time()-t),flush=True)
out=[]
for a in const:
    nes.load_state(st); v=nes.ram[a]; nes.poke(a,1 if v==0 else (v+1)&255); nes.run(260)
    d=int((nes.frame!=base).any(axis=-1).sum())
    if d>3000: out.append("%02X(%02X):%d"%(a,v,d)); print(out[-1],flush=True)
