import sys,os,pickle; sys.path.insert(0,"tools"); S=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,S)
import kb,numpy as np; from PIL import Image
def patched(R,x,y,path):
    r=bytearray(kb.r); d=kb.room(11); o=d["dp"]
    while not (r[o]==10 and r[o+1]==11): o+=1
    assert r[o+2]==0x40; r[o+4]=R; r[o+5]=x; r[o+6]=y; open(path,"wb").write(r)
if __name__=="__main__":
    k,R,sx,sy,x,y=[int(q) for q in sys.argv[1:7]]; d=kb.room(R); X,Y=sx*256+x,sy*256+y
    bx=max(d["lim"][0]+1,min(X//16-1,d["w"]*16-2)); by=max(1,min(Y//16,d["h"]*16-1)); p=".cache/kirbygb2/kr/t%d.gb"%k; patched(R,bx,by,p)
    from nesrun import Nes
    n=Nes(rom=p); n.load_state(pickle.load(open(".cache/kirbygb2/door.st","rb"))); n.hold("up"); n.run(3); n.pad=0; n.run(int(sys.argv[7]) if len(sys.argv)>7 else 150)
    out=[]
    for t in range(3):
        n.run(14); G=lambda a:int(n.peek(a)[0])|int(n.peek(a+1)[0])<<8; cx=G(0xDB51); cy=G(0xDB53); f=n.frame; a=np.full((64,64,3),90,np.uint8)
        for j in range(64):
            for i in range(64):
                u,v=X-cx-32+i,Y-cy-40+j
                if 0<=u<160 and 0<=v<128: a[j,i]=f[v,u]
        out.append(a)
    Image.fromarray(np.hstack(out)).save(".cache/kirbygb2/kr/i%d.png"%k); Image.fromarray(f).save(".cache/kirbygb2/kr/f%d.png"%k); os.remove(p); print(k,R,n.peek(0xDB57)[0],"cam",cx,cy,"obj",X,Y)
