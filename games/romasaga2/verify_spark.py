"""ひらめきの見込みの確かめ： python3 games/romasaga2/verify_spark.py <敵の技Lv> <当たりの数>   （前もって states.py）
  手元の ROM の写し（.cache の中だけ）に記録の手順を差し込み，ゲームが見込みを引くたびに（見込み，難しさ，乱数）を残して，実際の割合を数える"""
import sys, os, random, collections
R0=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path.insert(0,R0+"/tools")
b=bytearray(open(R0+"/roms/romasaga2.smc","rb").read()[512:])
# 空きを探す（C2 の中の 00 か FF の連続）
best=None
for v in (0xFF,0):
    i=0x20000
    while i<0x30000:
        j=i
        while j<0x30000 and b[j]==v: j+=1
        if j-i>=64 and (best is None or j-i>best[1]): best=(i,j-i)
        i=max(j,i+1)
print("空き",hex(0xC00000+best[0]),best[1]); F=best[0]+4; fo=F&0xFFFF
P=0x7FFF00; L=0x7FFD00
l=lambda a: bytes((a&255,a>>8&255,a>>16))
code=bytes.fromhex("2018EE DA C220 AF".replace(" ",""))+l(P)+bytes.fromhex("AAE220 A571 9F".replace(" ",""))+l(L)+bytes.fromhex("E8A5709F")+l(L)+bytes.fromhex("E8A5A09F")+l(L)+bytes.fromhex("E8C2208A8F")+l(P)+bytes.fromhex("E220FA60")
assert b[0x2CAC1:0x2CAC4]==bytes.fromhex("2018EE"); b[F:F+len(code)]=code; b[0x2CAC1:0x2CAC4]=bytes((0x20,fo&255,fo>>8))
rp=R0+"/.cache/romasaga2/hook.sfc"; open(rp,"wb").write(b)
from nesrun import Nes
import pickle
n=Nes(rom=rp); n.load_state(pickle.load(open(R0+"/.cache/romasaga2/b_mid.st","rb"))); n.run(60)
pk=lambda a,c: bytes(int(x) for x in n.peek(a,c))
print("記録の場所は空いているか", pk(L,256).count(0), pk(P,2).hex())
LV=int(sys.argv[1]); N=int(sys.argv[2]); rolls=collections.Counter(); hit=collections.Counter(); use=0
def w(a,s):
    for i,v in enumerate(s): n.poke(a+i,v)
def fix():
    for i in range(5):
        q=0x7EAA00+i*256; n.poke(q+0x67,11); w(q+0x3D,[255]*8); n.poke(q+0x3C,0); w(q+14,(0xE7,3,0xE7,3)); w(q+0x4D,(2,255,255,255)); n.poke(q+18,20)
    for i in range(10):
        q=0x7EA000+i*256
        if pk(q,2)!=b"\xff\xff" and pk(q+1,1)[0]&0x40: w(q+14,(0x60,0xEA,0x60,0xEA)); w(q+24,[LV]*5)
base=pk(0x7EF741,32); fix(); w(P,(0,0)); got=collections.Counter(); k=0; seq=collections.Counter(); last=None
while sum(hit.values())<N and k<60000:
    n.press("a",3,5); k+=1
    if k%7==0: n.poke(0x7E001F,random.randrange(256))
    c=int.from_bytes(pk(P,2),"little")
    if c:
        g=pk(L,c)
        for i in range(0,c,3):
            o,d,r=g[i:i+3]; rolls[(d,o)]+=1; hit[(d,o)]+=o>=r
        w(P,(0,0))
    q=pk(0x7EF741,32)
    if q!=base:
        for t in range(256):
            if (q[t>>3]^base[t>>3])&0x80>>(t&7): got[t]+=1
        w(0x7EF741,base); fix()
    elif k%20==0: fix()
    if pk(0x7E0222,1)[0]==0xC0: n.load_state(pickle.load(open(R0+"/.cache/romasaga2/b_mid.st","rb"))); n.run(60); fix(); w(P,(0,0))
print("押した",k); 
for (d,o),c in sorted(rolls.items()): print("難%d 見込み%d/255（%.3f） 引いた%d 当たり%d 実測%.3f"%(d,o,o/255,c,hit[(d,o)],hit[(d,o)]/c))
print("印が立った技",{("%02X"%t):v for t,v in got.items()})
