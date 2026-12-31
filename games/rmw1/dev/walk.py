"""python3 walk.py v stages out.png : 出口へ位置を書いて部屋を順に回り，並びと絵を照合"""
import sys,os,pickle; sys.path.insert(0,"tools"); sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from nesrun import Nes; import numpy as np; from k import sheet; from rooms2 import *; from rooms2 import walk as rw
V={1:dict(room=0xD887,x=0xD80D,y=0xD824,hp=0xDFA3,cx=0xD80F),3:dict(room=0xD7B9,x=0xD70D,y=0xD724,hp=0xDE9C,cx=0xD70F),4:dict(room=0xD7BB,x=0xD70D,y=0xD726,hp=0xDEAE,cx=0xD70F),5:dict(room=0xD7FD,x=0xD70D,y=0xD725,hp=0xDE9E,cx=0xD70F)}
if __name__=="__main__":
    v=int(sys.argv[1]); A=V[v]; n=Nes(game="rmw%d"%v); shots=[]; w16=lambda a:int(n.peek(a)[0])|int(n.peek(a+1)[0])<<8
    for s in [int(x) for x in sys.argv[2].split(",")]:
        n.load_state(pickle.load(open(".cache/rmw%d/st%d.st"%(v,s),"rb"))); n.run(2); bank,m,hd,g,q=stages(v)[s-1]; cs,_=cps(v,m,hd); quad=cs[0]["quad"]; base=n.vram[0x1000:0x1800].copy(); seen=[]; bad=0
        for step in range(60):
            p=w16(A["room"]); d=room(v,m,p); n.poke(A["hp"],0x98)
            # 照合：BG の並びと部屋の並び
            vr=n.vram; mp=vr[0x1800:0x1C00].reshape(32,32); best=(0,0,0)
            exp=np.array([[ [m.b(quad+1+m.b(d["map"]+2+j*d["w"]+i)*4+k) for k in range(4)] for i in range(d["w"])] for j in range(8)],np.uint8)
            full=np.zeros((16,d["w"]*2),np.uint8); full[0::2,0::2]=exp[:,:,0]; full[1::2,0::2]=exp[:,:,1]; full[0::2,1::2]=exp[:,:,2]; full[1::2,1::2]=exp[:,:,3]
            sc=0
            for ox in range(0,32,2):
                for off in range(0,max(1,d["w"]*2-19),2):
                    for yy in (0,16):
                        a=mp[yy:yy+16][:, (np.arange(20)+ox)%32]; e=(a==full[:,off:off+20]).mean(); 
                        if e>sc: sc=e; wh=(ox,off,yy)
            nb=n.vram[0x1000:0x1800]; df=(nb!=base).reshape(-1,16).any(1).sum()
            seen.append(p); ex=[e for e in d['ex'] if e[3] not in seen]; e=[e for e in ex if e[2]&2] or ex
            print("st%d room %04X id%d %dx%d 一致 %.2f 絵の変化 %d X %d Y %d"%(s,p,d["id"]&63,d["w"],d["h"],sc,df,w16(A["x"]),n.peek(A["y"])[0]),flush=True)
            if not e: break
            a,x,f,to=e[0]; X=x*16+((a>>4)*8 if not f&1 else 8); Y=(a&15)*16+8 if not f&1 else (a&15)*16+(a>>4)*8
            ok=False
            tr=0
            for t in range(900):
                up=not f&1 and not f&2
                if t%90==0:
                    tr+=1; yy=(a&15)*16+(20+8*(tr%3) if up else 8) if not f&1 else (a&15)*16+(a>>4)*8-(tr%3)*6
                    n.poke(A["x"],X&255); n.poke(A["x"]+1,X>>8); n.poke(A["y"],yy&255)
                if t%9==0: n.poke(A["hp"],0x98)
                n.pad=0
                if f&1: n.hold("right" if f&2 else "left")
                elif up: n.hold("up")
                n.run(1)
                if w16(A["room"])!=p: ok=True; break
            n.pad=0
            if not ok: print("  出られない",a,x,f); break
            n.run(110)
            if w16(A["room"])==p:
                bad=bad+1
                if bad>4: print("  進まない"); break
            else: bad=0
        n.run(200); shots.append(n.frame.copy()); pickle.dump(n.save_state(),open(".cache/rmw%d/boss%d.st"%(v,s),"wb"))
    sheet(shots,sys.argv[3],5)
