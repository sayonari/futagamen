"""各面のVRAMの背景の絵(8800-97FF)が，ROMのどこから来たか（連続する固まり）"""
import sys,os,pickle; sys.path.insert(0,"tools")
from nesrun import Nes
v=int(sys.argv[1]); n=Nes(game="rmw%d"%v); rom=bytes(n.romdata)
def runs(vr,lo,hi):
    out=[]; i=lo; miss=[]
    while i<hi:
        t=vr[i*16:i*16+16]; 
        if len(set(t))==1: i+=1; continue
        best=(0,-1); p=rom.find(t)
        while p>=0:
            k=1
            while i+k<hi and vr[(i+k)*16:(i+k)*16+16]==rom[p+k*16:p+k*16+16]: k+=1
            if k>best[0]: best=(k,p)
            p=rom.find(t,p+1)
        if best[0]: out.append((i,best[0],best[1])); i+=best[0]
        else: miss.append(i); i+=1
    return out,miss
if __name__=="__main__":
    for s in sys.argv[2].split(","):
        n.load_state(pickle.load(open(".cache/rmw%d/st%s.st"%(v,s),"rb"))); vr=n.vram.tobytes(); o,m=runs(vr,0x80,0x180)
        print(s,"LCDC %02X BGP %02X"%(n.peek(0xFF40)[0],n.peek(0xFF47)[0]),[("%02X+%d<%05X"%x) for x in o],"無い",len(m),[("%X"%x) for x in m[:12]])
