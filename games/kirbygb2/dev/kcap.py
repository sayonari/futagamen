# 物の絵（スプライトの並びと絵の中身）を集める： kcap.py 名 部屋 sx sy x y dx 待ち 半幅 半高
import sys,json; from kgo import *
nm_,R,sx,sy,x,y,dx,w,hw,hh=sys.argv[1],*[int(q) for q in sys.argv[2:11]]
if R>=0:
    d=kb.room(R); X,Y=sx*256+x,sy*256+y; bx=max(d["lim"][0]+1,min((X+dx)//16,d["w"]*16-2)); by=max(1,min((Y-8)//16+1,d["h"]*16-1)); n=enter(R,bx,by,w)
else:
    from nesrun import Nes; n=Nes(game="kirbygb2"); n.load_state(pickle.load(open(".cache/kirbygb2/an%d.st"%sx,"rb"))); n.run(w)
G=lambda a:int(n.peek(a)[0])|int(n.peek(a+1)[0])<<8
if R>=0:
    # 物の頁から今の位置をもらう
    idx=[j for j,q in enumerate(kb.objs(d)[2]) if q[:4]==(sx,sy,x,y)][0]; pg=[h for h in range(0xA8,0xB3) if n.peek(h*256)[0]!=255 and n.peek(h*256+0x49)[0]==idx]
    cx,cy=(G(pg[0]*256+4)-G(0xDB51),G(pg[0]*256+7)-G(0xDB53)) if pg else (X-G(0xDB51),Y-G(0xDB53))
else: cx,cy=G(0xA004)-G(0xDB51),G(0xA007)-G(0xDB53)
v=n.vram.tobytes(); o=n.oam.reshape(-1,4); ob=[int(q) for q in n.peek(0xFF48,2)]; E=[]
for Y_,X_,t,f in o.tolist():
    a,b=X_-8,Y_-16
    if 0<Y_<160 and 0<X_<168 and abs(a+4-cx)<=hw and abs(b+8-cy)<=hh:
        t&=0xFE
        for k in (0,1): E.append((a,b+8*(k^(f>>6&1)),v[(t+k)*16:(t+k)*16+16].hex(),f>>5&3,ob[f>>4&1]))
json.dump(E,open(".cache/kirbygb2/kr/c_%s.json"%nm_,"w")); print(nm_,"中心",cx,cy,len(E),"OBP",["%02X"%q for q in ob])
f=n.frame.copy(); from PIL import Image; Image.fromarray(f).save(".cache/kirbygb2/kr/cf_%s.png"%nm_)
