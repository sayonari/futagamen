"""掘り出し物 36＋ともしび 6 の絵．48x48 を図形で組み，光と影を付けて NES の色に落とす．上画面用は 16x16"""
import numpy as np, math
from pathlib import Path
from PIL import Image
from nespal import RGB
M=dict(leath=[0x0F,0x07,0x07,0x17,0x27],felt=[0x0F,0x0B,0x0C,0x1B,0x1C],paper=[0x17,0x27,0x37,0x37,0x30],velv=[0x0F,0x04,0x04,0x14,0x24],dark=[0x0F,0x0F,0x0F,0x0C,0x1C],gold=[0x07,0x17,0x27,0x37,0x30],brass=[0x08,0x17,0x27,0x38,0x30],iron=[0x0F,0x00,0x10,0x3D,0x30],bone=[0x07,0x17,0x36,0x37,0x30],amber=[0x06,0x16,0x26,0x27,0x37],
 blue=[0x02,0x12,0x21,0x31,0x30],cyan=[0x0C,0x1C,0x2C,0x3C,0x30],green=[0x0B,0x1A,0x2A,0x39,0x30],red=[0x06,0x05,0x16,0x26,0x36],purp=[0x04,0x13,0x23,0x33,0x30],stone=[0x0F,0x08,0x00,0x10,0x3D],
 wood=[0x0F,0x07,0x17,0x27,0x37],pearl=[0x00,0x10,0x35,0x3D,0x30],black=[0x0F,0x0F,0x01,0x02,0x31],rust=[0x06,0x07,0x17,0x16,0x26],moss=[0x0F,0x0B,0x1B,0x2B,0x3B],sand=[0x18,0x28,0x38,0x37,0x30],glow=[0x1B,0x2B,0x3B,0x3A,0x30],fire=[0x06,0x16,0x27,0x28,0x30])
MN=list(M);BAY=np.array([[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]])/16
N=48;YY,XX=np.mgrid[0:N,0:N]
class C:
    def __init__(s,w=48,h=48):s.Y,s.X=np.mgrid[0:h,0:w];s.sh=(h,w);s.m=np.full(s.sh,-1);s.s=np.zeros(s.sh)
    def put(s,mask,m,sh):
        s.m[mask]=MN.index(m) if m else -1;s.s[mask]=np.broadcast_to(sh,s.sh)[mask]
    def e(s,cx,cy,rx,ry,m,lo=.12,hi=1.05,cut=None):
        u,v=(s.X-cx)/rx,(s.Y-cy)/ry;r=u*u+v*v;k=r<=1
        if cut is not None:k&=cut
        z=np.sqrt(np.clip(1-r,0,1));l=np.clip(-.5*u-.62*v+.6*z,0,1);s.put(k,m,lo+(hi-lo)*l)
    def p(s,pts,m,a=.6,b=None,ax=(1,1)):
        pts=[(float(x),float(y)) for x,y in pts];k=np.zeros(s.sh,bool);j=len(pts)-1
        for i in range(len(pts)):
            (x0,y0),(x1,y1)=pts[i],pts[j];c=((y0>s.Y)!=(y1>s.Y))&(s.X<(x1-x0)*(s.Y-y0)/((y1-y0) or 1e-9)+x0);k^=c;j=i
        if b is None:sh=a
        else:
            t=s.X*ax[0]+s.Y*ax[1];q=t[k] if k.any() else np.array([0,1]);sh=a+(b-a)*(t-q.min())/max(1e-6,q.max()-q.min())
        s.put(k,m,sh)
    def r(s,x0,y0,x1,y1,m,a=.6,b=None,ax=(1,1)):s.p([(x0-.5,y0-.5),(x1+.5,y0-.5),(x1+.5,y1+.5),(x0-.5,y1+.5)],m,a,b,ax)
    def l(s,x0,y0,x1,y1,w,m,lo=.2,hi=1):
        dx,dy=x1-x0,y1-y0;L=math.hypot(dx,dy) or 1;t=np.clip(((s.X-x0)*dx+(s.Y-y0)*dy)/L/L,0,1)
        px,py=s.X-(x0+t*dx),s.Y-(y0+t*dy);d=np.hypot(px,py);k=d<=w/2
        u=(-.5*px-.7*py)/(w/2);s.put(k,m,lo+(hi-lo)*np.clip(.55+.5*u,0,1))
    def ring(s,cx,cy,r1,r2,m,a0=-9,a1=9,ry=1):
        d=np.hypot(s.X-cx,(s.Y-cy)/ry);t=np.arctan2((s.Y-cy)/ry,s.X-cx);k=(d>=r1)&(d<=r2)&(t>=a0)&(t<=a1)
        c=(r1+r2)/2;h=(r2-r1)/2+.01;u=(d-c)/h;l=np.clip(.5-.45*(np.cos(t)*.6+np.sin(t)*.8)*u+.25*(1-u*u),0,1);s.put(k,m,l)
    def mul(s,mask,f):s.s[mask]*=f
    def out(s):
        a=np.full(s.sh,-1);k=s.m>=0
        for i,n in enumerate(MN):
            q=s.m==i
            if q.any():
                lv=np.clip(np.floor(s.s*4.6+(BAY[s.Y%4,s.X%4]-.5)*.9),0,4).astype(int);a[q]=np.array(M[n])[lv][q]
        o=np.zeros_like(k)
        o[:,1:]|=k[:,:-1];o[:,:-1]|=k[:,1:];o[1:]|=k[:-1];o[:-1]|=k[1:]
        a[o&~k]=0x0F;return a
