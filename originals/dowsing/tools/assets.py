#!/usr/bin/env python3
"""絵・地図・文・曲をまとめて build/ に出す"""
import os,sys
import numpy as np
from pathlib import Path
T=Path(__file__).resolve().parent;sys.path.insert(0,str(T))
from nespal import enc,png,RGB
import terrain,font,hero,sprites,layers,statics,text,palettes
B=T.parent/'build';B.mkdir(exist_ok=True)
K=layers.K
def cut(a):
    a=np.asarray(a,np.uint8);h,w=a.shape
    return [a[y:y+8,x:x+8] for y in range(0,h,8) for x in range(0,w,8)]
Z=np.zeros((8,8),np.uint8)
# ---------------------------------------------------------------- CHR の割りつけ（1KB 単位）
CHR=bytearray(128*1024);USED={}
def put(bank,tile,a,n=1):
    for i,t in enumerate(a if isinstance(a,list) else [a]):
        o=bank*1024+(tile+i)*16;CHR[o:o+16]=enc(t)
HUDCHR,HERO,ITEM,LSPR,LAY,BD,TITLE=0,4,6,12,24,60,108
# 計器・文字
for c,i in font.IDX.items():put(HUDCHR,i,font.G[c]*3)
HT=160;hud=[];hn={}
def h8(name,t):
    hn[name]=HT+len(hud);hud.append(sprites.A(t,8,8))
h8('HEART',"........\n.11.11..\n1331111.\n1311111.\n.11111..\n..111...\n...1....")
h8('HEART0',"........\n.33.33..\n3..3..3.\n3.....3.\n.3...3..\n..3.3...\n...3....")
hn['BAR']=HT+len(hud)
for n in range(9):
    a=np.zeros((8,8),np.uint8);a[1]=3;a[6]=3;a[2:6,:n]=2
    if n:a[2,:n]=3;a[5,:n]=1
    hud.append(a)
hn['LAMP']=HT+len(hud)
L0=sprites.A("""
.....3333.......
....3....3......
.....3333.......
...33333333.....
...3......3.....
...3......3.....
...3......3.....
...3......3.....
...3......3.....
...3......3.....
...33333333.....
....3....3......
..3333333333....""".strip('\n').replace(' ','.'),16,16)
L0=np.roll(L0,-3,0)
L1=L0.copy()
for y in range(16):
    for x in range(16):
        d=np.hypot(x-6.5,(y-6.5)*.9)
        if 4<=y<=9 and 4<=x<=9:L1[y,x]=3 if d<1.6 else 2 if d<3 else 1
hud+=cut(L0)+cut(L1)
h8('PIP0',"........\n........\n..333...\n.3...3..\n.3...3..\n..333...")
h8('PIP',"...2....\n..232...\n.23322..\n2333222.\n.22221..\n..211...\n...1....")
h8('COIN',"..222...\n.23322..\n2322212.\n2322212.\n2322212.\n.22112..\n..222...")
h8('BICON',"........\n.33333..\n3322233.\n3233323.\n3232323.\n3233323.\n3322233.\n.33333..")
h8('TOP',"22222222\n11111111")
h8('BOT',"........\n........\n........\n........\n........\n........\n11111111\n22222222")
h8('RIV',"22233222\n11322311\n..2112..\n...11...")
h8('RIV2',"........\n........\n........\n........\n...11...\n..2112..\n11322311\n22233222")
h8('BCAP',"........\n333.....\n..3.....\n..33....\n..33....\n..3.....\n333.....")
put(HUDCHR,HT,hud);assert HT+len(hud)<256
# 主人公
def s16(a):   # 16x16 → 8x16 を左右 2 枚
    c=cut(a);return [c[0],c[2],c[1],c[3]]
