import sys; from kgo import *
k,R,sx,sy,x,y,idx=[int(q) for q in sys.argv[1:8]]; d=kb.room(R); X,Y=sx*256+x,sy*256+y
P=lambda a,v:n.poke(a if a>=0xC000 else 0x04000000+a-0xA000,v&255); G=lambda a:int(n.peek(a)[0])|int(n.peek(a+1)[0])<<8
res="無"
for dx in (-40,40,-72):
    bx=max(d["lim"][0]+1,min((X+dx)//16,d["w"]*16-2)); by=max(1,min((Y-8)//16+1,d["h"]*16-1))
    n=enter(R,bx,by,60) if dx==-40 else n
    if dx!=-40: continue
    for t in range(900):
        P(0xA04C,12); n.pad=0; n.hold('b') if t%120>14 else 0; n.run(1)
        if n.peek(0xA051)[0]==1: res='頬 %02X %02X'%(n.peek(0xA058)[0],n.peek(0xA059)[0]) ; break
        if n.peek(0xA059)[0]>=1: res="得 %02X %02X"%(n.peek(0xA058)[0],n.peek(0xA05A)[0]); break
        if t%120>14:
            kx,ky=G(0xA004),G(0xA007); face=-1 if n.peek(0xA045)[0]&128 else 1
            for h in range(0xA8,0xB3):
                b=n.peek(h*256,0x50)
                D=30+(t//120%3)*6
                if b[0]!=0xFF and b[0x49]!=idx and b[0x49]!=0xFF: P(h*256+7,ky+400); P(h*256+8,(ky+400)>>8)
                if b[0]!=0xFF and b[0x49]==idx and t%120 in (40,41): P(h*256+4,kx+D*face); P(h*256+5,(kx+D*face)>>8); P(h*256+7,ky-2); P(h*256+8,(ky-2)>>8)
print(k,res)