D=[]
def item(f):D.append(f);return f
S,Co=math.sin,math.cos
def star(c,cx,cy,R,r,n,m,a=.9,b=.4,ph=-1.571):
    c.p([(cx+(R if i%2==0 else r)*Co(ph+i*math.pi/n),cy+(R if i%2==0 else r)*S(ph+i*math.pi/n)) for i in range(n*2)],m,a,b)
# 1 層 ----------------------------------------------------
@item
def shell(c):
    for i in range(9):
        t=math.pi*(1.12+i*.095*1.0);t=-math.pi+.25+i*(math.pi-.5)/8
        c.p([(24,41),(24+21*Co(t-.17),39+27*S(t-.17)*1.15),(24+22.5*Co(t),39+28.5*S(t)*1.15),(24+21*Co(t+.17),39+27*S(t+.17)*1.15)],'bone',.95 if i%2 else .7,.25,(0,1))
    c.e(24,40,8,4,'bone')
    for k in(10,17):c.mul((np.abs(np.hypot(XX-24,(YY-40)*.86)-k)<.7)&(c.m>=0),.6)
@item
def amber(c):
    c.e(24,25,18,20,'amber',.25,1.15);c.p([(14,12),(20,8),(17,18)],'amber',1.1)
    for y in(20,25,30):
        c.l(17,y+3,31,y-2,1.4,'wood',.1,.3);c.l(17,y-2,31,y+3,1.4,'wood',.1,.3)
    c.e(24,25,4,8,'wood',.1,.6);c.e(24,16,3,3,'wood',.1,.5)
@item
def bell(c):
    c.ring(24,8,2.5,5,'rust');c.p([(17,16),(31,16),(35,32),(40,38),(8,38),(13,32)],'rust',.95,.15,(1,.1));c.e(24,16,7.5,6,'rust')
    c.r(9,36,39,39,'brass',.9,.3,(1,0));c.e(24,42,4,4,'iron');c.l(14,27,34,27,1.5,'rust',.1,.3)
@item
def arrow(c):
    c.p([(24,2),(31,11),(37,24),(38,34),(31,33),(28,40),(29,46),(19,46),(20,40),(17,33),(10,34),(11,24),(17,11)],'stone',.95,.4,(1,.3))
    c.p([(24,2),(31,11),(37,24),(38,34),(31,33),(28,40),(29,46),(25,46),(23,20)],'stone',.55,.2)
    for x,y in((17,17),(13,25),(31,17),(18,30),(27,11),(21,9),(33,27),(26,36),(20,22)):c.p([(x,y),(x+5,y+1),(x+1,y+5)],'stone',1.05 if x<24 else .75)
    c.l(18,38,30,38,1.6,'red');c.l(18,41,30,41,1.6,'red')