spr=[]
for a in hero.HEADS+hero.BODIES+hero.PICK:spr+=s16(a)
hs=cut(sprites.HSTAR);spr+=hs;put(HERO,0,spr);assert len(spr)<=128
SP={'BODY':len(hero.HEADS)*2,'PICK':(len(hero.HEADS)+len(hero.BODIES))*2,'HSTAR':(len(hero.HEADS)+len(hero.BODIES)+3)*2}
# 地層のスプライト
for i,n in enumerate(['CRUMB','CRUMB2','DUST','DUST2','SPARK','DROP','BUBBLE','GLINT','STAR','GEM','BAT','HEART']):SP[n]=64+i
SP['BOULDER']=76;SP['MOLE']=78;SP['FOEA']=84;SP['FOEB']=88
for s in range(6):
    l=[]
    for a in sprites.FX:l+=cut(a)
    l+=s16(sprites.BOULDER)
    for a in sprites.MOLE:l+=s16(a)
    fa,fb=sprites.FOE[s]
    for a in fa:l+=s16(a)
    for a in fb:l+=s16(a if a is not None else fb[0])
    put(LSPR+s*2,0,l);assert len(l)<=128
# 遠景
for th in range(3):
    a=statics.backdrop(th)
    for ph in range(16):put(BD+th*16+ph,0,cut(np.roll(a,ph*2,1)))
