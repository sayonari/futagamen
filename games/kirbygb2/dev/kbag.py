import sys; from kgo import *; from PIL import Image
# ボスを星に替えた ROM で袋の下に入り，袋を落とす／たたく
R,bx,by,bag=[int(q) for q in sys.argv[1:5]]; sh=[]
n=enter(R,bx,by,120); P=lambda a,v:n.poke(a if a>=0xC000 else 0x04000000+a-0xA000,v&255)
for t in range(1500):
    P(0xA04C,12)
    for h in range(0xA8,0xB3):
        b=n.peek(h*256,0x50)
        if b[0] in (38,57):
            P(h*256+0x4C,1)
            if t%60==30: [P(h*256+q,int(n.peek(0xA000+q)[0])) for q in (4,5,7,8)]
    n.pad=0
    bagp=[h for h in range(0xA8,0xB3) if n.peek(h*256)[0]==30]
    if bagp and not any(n.peek(h*256)[0]in (38,57) for h in range(0xA8,0xB3)):
        G=lambda a:int(n.peek(a)[0])|int(n.peek(a+1)[0])<<8
        P(0xA004,G(bagp[0]*256+4)); P(0xA005,G(bagp[0]*256+4)>>8); P(0xA007,G(bagp[0]*256+7)); P(0xA008,G(bagp[0]*256+7)>>8)
    if n.peek(0xA071)[0]:
        n.run(120); sh.append(n.frame.copy()); print("仲間",n.peek(0xA071)[0]); pickle.dump(n.save_state(),open(".cache/kirbygb2/an%d.st"%n.peek(0xA071)[0],"wb")); break
    n.hold("b") if (t//50)%2 else 0; n.run(1)
    if t%500==499: sh.append(n.frame.copy()); print(t,[(int(n.peek(h*256)[0]),n.peek(h*256+0x40,0x10).tobytes().hex()) for h in range(0xA8,0xB3) if n.peek(h*256)[0]!=255],n.peek(0xA071)[0])
sheet(sh,sys.argv[5],5)