@item
def acorn(c):
    c.e(24,30,12,15,'gold',.1,.95);c.e(24,17,15,9,'wood');c.l(24,10,26,3,3.5,'wood')
    for i in range(-3,4):
        for j in range(3):c.mul((np.hypot(XX-(24+i*4+j%2*2),YY-(14+j*3.4))<1.1)&(c.m==MN.index('wood')),.35)
@item
def top(c):
    c.l(24,4,24,14,4,'wood');c.p([(6,18),(42,18),(26,43),(22,43)],'red',.95,.15,(1,.2));c.e(24,17,18.5,5.5,'red',.4,1.1)
    c.ring(24,17,9,12,'gold',ry=.3);c.p([(12,27),(36,27),(33,32),(15,32)],'gold',.9,.3,(1,0));c.l(24,41,24,46,2.5,'iron')
# 2 層 ----------------------------------------------------
@item
def floatg(c):
    c.e(24,25,19,19,'cyan',.25,1.1);c.ring(24,25,18,20,'wood')
    for a in(-.9,0,.9):
        c.l(24+19*S(a-.5),25-19*Co(a-.5),24-19*S(a+.5),25+19*Co(a+.5),1.8,'wood',.3,.8);c.l(24+19*S(a+.5),25-19*Co(a+.5),24-19*S(a-.5),25+19*Co(a-.5),1.8,'wood',.3,.8)
    c.e(17,17,3.5,2.5,'cyan',1,1.2)
@item
def fishf(c):
    c.p([(5,10),(43,7),(45,38),(30,43),(4,40)],'stone',.85,.4)
    c.l(12,25,38,25,2,'bone',.7,1)
    for x in range(16,34,3):h=8-abs(x-22)*.42;c.l(x,25-h,x+2,25,1.3,'bone',.8,1);c.l(x,25+h,x+2,25,1.3,'bone',.8,1)
    c.p([(36,25),(43,17),(41,25),(43,33)],'bone',.9);c.e(12,25,6,6,'bone',.5,1);c.e(10.5,24,1.6,1.6,'black',0,.2)
@item
def jar(c):
    c.e(24,30,16,15,'blue');c.r(18,8,30,17,'blue',.9,.2,(1,0));c.e(24,8,9,3,'blue',.4,1);c.e(24,8,6,1.7,'black',0,.2)
    c.ring(9,22,4,6.5,'blue');c.ring(39,22,4,6.5,'blue')
    for i in range(8):c.p([(9+i*4,32),(11+i*4,27),(13+i*4,32)],'pearl',.95,.5,(1,0))
    c.l(9,24,39,24,1.5,'pearl',.6,1)
@item
def key(c):
    c.ring(24,12,4,9.5,'brass');c.l(24,20,24,43,4.5,'brass');c.r(26,34,34,37,'brass',.9,.4);c.r(26,40,32,43,'brass',.9,.4);c.r(20,22,28,24,'brass',.9,.3);c.e(24,12,3,3,'red',.4,1.1)
@item
def mirror(c):
    c.l(24,34,24,46,5.5,'gold');c.e(24,20,17.5,17.5,'gold',.3,1);c.e(24,20,13.5,13.5,'cyan',.3,1)
    c.p([(16,26),(28,9),(32,11),(19,29)],'cyan',1.1);c.e(24,35,4,3,'red',.3,1)
@item
def comb(c):
    c.p([(6,24),(8,13),(16,8),(32,8),(40,13),(42,24)],'pearl',.95,.4,(0,1))
    for i in range(10):c.l(8+i*3.6,24,8.5+i*3.5,41-abs(i-4.5)*.9,2.2,'pearl',.4,1)
    for i in range(5):c.e(13+i*5.5,16-2.4*S(i*math.pi/4),2.5,2.5,'purp',.3,1.2)
