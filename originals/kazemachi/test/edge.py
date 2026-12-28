"""帯の境のにじみ：左右の端で，上下の行と似ていない 1 行の線が出たコマを数える：python3 test/edge.py 面(0=題名) [ROM]．絵の形で必ず数えられる行もあるので，直す前と後を比べて使う"""
from drive import *
import collections, sys; ST = int(sys.argv[1])
n=Nes(rom=sys.argv[2] if len(sys.argv) > 2 else R + '/dist/kazemachi.nes'); n.run(200); n.poke(0x6A8,ST) if ST else 0; n.run(200)
if ST: n.press('start',4,120)
L=collections.Counter(); Rr=collections.Counter()
B=(24,64,80,96,128,144,208,224)
def odd(f,y,xs):   # 上下どちらの行とも似ていない画素の数
    a,b,c=f[y-1,xs],f[y,xs],f[y+1,xs]; return ((np.abs(a-b).sum(1)>60)&(np.abs(c-b).sum(1)>60)).sum()
for k in range(500):
    n.run(1); f=n.frame.astype(int)
    for y0 in B:
        for y in (y0-1,y0,y0+1):
            if odd(f,y,slice(0,16))>=6: L[y]+=1
            if odd(f,y,slice(232,256))>=7: Rr[y]+=1
print('面', ST, 'L',dict(L),'R',dict(Rr))
