"""下画面の背景と部品の絵：革のかばんと，そこから出した道具"""
import numpy as np, math
from pathlib import Path
from PIL import Image
from nespal import RGB
from items import C
from terrain import pnoise,rng,BAY
import font
O=Path(__file__).resolve().parents[1]/'theme'/'assets';W,H=320,240
def save(a,n,alpha=False):
    im=np.zeros(a.shape+(4,),np.uint8);im[...,:3]=RGB[np.maximum(a,0)];im[...,3]=np.where(a>=0,255,0)
    Image.fromarray(im if alpha else im[...,:3]).save(O/n,optimize=True)
_N={}
def big(cell,seed):
    if (cell,seed) not in _N:_N[cell,seed]=pnoise(320,240,cell,seed)
    return _N[cell,seed]
def grain(c,m,seed,amt=.25,cell=8,sx=1):
    n=big(cell,seed);h,w=c.sh;t=n[:h][:,(np.arange(w)//sx)];from items import MN
    k=c.m==MN.index(m);c.s[k]+=(t[k]-.5)*amt
def stitch(c,x0,y0,x1,y1,n=8):
    L=math.hypot(x1-x0,y1-y0);k=int(L//n)
    for i in range(k):
        t=(i+.2)/k;u=(i+.75)/k
        c.l(x0+(x1-x0)*t,y0+(y1-y0)*t+1,x0+(x1-x0)*u,y0+(y1-y0)*u+1,1.6,'leath',0,0);c.l(x0+(x1-x0)*t,y0+(y1-y0)*t,x0+(x1-x0)*u,y0+(y1-y0)*u,1.2,'paper',.4,.8)
def rivet(c,x,y,r=3,m='brass'):c.e(x,y+1,r+1,r+1,'leath',0,0);c.e(x,y,r,r,m,.2,1.2)
def bag():
    """どの頁にも敷く革のかばん．下 34 ドットは道具を差すポケット"""
    c=C(W,H);c.r(0,0,W,H,'leath',.62,.45,(0,1));grain(c,'leath',3,.35)
    r=rng(2)
    for i in range(26):
        x,y=r.randint(W),r.randint(H);c.l(x,y,x+r.randint(-14,14),y+r.randint(-5,5),1,'leath',.15,.3)
    c.r(0,0,W,4,'leath',.85,.5,(0,1))
    return c
def pocket(c):
    y=206;c.r(0,y-4,W,y-1,'leath',.05);c.r(0,y+2,W,H,'leath',.8,.5,(0,1))
    k=c.Y>=y+2;c.s[k]+=((pnoise(64,64,4,7)[(c.Y%64),(c.X%64)]-.5)*.3)[k]
    c.r(0,y,W,y+3,'leath',1,.7,(0,1));stitch(c,2,y+7,W-2,y+7)
    for i in range(1,5):
        x=i*64;c.r(x-1,y+2,x,H,'leath',.05);c.r(x+1,y+2,x+1,H,'leath',.95)
    for x in(6,314):rivet(c,x,y+14)
def sonar():
    c=bag();cx,cy=104,102
    c.e(cx+4,cy+6,101,101,'leath',.02,.02)
    c.e(cx,cy,100,100,'brass',.2,1.0);c.ring(cx,cy,88,98,'brass');c.ring(cx,cy,84,88,'wood')
    c.e(cx,cy,84,84,'dark',.0,.05)
    for i in range(72):
        t=i*math.pi/36;a,b=(89,95) if i%6==0 else(91,94);c.l(cx+a*math.cos(t),cy+a*math.sin(t),cx+b*math.cos(t),cy+b*math.sin(t),1.4 if i%6==0 else 1,'black',0,.2)
    for i in range(8):t=(i+.5)*math.pi/4;rivet(c,cx+98*math.cos(t)*.99,cy+98*math.sin(t)*.99,3.4,'gold')
    # 右の操作盤
    c.r(210,8,314,198,'leath',.05);c.r(207,5,311,195,'brass',.85,.35,(1,1));c.r(211,9,307,191,'wood',.75,.35,(1,1));grain(c,'wood',5,.5,8,4)
    for x,y in((214,12),(304,12),(214,188),(304,188)):rivet(c,x,y,2.6,'gold')
    # 針の計器（半円）
    c.p([(259+46*math.cos(t),64+44*math.sin(t)) for t in np.linspace(math.pi,2*math.pi,30)]+[(305,72),(213,72)],'brass',.9,.4,(1,1))
    c.p([(259+41*math.cos(t),63+39*math.sin(t)) for t in np.linspace(math.pi,2*math.pi,30)]+[(300,67),(218,67)],'paper',.75,.5,(0,1))
    for i in range(21):
        t=math.pi+math.pi*i/20;a=33 if i%5 else 30;c.l(259+a*math.cos(t),63+a*math.sin(t)*.95,259+37*math.cos(t),63+37*math.sin(t)*.95,1.2,'red' if i>14 else 'black',0,.5)
    # 電池のガラス管
    c.r(216,82,240,178,'brass',.9,.3,(1,0));c.r(219,88,237,172,'dark',.0);c.e(228,84,9,4,'brass');c.e(228,176,9,4,'brass')
    # 打つボタンの座
    c.e(276,130,25,25,'black',.1,.1);c.e(274,127,25,25,'brass',.25,1);c.e(274,127,20,20,'wood',.0,.2)
    pocket(c);save(c.out_flat(),'p_sonar.png')
def atlas():
    c=bag();c.r(6,8,316,202,'leath',.02);c.r(3,4,312,199,'wood',.55,.3,(1,1));grain(c,'wood',9,.4,8,2);stitch(c,6,7,309,7);stitch(c,6,196,309,196)
    for x,y in((5,6),(310,6),(5,197),(310,197)):c.p([(x-4,y-4),(x+(12 if x<99 else -12),y-4),(x-4,y+(12 if y<99 else -12))] if x<99 else [(x+4,y-4 if y<99 else y+4),(x-12,y-4 if y<99 else y+4),(x+4,y+(12 if y<99 else -12))],'brass',.9,.5)
    for i in range(3):c.r(9+i,8+i,274+3-i,197-i,'paper',.45-.12*(i%2))
    c.r(11,10,274,195,'paper',.62,.55,(1,1));n=big(16,4);k=(c.X>=11)&(c.X<=274)&(c.Y>=10)&(c.Y<=195);c.s[k]+=((n[c.Y,c.X]-.5)*.22)[k]
    # 古い紙のしみと折り目
    for x,y,rr in((40,170,16),(238,30,12),(200,150,20)):q=np.hypot(c.X-x,(c.Y-y)*1.2);c.s[(q<rr)&(q>rr-1.6)]-=.18
    c.s[(np.abs(c.X-142)<1)&k]-=.2
    # 右のしおり型の道具入れ
    c.r(279,8,309,197,'leath',.75,.5,(1,0));stitch(c,281,10,281,196)
    pocket(c);save(c.out_flat(),'p_map.png')
def table():
    c=bag();c.r(0,0,W,206,'wood',.62,.4,(0,1));n=big(8,12);k=c.Y<206;c.s[k]+=((n[c.Y,c.X//5]-.5)*.55)[k]
    for y in(46,98,152):c.r(0,y,W,y,'wood',.05);c.r(0,y+1,W,y+1,'wood',.85)
    # びろうどの敷物
    c.p([(63,20),(230,14),(238,186),(57,190)],'leath',.03);c.p([(58,14),(226,9),(233,181),(52,184)],'velv',.55,.35,(1,1));grain(c,'velv',4,.3,4)
    c.p([(58,14),(226,9),(226,12),(58,17)],'gold',.9);c.p([(52,181),(233,178),(233,181),(52,184)],'gold',.6);c.p([(58,14),(61,14),(55,184),(52,184)],'gold',.8);c.p([(223,9),(226,9),(233,181),(230,181)],'gold',.5)
    q=np.hypot(c.X-143,(c.Y-97)*1.05);kk=(q<80)&(c.m==list(__import__('items').M).index('velv'));c.s[kk]+=(.3*(1-q/80))[kk]
    # ろうそく立てとルーペ
    c.e(24,40,20,7,'brass',.2,1);c.r(18,14,30,38,'bone',.95,.4,(1,0));c.e(24,14,6,2.5,'bone',.9,1.1)
    c.ring(28,150,15,20,'brass');c.e(28,150,15,15,'cyan',.12,.55);c.l(38,164,48,192,7,'wood');c.l(38,164,40,169,8,'brass')
    # 札を置く板
    c.r(243,10,317,199,'leath',.03);c.r(240,7,314,196,'wood',.95,.6,(1,1));c.r(243,10,311,193,'paper',.62,.5,(0,1));grain(c,'paper',8,.15)
    for x,y in((246,13),(308,13),(246,190),(308,190)):rivet(c,x,y,1.8,'gold')
    pocket(c);save(c.out_flat(),'p_table.png')
def cabinet():
    c=bag();c.r(0,0,W,206,'wood',.35);c.r(4,2,315,204,'wood',.7,.45,(1,1));n=big(8,15);k=c.Y<206;c.s[k]+=((n[c.Y//3,c.X]-.5)*.4)[k]
    for i in range(2):
        y0=26+i*76;c.r(14,y0,305,y0+62,'felt',.32,.5,(0,1));c.r(14,y0,305,y0+5,'felt',.02);c.r(14,y0,18,y0+62,'felt',.05)
        c.r(10,y0+63,309,y0+70,'wood',1,.5,(0,1));c.r(10,y0+71,309,y0+72,'wood',.05)
        for j in range(3):
            x=20+j*100-4;c.r(x+22,y0+64,x+68,y0+69,'brass',.95,.4,(0,1))
    c.r(60,5,260,20,'brass',.95,.4,(0,1));c.r(63,7,257,18,'wood',.15);rivet(c,57,12,2.5);rivet(c,263,12,2.5)
    for x in(8,311):
        for y in(8,196):rivet(c,x,y,3,'gold')
    pocket(c);save(c.out_flat(),'p_shelf.png')
def gear():
    c=bag();c.r(8,8,316,202,'leath',.02);c.r(5,5,313,199,'iron',.62,.35,(1,1));grain(c,'iron',21,.12,8,2);c.r(10,10,308,194,'iron',.28,.45,(1,1));grain(c,'iron',22,.12,16)
    for x in(9,85,160,235,309):
        for y in(9,195):rivet(c,x,y,3,'brass')
    pocket(c);save(c.out_flat(),'p_gear.png')
# ---------------------------------------------------------------- 部品の台紙
def parts():
    import hero,sprites,statics
    P=C(320,160)
    def tab(i,f):f(i*64)
    # 0〜4 差しこみの絵（64x40）
    def t0(x):P.e(x+32,24,19,19,'brass',.2,1.05);P.e(x+32,24,13.5,13.5,'dark',0,.1);P.ring(x+32,24,5,6.5,'moss');P.ring(x+32,24,10,11.2,'moss');P.e(x+36,20,2,2,'gold',1,1.2);P.r(x+28,1,36+x,6,'brass',.9,.4,(1,0))
    def t1(x):P.p([(x+12,6),(x+50,3),(x+53,40),(x+14,40)],'wood',.7,.35);P.p([(x+16,8),(x+48,6),(x+50,40),(x+18,40)],'paper',.65,.5);P.l(x+20,30,x+30,20,1.6,'wood',.1,.4);P.l(x+30,20,x+38,25,1.6,'wood',.1,.4);P.l(x+38,25,x+45,13,1.6,'red',.3,.8);P.p([(x+42,9),(x+48,16),(x+43,17)],'red',.8)
    def t2(x):P.l(x+46,2,x+30,40,5,'wood');P.p([(x+18,2),(x+34,8),(x+28,24),(x+12,18)],'bone',.8,.4);P.ring(x+24,26,10,14,'brass');P.e(x+24,26,10,10,'cyan',.2,.8);P.p([(x+40,1),(x+51,5),(x+48,14),(x+37,9)],'bone',.9,.5)
    def t3(x):P.r(x+11,6,x+53,40,'wood',.8,.45,(1,1));P.r(x+15,10,x+49,40,'felt',.25);P.r(x+13,26,x+51,28,'wood',1);P.e(x+23,19,5,6,'red',.3,1.1);P.e(x+40,19,5,6,'cyan',.3,1.1);P.p([(x+30,12),(x+35,25),(x+27,25)],'gold',.9)
    def t4(x):P.ring(x+32,24,13,18,'red');[P.l(x+32,24,x+32+15*math.cos(t),24+15*math.sin(t),3,'red') for t in np.arange(6)*math.pi/3];P.e(x+32,24,5,5,'brass')
    for i,f in enumerate((t0,t1,t2,t3,t4)):tab(i,f)
    # 筆（24x40 @0,44）つばめ筆の毛先は下
    P.l(12,46,12,64,4,'wood');P.r(8,64,16,69,'brass',.9,.4,(1,0));P.p([(7,69),(17,69),(18,78),(12,84),(6,78)],'bone',.9,.3,(1,0))
    # 水門の輪（64x64 @32,44）4 段の回転
    a=P.out()
    out=np.full((170,320),-1);out[:160]=a
    for ph in range(4):
        w=C(64,64);w.ring(32,33,24,30,'black');w.ring(31,31,23,30,'red')
        for k in range(6):
            t=(k+ph/4)*math.pi/3;w.l(31,31,31+26*math.cos(t),31+26*math.sin(t),5,'red');w.e(31+28*math.cos(t),31+28*math.sin(t),4.2,4.2,'brass',.3,1.1)
        w.e(31,31,9,9,'brass',.2,1.05);w.e(31,31,3.5,3.5,'iron',.2,1.1);out[44:108,32+ph*64:96+ph*64]=w.out()
    # 小さな印：主人公・ともしび・昇降口・モグ・星・びっくり・はてな・×・消しゴム・えんぴつ・笛・スタンプ（16x16 @ y=112）
    k=112
    hd=hero.HEADS[0];pal=np.array([-1,0x0F,0x27,0x37])
    out[k:k+16,0:16]=pal[hd]
    pal3=np.array([-1,0x16,0x27,0x30]);out[k:k+16,16:32]=pal3[statics.relic(0)]
    e=statics.exitgate(0)[::2];out[k:k+16,32:48]=np.where(e>0,np.array([-1,0x07,0x17,0x27])[e],-1)
    out[k:k+16,48:64]=np.array([-1,0x07,0x17,0x37])[sprites.MOLE[2]]
    def ico(i,f):
        c=C(16,16);f(c);out[k:k+16,i*16:i*16+16]=c.out()
    from items import star
    ico(4,lambda c:star(c,8,8,7,3,5,'gold',1.1,.7));ico(5,lambda c:(c.l(8,2,8,9,3.5,'red'),c.e(8,13,2,2,'red')))
    ico(6,lambda c:(c.ring(8,6,2.5,5,'blue',-3.3,1.2),c.l(8,10,8,11,2.4,'blue'),c.e(8,14,1.6,1.4,'blue')));ico(7,lambda c:(c.l(3,3,13,13,2.6,'red'),c.l(13,3,3,13,2.6,'red')))
    ico(8,lambda c:(c.p([(1,10),(8,3),(14,8),(7,15)],'pearl',.9,.4),c.p([(1,10),(4,7),(10,12),(7,15)],'red',.8)));ico(9,lambda c:(c.l(12,3,5,11,4,'red'),c.p([(2,14),(3,9),(7,12)],'bone',.9)))
    ico(10,lambda c:(c.e(6,9,5,5,'brass'),c.r(7,4,15,8,'brass',.9,.5,(0,1)),c.e(6,9,1.8,1.8,'dark',0,.1)));ico(11,lambda c:(c.r(6,1,10,8,'wood',.9,.4,(1,0)),c.e(8,2,3,2.4,'wood'),c.r(2,8,14,11,'wood',.9,.4),c.r(3,12,13,14,'red',.8,.5)))
    hv=statics.T16("\n".join(["................"]*8+[".11.11..........","1331111.........","1311111.........",".11111..........","..111...........","...1............","................","................"]));
    # 泥（土のかたまり）の模様 48x48 @0,?? は app.js 側で乱数から作る
    # 大きな押しボタン（40x40 @ 200,128 の外なので 2 枚：通常・押し）
    for q in range(2):
        c=C(42,42);c.e(21,21,19,19,'red',.12 if q else .2,.75 if q else 1.1);c.ring(21,21,13,14.5,'red')
        out[128:170,q*42:q*42+42]=c.out()
    save(out,'parts.png',True)
def out_flat(s):
    from items import M,MN,BAY as B
    a=np.zeros(s.sh,int)
    for i,n in enumerate(MN):
        q=s.m==i
        if q.any():
            lv=np.clip(np.floor(np.clip(s.s,0,1.2)*4.6+(B[s.Y%4,s.X%4]-.5)*.9),0,4).astype(int);a[q]=np.array(M[n])[lv][q]
    return a
C.out_flat=out_flat
def main():
    O.mkdir(parents=True,exist_ok=True);font.sheet(O/'font.png')
    sonar();atlas();table();cabinet();gear();parts()
if __name__=='__main__':main()