# 3 層 ----------------------------------------------------
@item
def hourg(c):
    c.p([(13,8),(35,8),(33,18),(26,24),(33,30),(35,41),(13,41),(15,30),(22,24),(15,18)],'cyan',.85,.4)
    c.p([(16,14),(32,14),(25,23),(23,23)],'sand',.8,.5);c.p([(15,39),(24,29),(33,39)],'sand',.9,.5);c.l(24,22,24,34,1.3,'sand',.8,1)
    c.r(9,4,39,8,'wood',.9,.3);c.r(9,41,39,45,'wood',.9,.3);c.l(11,8,11,41,2.6,'wood');c.l(37,8,37,41,2.6,'wood')
@item
def ring_s(c):
    c.ring(24,30,10.5,15.5,'gold')
    c.e(24,15,6,7,'red',.3,1.1);c.l(18,14,12,8,2.4,'gold');c.l(30,14,36,8,2.4,'gold');c.ring(10.5,7,1.5,4,'gold');c.ring(37.5,7,1.5,4,'gold')
    c.l(27,20,35,22,2,'gold');c.l(35,22,38,17,2,'gold');c.p([(36,17),(41,17),(38,11)],'red',.9)
@item
def camel(c):
    for x in(14,19,30,35):c.l(x,30,x-(1 if x%2 else 0),44,3.2,'sand')
    c.e(24,26,15,8,'sand');c.e(18,18,6,7,'sand');c.e(30,18,6,7,'sand');c.l(37,25,41,12,4.5,'sand');c.e(42,10,4.5,3.2,'sand');c.l(9,24,6,33,1.8,'sand')
    c.p([(20,20),(28,20),(29,31),(19,31)],'red',.8,.4);c.l(20,28,28,28,1.5,'gold');c.e(42,9,.8,.8,'black',0,0)
@item
def coin(c):
    c.e(24,24,20,20,'gold',.35,.95);c.ring(24,24,16,18,'gold');star(c,24,24,12,5.5,5,'gold',1,.5)
    for i in range(16):
        t=i*math.pi/8;c.e(24+18.5*Co(t),24+18.5*S(t),1,1,'gold',1,1)
    c.p([(37,33),(47,40),(40,46),(31,40)],None,0)
@item
def stard(c):
    c.e(24,24,21,21,'black',.5,.95);c.ring(24,24,18.5,21.5,'brass')
    P=[(12,16),(18,12),(25,15),(29,22),(35,20),(32,31),(22,33)]
    for a,b in zip(P,P[1:]):c.l(*a,*b,1,'iron',.5,.9)
    for i,(x,y) in enumerate(P):star(c,x,y,3.4 if i%2 else 4.4,1.3,4,'sand',1,.9)
@item
def eye(c):
    c.p([(24,3),(40,14),(44,28),(33,43),(15,43),(4,28),(8,14)],'purp',1,.2);c.p([(24,3),(24,16),(8,14)],'purp',1.1);c.p([(24,3),(40,14),(24,16)],'purp',.75);c.p([(44,28),(33,43),(32,32)],'purp',.12)
    c.e(24,27,13,8,'pearl',.6,1.1);c.e(24,27,6.5,6.5,'cyan',.2,1);c.e(24,27,2.6,5,'black',0,.1);c.e(21,24,1.5,1.5,'pearl',1.1,1.2)
# 4 層 ----------------------------------------------------
@item
def seed(c):
    c.p([(24,4),(36,20),(36,32),(24,44),(12,32),(12,20)],'moss',.9,.2);c.e(24,28,12,15,'moss',.15,.9);c.e(24,30,6,8,'glow',.5,1.2)
    c.l(24,14,24,5,2.5,'moss');c.e(31,7,6.5,3.6,'green',.3,1.1);c.e(17,9,5.5,3,'green',.3,1.1)