# ---------------------------------------------------------------- 地層
TL=dict(LBODY=64,LSURF=68,BLANK=70,LIGHT=72,RELIC=76,EXIT=80,DECO=88,SPA=100,SPB=104,PED=108,LM=112,SOFT=128,SOFTE=160,HARDE=176,HARD=192,ROCKE=200,ROCK=216,BOULDER=224,LADDER=228,HCRK=232,DOOR=236,SW=240,MUSH=244,SIGN=248,SPIKE=252,PLAT=254)
DATA=bytearray(b'\xff'*(26*8192))
import layer_extra
preview={}
def build_layer(s):
    st=terrain.STYLE[s];tex=terrain.TEX[st](s*10+3);Q=terrain.quads(st,tex);R=terrain.rock(st,s)
    ART=statics.layer_art(s);b=LAY+s*6
    def pt(tile,a):       # 128.. は bank 0,1
        put(b,tile-128,a)
    pt(TL['SOFT'],cut(tex));
    hst=layer_extra.hard_tex(s,tex);HQ=terrain.quads(st,np.tile(hst,(1,2)) if hst.shape[1]==32 else hst)
    for k in range(1,5):
        for q in range(4):
            pt(TL['SOFTE']+(k-1)*4+q,Q[k,q]);pt(TL['HARDE']+(k-1)*4+q,HQ[k,q]);pt(TL['ROCKE']+(k-1)*4+q,R[k,q])
    pt(TL['HARD'],cut(hst[:16,:16])+cut(hst[:16,16:32]))
    pt(TL['ROCK'],[R[0,q] for q in range(4)]+R['alt'])
    pt(TL['BOULDER'],cut(ART.get('BOULDER',([statics.BOULDER],1))[0][0]));pt(TL['LADDER'],cut(statics.LADDER))
    pt(TL['HCRK'],cut(statics.crack(hst[:16,:16])));pt(TL['DOOR'],cut(ART.get('DOOR',([statics.DOOR],3))[0][0]));pt(TL['SW'],cut(statics.SWITCH))
    pt(TL['MUSH'],cut(ART.get('MUSH',([statics.half('')],1))[0][0]));pt(TL['SIGN'],cut(statics.SIGN));pt(TL['SPIKE'],cut(statics.SPIKE)[2:]);pt(TL['PLAT'],cut(statics.PLAT)[:2])
    kt=[[0]*64 for _ in range(4)];kp=[0]*64;kd=[4]*64;kf=[0]*64;kc=[0]*64
    for n,i in K.items():kf[i]=layers.FLAG[n];kc[i]=layers.CLS[n]
    def stat(n,tiles,pal,draw=4):
        i=K[n];kp[i]=pal;kd[i]=draw
        for j in range(4):kt[j][i]=tiles[j]
    q4=lambda t:[t,t+1,t+2,t+3]
    kd[K['AIR']]=0;kd[K['BWOB']]=0
    for n in('SOFT','SOFTT','SOFTG','SOFTB','SOFTH'):kd[K[n]]=1;kp[K[n]]=0
    hp=palettes.HARDPAL[s]
    kd[K['HARD']]=2;kp[K['HARD']]=hp;kd[K['ROCK']]=3;kp[K['ROCK']]=1
    stat('BOULDER',q4(TL['BOULDER']),1);stat('LADDER',q4(TL['LADDER']),3);stat('HCRK',q4(TL['HCRK']),hp)
    for d in range(3):stat('DOOR%d'%d,q4(TL['DOOR']),ART.get('DOOR',(0,3))[1])
    stat('SWOFF',q4(TL['SW']),3);stat('SWON',q4(TL['SW']),1);stat('MUSH',q4(TL['MUSH']),ART.get('MUSH',(0,1))[1]);stat('SIGN',q4(TL['SIGN']),3)
    stat('SPIKE',[255,255,TL['SPIKE'],TL['SPIKE']+1],ART.get('SPIKE',(0,1))[1],5);stat('PLAT',[TL['PLAT'],TL['PLAT']+1,255,255],3,5)
    lp=palettes.LIQPAL[s]
    stat('LAVA',q4(TL['LBODY']),lp);stat('LAVAS',[TL['LSURF'],TL['LSURF']+1,TL['LBODY']+2,TL['LBODY']+3],lp)
    stat('RELIC',q4(TL['RELIC']),3);stat('PEDEST',q4(TL['PED']),3)
    stat('EXIT0',q4(TL['EXIT']),3);stat('EXIT1',q4(TL['EXIT']+4),3)
    stat('TORCH',q4(TL['LIGHT']),3);stat('MUSHON',q4(TL['LIGHT']),3)
    stat('VALVE',q4(TL['SPA']),3);stat('VALVEON',q4(TL['SPA']),3);stat('WSAC',q4(TL['SPA']),2)
    kd[K['SAND']]=2;kp[K['SAND']]=0
    for i in range(4):
        a,p=ART['LM%d'%i];stat('LM%d'%i,q4(TL['LM']+i*4),p)
        a,p=ART.get('LP%d'%i,ART['LM%d'%i]);stat('LP%d'%i,q4(TL['LM']+i*4),p)
    for ph in range(4):
        def an(t,a):put(b+2+ph,t-64,a)
        bo,su=layer_extra.liquid(ph,s==4);an(TL['LBODY'],cut(bo));an(TL['LSURF'],cut(su))
        lt=ART.get('LIGHT',(statics.TORCH,3))[0];an(TL['LIGHT'],cut(lt[ph%len(lt)]));an(TL['RELIC'],cut(statics.relic(ph)));an(TL['EXIT'],cut(statics.exitgate(ph)[:16])+cut(statics.exitgate(ph)[16:]))
        an(TL['PED'],cut(statics.PEDEST))
        for i in range(4):
            a=ART['LM%d'%i][0];an(TL['LM']+i*4,cut(a[ph%len(a)]))
        for i in range(6):
            a,p=ART['DC%d'%i];a=a[ph%len(a)];top=not a[8:].any();c=cut(a);an(TL['DECO']+i*2,c[:2] if top else c[2:])
            stat('DC%d'%i,[TL['DECO']+i*2,TL['DECO']+i*2+1,255,255] if top else [255,255,TL['DECO']+i*2,TL['DECO']+i*2+1],p,5)
        for n,t in(('SPA','SPA'),('SPB','SPB')):
            if n in ART:a=ART[n][0];an(TL[t],cut(a[ph%len(a)]))
    m=layers.MAPS[s]()
    o=s*8192
    def w(off,d):
        d=bytes(d);DATA[o+off:o+off+len(d)]=d
    w(0,m.a.tobytes());assert m.a.size==3072
    for j in range(4):w(0xC00+j*64,kt[j])
    w(0xD00,kp);w(0xD40,kf);w(0xD80,kd);w(0xDC0,kc)
    w(0xE00,[0xFF if n in layers.EARTH else 0 for n in layers.KN]+[0]*(64-len(K)));w(0xE40,[0xFF if n=='ROCK' else 0 for n in layers.KN]+[0]*(64-len(K)))
    P=palettes.LAYER[s]
    p=[0]*128
    p[0],p[1]=m.start;p[2]=BD+palettes.THEME[s]*16;p[3]=2+s;p[4]=getattr(m,'liq',96);p[5]=getattr(m,'liqspd',14);p[6]=lp;p[7]=int(s==4);p[8]=int(s==3);p[9]=len(m.valves)
    for i,(x,y) in enumerate(m.valves):p[10+i]=x;p[13+i]=y
    p[16:24]=m.vl
    for i in range(4):p[24+i],p[28+i]=(m.sw[i] if i<len(m.sw) else (255,255))
    assert len(m.doors)<=16
    for i in range(16):p[32+i],p[48+i]=(m.doors[i] if i<len(m.doors) else (255,255))
    p[64]=16;c=m.cand[:16];assert len(c)==16,(s,len(c))
    for i,(x,y) in enumerate(c):p[65+i]=x;p[81+i]=y
    p[97],p[98]=m.relic;p[99]=int(s==4)
    w(0xE80,p)
    e=[]
    for t,x,y in m.en[:32]:e+=[t,x,y,0]
    w(0xF00,e+[0]*(128-len(e)));w(0xF80,P)
    preview[s]=(m,ART,P)