@item
def claw(c):
    for i in range(26):
        t=i/25;x=12+26*t-9*t*t;y=42-36*t**.8;c.e(x+6*S(t*2.6),y,8.5*(1-t)+1.2,8.5*(1-t)+1.2,'bone',.1+.1*t,.95)
    c.e(16,40,11,5.5,'green',.1,.9)
    for i in range(4):c.e(9+i*5,37,3,3,'green',.2,1.1)
@item
def flute(c):
    c.l(8,40,39,9,8,'bone');c.ring(39,9,2,5,'bone')
    for i in range(5):c.e(14+i*4.8,34-i*4.8,1.7,1.7,'black',0,.1)
    c.l(9,34,14,39,2.4,'red');c.l(31,12,36,17,2.4,'red');c.l(12,40,8,47,1.5,'red');c.e(8,46,2.5,2.5,'cyan')
@item
def moon(c):
    c.e(24,24,20,20,'pearl',.2,1.05);c.e(33,19,16.5,16.5,None);c.e(36,36,3,3,'cyan',.4,1.2);star(c,34,18,8,2.6,4,'sand',1.1,.8)
    for x,y,r in((11,22,2.2),(15,32,3),(23,38,2)):c.mul(np.hypot(XX-x,YY-y)<r,.6)
@item
def lampm(c):
    c.l(24,24,24,41,7,'bone');c.e(24,43,13,4,'wood');c.e(24,22,20,15,'glow',.25,1.1,YY<24);c.r(6,23,42,25,'moss',.7,.2,(0,1))
    for x,y,r in((14,16,3),(25,11,3.4),(34,18,2.6)):c.e(x,y,r,r*.8,'pearl',.9,1.1)
    for x in(12,18,30,36):c.l(x,26,x,29,1.2,'glow',.6,1)
@item
def wing(c):
    c.p([(4,12),(20,3),(44,10),(45,36),(26,45),(5,38)],'stone',.8,.35)
    for sx in(-1,1):
        c.e(24+sx*8.5,19,8.5,8,'blue',.3,1.05);c.e(24+sx*7,31,6.5,7,'purp',.3,1.05);c.e(24+sx*9.5,18,2.7,2.7,'sand',.8,1.1);c.l(24,26,24+sx*15,14,1,'black',.2,.5);c.l(24,16,24+sx*4,9,1,'black',.2,.4)
    c.l(24,15,24,35,3,'black',.2,.9)
# 5 層 ----------------------------------------------------
@item
def knife(c):
    c.p([(33,3),(38,8),(24,31),(17,27)],'black',1,.35);c.p([(33,3),(38,8),(24,31),(22,29)],'black',.5,.2);c.p([(33,3),(20,26),(18,25)],'black',1.2)
    c.l(14,27,27,35,4.5,'gold');c.l(18,33,10,44,6,'wood')
    for i in range(3):c.l(18-i*2.8,31+i*4,21-i*2.8,34+i*4,1.6,'red')
@item
def ruby(c):
    c.p([(24,4),(39,14),(39,32),(24,44),(9,32),(9,14)],'red',.7,.3);c.p([(24,4),(9,14),(24,18)],'red',1.1);c.p([(24,4),(39,14),(24,18)],'red',.8);c.p([(9,14),(24,18),(16,34),(9,32)],'red',.75)
    c.p([(39,14),(24,18),(32,34),(39,32)],'red',.25);c.p([(24,18),(32,34),(24,44),(16,34)],'red',.55)
    for i in range(3):c.p([(20+i*3,36),(22+i*2.4,22+abs(i-1)*4),(25+i*2,36)],'fire',.95,.5,(0,1))
@item
def mask(c):
    c.p([(9,10),(24,5),(39,10),(38,30),(30,43),(18,43),(10,30)],'iron',.85,.2,(1,.4));c.p([(9,10),(2,2),(14,8)],'iron',.9);c.p([(39,10),(46,2),(34,8)],'iron',.4)
    for sx in(-1,1):c.p([(24+sx*3,21),(24+sx*12,17),(24+sx*11,24),(24+sx*4,25)],'fire',.5,.9)
    c.p([(24,20),(27,31),(21,31)],'iron',1,.5);c.r(17,35,31,38,'black',.1)
    for x in range(18,31,3):c.r(x,35,x,38,'bone',.8)
    c.e(24,12,3,3,'red',.3,1.1)
@item
def candle(c):
    c.e(24,42,17,4.5,'brass');c.ring(41,40,2,4.5,'brass');c.r(18,20,30,41,'blue',.95,.3,(1,0));c.e(24,20,6.3,2.4,'blue',.8,1.1);c.l(18,22,18,30,2.8,'blue',.7,1);c.l(28,21,28,27,2.6,'blue',.4,.9)
    c.l(24,19,24,15,1.4,'black',0,.1);c.p([(24,1),(29,11),(27,16),(21,16),(19,11)],'cyan',.6,.95,(0,1));c.p([(24,7),(26,13),(24,16),(22,13)],'pearl',1.1)
@item
def hammer(c):
    c.l(30,18,14,45,5,'wood');c.p([(10,8),(33,3),(37,14),(14,20)],'iron',.95,.3,(.3,1));c.p([(33,3),(42,4),(44,11),(37,14)],'iron',.5,.2);c.p([(10,8),(14,20),(8,20),(4,11)],'iron',.8,.4);c.l(12,14,35,8,1.4,'gold');c.l(15,42,18,44,2.5,'red')
@item
def egg(c):
    c.e(24,26,15.5,19,'red',.1,1)
    for j in range(7):
        for i in range(6):
            x=10+i*5.6+(j%2)*2.8;y=10+j*5.4
            if ((x-24)/14)**2+((y-26)/17)**2<1:c.ring(x,y,2.2,3.1,'fire',.2,2.9)
    c.p([(24,8),(27,15),(23,19),(27,25)],'fire',1);c.e(24,45,13,3,'stone')
# 6 層 ----------------------------------------------------
@item
def bird(c):
    c.e(22,27,14,10.5,'brass');c.e(35,15,7.5,7,'brass');c.p([(41,13),(48,16),(41,18)],'gold',.9);c.e(36,13.5,2,2,'red',.4,1.1);c.p([(10,24),(1,14),(3,30)],'brass',.8,.3)
    c.ring(20,27,4,7.5,'gold')
    for i in range(8):t=i*math.pi/4;c.e(20+8*Co(t),27+8*S(t),1.7,1.7,'gold',.6,1)
    c.l(18,37,16,45,2,'iron');c.l(26,37,27,45,2,'iron');c.l(12,45,20,45,2,'iron');c.l(23,45,31,45,2,'iron')
@item
def tablet(c):
    c.p([(8,6),(38,4),(42,16),(41,44),(6,42)],'stone',.85,.35);c.l(14,34,20,24,1.6,'black',0,.2);c.l(20,24,30,27,1.6,'black',0,.2);c.l(30,27,33,14,1.6,'black',0,.2)
    c.e(14,35,2.4,2.4,'black',0,.2);star(c,33,13,5,2,4,'red',.9,.6)
    for i in range(3):c.p([(12+i*6,18-i),(15+i*6,11-i),(18+i*6,18-i)],'black',.1)
    c.l(12,39,34,39,1.2,'black',0,.2)
@item
def crown(c):
    c.p([(5,36),(4,13),(14,24),(24,6),(34,24),(44,13),(43,36)],'gold',1,.3,(1,.4));c.r(5,34,43,42,'gold',.95,.3,(1,0))
    for x,m in((12,'blue'),(24,'red'),(36,'green')):c.e(x,38,3.2,3,m,.3,1.2)
    for x,y in((4,12),(24,5),(44,12)):c.e(x,y,3.2,3.2,'pearl',.4,1.1)
@item
def mbox(c):
    c.p([(6,22),(38,22),(42,30),(42,43),(6,43)],'wood',.7,.3);c.p([(6,22),(10,5),(42,5),(38,22)],'wood',.95,.5);c.p([(9,20),(12.5,7.5),(39,7.5),(36,20)],'red',.7,.4)
    c.l(12,28,36,28,5,'brass')
    for i in range(6):c.e(14+i*4,27+i%2*2,.9,.9,'pearl',1,1)
    c.r(9,34,39,40,'gold',.8,.4);c.ring(44,34,1.5,3.5,'iron');star(c,25,13,4,1.6,4,'gold',1)