# ---------------------------------------------------------------- 文・題名・曲
def main():
    for s in range(6):build_layer(s)
    body,n=text.build(font.code);assert len(body)<=8192,len(body)
    DATA[25*8192:25*8192+len(body)]=body
    import title;tl=title.build(put,TITLE);DATA[24*8192:24*8192+len(tl)]=tl;assert len(tl)<=8192
    import items;ip=items.build(put,ITEM,s16);open(B/'itempal.bin','wb').write(bytes(ip))
    import panels;panels.main()
    import gendata;gendata.main()
    import music;sd,songs=music.build(DATA)
    open(B/'sounddata.inc','w').write(sd)
    H=[0]*128
    H[:32]=[hn['TOP']]*32;H[96:128]=[hn['BOT']]*32
    for x in(0,9,19,31):H[x]=hn['RIV'];H[96+x]=hn['RIV2']
    H[64+2]=hn['BICON'];H[64+9]=0;H[32+23]=hn['COIN'];H[64+2]=hn['BICON']
    s='; tools/assets.py が作る\n'
    for k,v in K.items():
        if not k.startswith(('LM','DC')):s+='K_%s=%d\n'%(k,v)
    for k,v in TL.items():s+='T_%s=%d\n'%(k,v)
    for k,v in SP.items():s+='SP_%s=%d\n'%(k,v)
    for k,v in hn.items():s+='HT_%s=%d\n'%(k,v)
    for k,v in text.N.items():s+='MSG_%s=%d\n'%(k,v)
    s+='NTEXT=%d\n'%n
    s+='GL_DAKU=%d\nGL_HAN=%d\nGL_0=%d\nGL_CUR=%d\n'%(font.IDX['゛'],font.IDX['゜'],font.IDX['0'],font.IDX['▶'])
    s+='HUDCHR=%d\nCHR_HERO=%d\nCHR_ITEM=%d\nCHR_LSPR=%d\nCHR_LAY=%d\nCHR_TITLE=%d\nBANK_TEXT=25\nBANK_PIC=24\n'%(HUDCHR,HERO,ITEM,LSPR,LAY,TITLE)
    s+='PICNAM=$A000\nPICPAL=$A400\nPICDAWN=$A420\n'
    for k,v in title.CONST.items():s+='TITLE_%s=%d\n'%(k,v)
    s+=songs
    s+='.macro HUDNAM\nhudnam: .byte '+','.join(map(str,H))+'\n.endmacro\n'
    open(B/'gen.inc','w').write(s)
    open(B/'chr.bin','wb').write(CHR);open(B/'data.bin','wb').write(DATA)
if __name__=='__main__':main()