@item
def guardi(c):
    c.p([(12,18),(36,18),(39,42),(9,42)],'stone',.85,.3,(1,0));c.p([(11,4),(37,4),(37,20),(11,20)],'stone',.95,.4,(1,0));c.p([(11,4),(15,0),(33,0),(37,4)],'stone',1)
    for x in(18,30):c.e(x,11,3,3,'cyan',.6,1.2)
    c.r(19,16,29,17,'black',.1);c.ring(24,29,4,6.5,'moss');c.e(24,29,2,2,'cyan',.6,1.2);c.l(9,24,8,38,5,'stone');c.l(39,24,40,38,5,'stone');c.r(7,42,41,45,'stone',.6,.3)
@item
def vessel(c):
    c.e(24,22,20,16,'blue',.2,1.05,YY>21);c.e(24,21,20.5,5,'blue',.6,1.1);c.e(24,21,17.5,3.6,'black',.6,1)
    for x,y,r in((14,21,2),(25,20,2.6),(33,22,1.8)):star(c,x,y,r+1.4,r*.4,4,'sand',1.1)
    c.p([(20,37),(28,37),(31,44),(17,44)],'gold',.95,.3,(1,0))
    for i in range(5):c.e(10+i*7,30-abs(i-2)*-1.3-2.5,1.5,1.5,'pearl',.9,1.1)
    for x,y in((12,8),(24,4),(36,9),(18,13),(31,13)):star(c,x,y,3,1,4,'sand',1.1)
def relic(col):
    def f(c):
        c.ring(24,8,3.5,5.5,'gold');c.p([(14,14),(34,14),(31,10),(17,10)],'gold',.95,.3,(1,0));c.e(24,26,12.5,13,'cyan',.05,.35);c.e(24,26,9,10,col,.3,.9);c.e(24,27,5.5,7,col,.8,1.2);c.e(24,28,2.6,4,'pearl',1.1,1.2)
        for x in(12,36):c.l(x,14,x,38,2.6,'gold')
        c.l(24,14,24,17,2,'gold');c.p([(9,38),(39,38),(42,44),(6,44)],'gold',.95,.3,(1,0))
    return f
for col in('amber','cyan','sand','glow','fire','pearl'):D.append(relic(col))
def render():
    out=[]
    for f in D:
        c=C();f(c);out.append(c.out())
    return out
def small(a):
    """48→16：3 色に落とす．色は明るさの順位で"""
    v=np.where(a>=0,RGB[np.maximum(a,0)].astype(float)@[.3,.59,.11],-1)
    v[a==0x0F]=0;s=np.zeros((16,16),np.uint8)
    body=v[(a>=0)&(a!=0x0F)];q1,q2=np.percentile(body,[38,78])
    for y in range(16):
        for x in range(16):
            b=v[y*3:y*3+3,x*3:x*3+3];on=b>=0
            if on.sum()<4:continue
            m=np.median(b[on]);s[y,x]=1 if m<q1 else 2 if m<q2 else 3
    return s
SPAL=[3]*42
def build(put,bank,s16):
    R=render();t=[]
    for i,a in enumerate(R):
        c=s16(small(a))
        put(bank+(i//32)*2,(i%32)*4,c)
    # 下画面用の 1 枚もの（8 列）
    im=np.zeros((6*48,8*48,4),np.uint8)
    for i,a in enumerate(R):
        y,x=i//8*48,i%8*48;im[y:y+48,x:x+48,:3]=RGB[np.maximum(a,0)];im[y:y+48,x:x+48,3]=np.where(a>=0,255,0)
    o=Path(__file__).resolve().parents[1]/'theme'/'assets';o.mkdir(parents=True,exist_ok=True);Image.fromarray(im).save(o/'items.png',optimize=True)
    return SPAL
