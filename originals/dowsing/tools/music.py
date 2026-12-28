"""自作の曲と効果音．旋律は手書き，伴奏は和音の進行から作る．長さの単位は 16 分音符"""
import math,random
CPU=1789773
NN=dict(c=0,d=2,e=4,f=5,g=7,a=9,b=11)
BAR=16
def mml(s,o=5,l=4):
    """c d e.. 音 / # - 半音 / ' 上の段 , 下の段（その音だけ）/ 数字 長さ（1 2 4 8 16，付点 .）/ r 休み / o l @n > <"""
    out=[];i=0
    def num():
        nonlocal i
        j=i
        while i<len(s) and s[i].isdigit():i+=1
        return int(s[j:i]) if i>j else None
    def ln(d):
        nonlocal i
        n=num();v=16//n if n else d
        if i<len(s) and s[i]=='.':i+=1;v=v*3//2
        while i<len(s) and s[i]=='^':i+=1;v+=16//num()
        return v
    while i<len(s):
        c=s[i];i+=1
        if c=='|':
            t=sum(x[1] for x in out if x[0]!='i')
            if t%BAR:print('小節の長さ',t%BAR,s[max(0,i-26):i])
            continue
        if c in ' \n':continue
        if c=='o':o=num()
        elif c=='l':l=ln(4)
        elif c=='@':out.append(('i',num()))
        elif c=='>':o+=1
        elif c=='<':o-=1
        elif c=='r':out.append((None,ln(l)))
        elif c in NN:
            n=NN[c]+12*o+12
            while i<len(s) and s[i] in "#-',":
                n+={'#':1,'-':-1,"'":12,',':-12}[s[i]];i+=1
            out.append((n,ln(l)))
        else:raise ValueError((c,s[i-5:i+5]))
    return out
Q={'':(0,4,7),'m':(0,3,7),'7':(0,4,10),'m7':(0,3,10),'M7':(0,4,11),'sus':(0,5,7),'dim':(0,3,6),'9':(0,4,14),'m9':(0,3,14)}
def chord(c):
    r=NN[c[0].lower()];k=1
    if len(c)>1 and c[1] in'#b':r+=1 if c[1]=='#' else -1;k=2
    return r%12,Q[c[k:]]
def arp(ch,pat,step,o=4,bar=16,ins=3):
    """pat は和音の何番目か（. 休み）"""
    out=[('i',ins)]
    for c in ch.split():
        n=1
        parts=c.split('/')
        for q in parts:
            r,t=chord(q);tt=[t[0],t[1],t[2],12,12+t[1],12+t[2]]
            L=bar//len(parts);k=0
            while k<L:
                p=pat[(k//step)%len(pat)];d=min(step,L-k)
                out.append((None if p=='.' else r+tt[int(p)]+12*o,d));k+=d
    return out
def bass(ch,pat,step,o=3,bar=16,ins=0):
    out=[('i',ins)]
    for c in ch.split():
        parts=c.split('/');L=bar//len(parts)
        for q in parts:
            r,t=chord(q);tt={'0':0,'1':t[1],'2':t[2],'3':12,'-':-5,'7':10}
            k=0;last=None
            while k<L:
                p=pat[(k//step)%len(pat)];d=min(step,L-k)
                if p=='=' and out and out[-1][0]!='i':out[-1]=(out[-1][0],out[-1][1]+d)
                else:out.append((None if p=='.' else r+tt[p]+12*o,d))
                k+=d
    return out
DR={'.':None,'k':0,'s':1,'h':2,'o':3,'t':4,'c':5,'w':6}
def drum(pat,bars,fill=None,step=1):
    out=[]
    P=pat.replace(' ','')
    s=''.join((fill.replace(' ','') if fill and i%4==3 else P) for i in range(bars))
    for c in s:out.append((DR[c],step))
    m=[]
    for n,d in out:
        if n is None and m and m[-1][1]+d<=60:m[-1]=(m[-1][0],m[-1][1]+d)
        else:m.append((n,d))
    return m
def tr(n,k):return [(x[0]+k,x[1]) if x[0] not in('i',None) else x for x in n]
def echo(n,d=2,ins=4):
    return [(None,d),('i',ins)]+[x for x in n if x[0]!='i']
def ln(t):return sum(x[1] for x in t if x[0]!='i')
def fit(t,L):
    """長さをそろえる"""
    o=[];s=0
    for x in t:
        if x[0]=='i':o.append(x);continue
        d=min(x[1],L-s)
        if d<=0:break
        o.append((x[0],d));s+=d
    if s<L:o.append((None,L-s))
    return o
SONGS=[]
def song(name,bpm,p1,p2,tri,noi,intro=0,loop=True):
    L=max(ln(x) for x in(p1,p2,tri,noi));SONGS.append((name,bpm,[fit(x,L) if loop else x for x in(p1,p2,tri,noi)],intro,loop))
# ================================================================ 題名：月夜（イ短調）
A="@0 l4 o4 e. a8 b >c | c. <b8 a2 | g. >c8 d e | d2. r | e. d8 c <b | a. b8 >c <a | a f g# b | a2. r |"
Bm="> f. e8 d c | d. c8 <b g | >e <b g b | >c2 <a2 | a b >c d | <b >c d g | e d <b g# | a1"
ch="Am F C G Am F Dm/E Am F G Em Am F G C/E7 Am"
m=mml(A+Bm)
song('TITLE',84,m,arp(ch,'01213121',2,4),bass(ch,'0=======2=====0=',1,3),drum('........h.......',16))
# ================================================================ 1 ねっこの つち（ト長調・はずむ）
A="@0 l8 o4 d g r g b a g4 | b >d r <b >d4 <b4 | >e d c e d4 c4 | <a b >c <a >d4 r4 | <d g r g b a g4 | g b r >e d <b g4 | >c <b a >c <b a f# a | g4 d g g4 r4 |"
B="> e4. d c <b >c e | d4. c <a4 d4 | >d <b f# b >d4 f#4 | e4. d <b4 g4 | >c e g e c4 e4 | d f# a f# d4 c4 | <b a g b >d4 g4 | f#4 d c <a4 r4"
c1="G G C D G Em Am/D G";c2="C D Bm Em C D G D7"
m=mml(A+B);m2=mml(A+A)
song('S1',138,mml(A+A+B+B),arp(c1+' '+c1+' '+c2+' '+c2,'.1.2.1.2',2,4),bass(' '.join([c1,c1,c2,c2]),'0.0.2.0.0.0.2.-.',1,3,ins=2),drum('k.h.s.h.k.k.s.h.',32,'k.h.s.h.k.s.s.ss'))
# ================================================================ 2 みずの みち（ニ長調・三拍子）
A="@0 l4 o5 f#2 d | e2 c# | d c#8 <b8 f# | a2. | b >d g | f# e8 d8 <a | g b >e | c#2. | f#2 a | g f#8 e8 c# | d f# b | a2. | g f#8 e8 d | e c# <a | >d2. | r2. |"
B="b2 a8 g8 | a2 f# | g2 f#8 e8 | f#2 d | e2 d8 e8 | f#2 a | g# f# e | a2. | b2 >d | c#2 <a | b2 a8 g8 | f#2. | g a b | a f# d | e2 c# | d2."
BAR=12
ca="D A Bm F#m G D Em A D A Bm F#m G A D D";cb="G D Em Bm Em D E A G F#m Em Bm G D A D"
song('S2',116,mml(A+B),arp(ca+' '+cb,'012345 432101 ',2,3,12,1).copy() if 0 else arp(ca+' '+cb,'013431',2,4,12,1),bass(ca+' '+cb,'0===2=2=2=2=',1,3,12),drum('........h...',32))
BAR=16
# ================================================================ 3 ながれる すな（ホ・砂漠の音階）
A="@0 l8 o5 e f g# f e4 r e | f e d c <b4 r4 | >c d e d c <b a b | g#2 r g# a b | >e f g# a g#4 f4 | a g# f e f e d c | <b >c d f e d c <b | >e2 r2 |"
B="a4. g# a b >c4 | <b a g# f e4 r4 | f4. e f a >c4 | <b g# f g# e4 r4 | a4. b >c <b a4 | g#4. a b a g#4 | f e d c d e f g# | e2 r2"
c1="E E F E E F E E";c2="Am E F E Am E Dm E"
song('S3',118,mml(A+A+B+B),arp(' '.join([c1,c1,c2,c2]),'0.20.202',2,3,ins=3),bass(' '.join([c1,c1,c2,c2]),'0..0..0.0..0.2..',1,3,ins=2),drum('k..tk.s.k.t.s.t.',32,'k..tk.s.k.tts.tt'))
# ================================================================ 4 ひかりごけ（ロ短調・しずく）
A="@1 l4 o5 f#2. c# | d1 | g2 f# e | c#1 | d c# <b f# | g2 b2 | e f# g b | a#1 | > f#2. b | a2 f#2 | g f# e d | c#1 | d f# b a | g2 e2 | c# d e c# | <b1"
c1="Bm9 Bm G F#7 Bm G Em F#7 Bm9 D G F#7 Bm G F#7 Bm"
song('S4',78,mml(A),arp(c1,'0.2.4.2.5.4.2.4.',1,4,ins=5),bass(c1,'0===========2===',1,3),drum('w...........h...',16))
# ================================================================ 5 ひの かまど（ニ短調・急ぐ）
A="@0 l8 o5 d r d f r e d c | <a4 >d4 f4 e d | d r d f r g f d | e4 c4 g4 e4 | a4. g f e d f | g4. f d <a# g4 | a >c# e g f e c# e | d2 r2 |"
B="> c4 <a4 f4 a4 | g4 e4 c4 e4 | a#4 g4 d4 g4 | a2 f2 | d f a# f d4 f4 | e g >c <g e4 g4 | a4 g f e4 c#4 | <a2 r2"
c1="Dm Dm Bb C Dm Gm A7 Dm";c2="F C Gm Dm Bb C A7 A7"
song('S5',152,mml(A+A+B+B),arp(' '.join([c1,c1,c2,c2]),'01210121',2,4,ins=3),bass(' '.join([c1,c1,c2,c2]),'0.0.3.0.0.0.3.2.',1,3,ins=2),drum('k.h.s.hkk.k.s.h.',32,'k.h.s.hkk.s.ssss'))
# ================================================================ 6 だいちの へや（題名の旋律をハ短調で，重く）
A="@0 l4 o4 g. >c8 d e- | e-. d8 c2 | <b-. >e-8 f g | f2. r | g. f8 e- d | c. d8 e- c | c <a- b >d | c2. r |"
B="a-. g8 f e- | f. e-8 d <b- | >g d <b- >d | e-2 c2 | c d e- f | d e- f b- | g f d <b | >c1"
c1="Cm Ab Eb Bb Cm Ab Fm/G Cm Ab Bb Gm Cm Ab Bb G7 Cm"
song('S6',104,mml(A+B),arp(c1,'0123 2101 ',2,3,ins=3) if 0 else arp(c1,'01232101',2,4,ins=3),bass(c1,'0..00.0.0..0-.2.',1,3,ins=2),drum('k...s..kk.k.s...',16,'k...s..kk.tts.tt'))
# ================================================================ 掘り出した！ → 鑑定の間の静かなくり返し
fan="@0 l16 o4 g >c e g >c4. r8 <"
box="@1 l8 o5 e4 g c e4 g4 | r e f e d c <b4 | >f4 a d f4 a4 | r8 g a g f e d4 | e4 g >c <b4 g4 | a4 e c <a4 >c4 | d f e d c <b a b | >c2 r2"
cc="C G Dm G C Am Dm/G C"
song('FOUND',112,mml(fan)+[(None,2)]+mml(box),[('i',2)]+mml("@0 o3 l16 e g >c e g4. r8")+[(None,2)]+arp(cc,'0.2.4.2.',2,4,ins=5),mml("o3 l4 c c4. r8")[:2]+[(None,4)]+bass(cc,'0=======2=======',1,3),drum('sssss...........',1)[:]+drum('................',8),intro=16)
# ================================================================ ともしび
rel="@0 l8 o4 e a b >c# e4 a4 | g#4 e4 f#4 b4 | a1 | r1 |"
song('RELIC',96,mml(rel+"@1 l4 o5 c#. d8 e a | g#2 e2 | f#. e8 d c# | <b1 "),arp("A E D/E A A E D E",'01234321',1,4,ins=5),bass("A E D/E A A E D E",'0===============',1,3),drum('................',8),intro=64)
# ================================================================ にげろ（ホ短調）
A="@0 l8 o5 e e g e b e a g | f# f# a f# >c <b a f# | g g b g >e d c <b | b a g f# d#4 b4 | e e g e b e a g | a b >c <b a g f# a | g f# e g f# e d# f# | e4 r e e4 r4 |"
c1="Em D C B7 Em Am C/B7 Em"
song('ESCAPE',184,mml(A+A),arp(c1+' '+c1,'0202020201010101',1,4,ins=3),bass(c1+' '+c1,'0.0.0.0.0.0.0.0.',1,3,ins=2),drum('k.s.k.s.k.s.k.ss',16))
# ================================================================ 夜明け（ハ長調）
A="@0 l4 o4 g. >c8 d e | e. d8 c2 | <b. >d8 e f | e2. r | e. f8 g a | a. g8 f e | d f e d | c2. r |"
B="a. g8 f a | g. e8 c e | f. e8 d f | e2 c2 | <a >c f a | g f d <b | >c2 e2 | c1"
c1="C F G C Am F Dm/G C F C Dm Am F G C C"
song('ENDING',92,mml(A+B),arp(c1,'01232123',2,4,ins=3),bass(c1,'0=====0=2=====2=',1,3),drum('k...h...s...h...',16))
# ================================================================ たおれた
song('OVER',100,mml("@0 l8 o5 e d c <b a4 e4 a2 r2"),mml("@2 l8 o4 c <b a g# e4 e4 c2 r2"),mml("o2 l4 a g f e a2 r2"),drum('................',2),loop=False)
# ---------------------------------------------------------------- 音色：1 コマごとの 太さ<<6|音量
def E(d,v):return [(a<<6)|b for a,b in zip(d+[d[-1]]*(len(v)-len(d)),v)]+[0xFF]
INS=[E([1,2,2],[13,13,12,11,10,10,9,9,8,8,8,7]),            # 0 主旋律
 E([0],[13,12,10,9,8,8,7,7]+[6]*5+[5]*7+[4]*9+[3]*10+[2]*10+[1]*8),         # 1 鈴
 E([2],[3,5,6,6,5,5]),                                       # 2 ふくらみ
 E([1,0],[8,7,6,5,4,4,3,3,2,2,1,1,0]),                       # 3 はじく
 E([1],[4,4,4,3,3]),                                         # 4 こだま
 E([2,1,0],[6,5,4,4,3,3,2,2,2,1,1,1,0])]                     # 5 しずく
# 雑音の打楽器：音量<<4|周期
DRUM=[[0xBC,0x9D,0x6E,0x3E],[0xC6,0xA5,0x86,0x67,0x46,0x37,0x27,0x17],[0x52,0x31,0x12],[0x62,0x52,0x42,0x32,0x32,0x22,0x22,0x12,0x12],[0x99,0x7A,0x5B,0x3B,0x2C],[0xA2]+[0x72,0x62,0x52,0x42,0x42,0x32,0x32,0x22,0x22,0x12,0x12],[0x14,0x24,0x34,0x34,0x24,0x24,0x14,0x14]]
# ---------------------------------------------------------------- 効果音
def per(f):return max(8,min(2047,int(CPU/16/f-1)))
def pul(L):
    """(周波数,音量,太さ) の列"""
    o=[]
    for f,v,d in L:p=per(f);o+=[(d<<6)|0x30|int(v),p&255,p>>8]
    return o+[0xFF]
def noi(L):
    o=[]
    for v,p in L:o+=[0x30|int(v),p]
    return o+[0xFF]
def sweep(f0,f1,n,v0,v1,d=2,g=None):return [(f0*(f1/f0)**(i/max(1,n-1)),v0+(v1-v0)*i/max(1,n-1),d) for i in range(n)]
def ns(o,n=4,v=10,d=2):return [(440*2**((o-69)/12),max(1,v-i*1.2),d) for i in range(n)]
def dig(k):return pul(sweep(150*2**(k/12*1.4),62*2**(k/12*1.4),7,11,2,1)),noi([(13,7-(k>4)),(11,9),(9,10),(7,11),(5,11),(3,12),(2,12)])
SFX=dict(
JUMP=(pul(sweep(180,520,10,8,3,1)),None),SWIM=(pul(sweep(420,240,9,6,1,2)),None),LAND=(None,noi([(7,12),(5,13),(2,14)])),STEP=(None,noi([(3,9),(1,11)])),
PEG=(pul(ns(76,3,9,0)+ns(81,3,7,0)),noi([(6,5),(2,6)])),
**{'DIG%d'%k:dig(k) for k in range(8)},
CRACK=(pul(sweep(240,90,6,10,3,0)),noi([(14,5),(12,6),(9,8),(7,9),(5,10),(4,10),(2,11)])),CLANG=(pul([(1760,11,0),(1318,9,0),(1760,7,0),(1318,5,0),(1760,3,0),(1318,2,0)]),noi([(9,2),(4,3)])),
SWISH=(None,noi([(2,4),(4,3),(5,3),(3,4),(1,5)])),SAND=(None,noi([(4,5),(5,4),(6,4),(5,5),(5,4),(4,4),(3,5),(3,4),(2,4),(1,5)])),RUMBLE=(None,noi([(5+(i%3),14-(i%2)) for i in range(40)])),
FALL=(pul(sweep(700,160,22,6,3,1)),None),THUD=(pul(sweep(120,46,8,13,4,2)),noi([(15,13),(13,14),(11,14),(9,15),(7,15),(5,15),(3,15),(2,15)])),HURT=(pul(sweep(620,130,16,12,4,0)),noi([(10,8),(8,9),(5,10),(3,11)])),
SPLASH=(None,noi([(8,3),(11,4),(12,5),(10,6),(9,5),(7,4),(6,5),(5,4),(4,3),(3,3),(2,2),(1,2)])),GEM=(pul(ns(83,4,9)+ns(88,8,9)),None),BAT=(pul(ns(72,3,9,1)+ns(76,3,9,1)+ns(79,3,9,1)+ns(84,6,9,1)),None),HEART=(pul(ns(79,5,9)+ns(83,5,9)+ns(86,9,9)),None),
KILL=(pul(sweep(300,1200,6,11,8,1)+sweep(900,200,8,8,2,1)),noi([(11,6),(8,8),(5,9)])),BATF=(pul(sum([[(900,5,0),(1200,3,0)] for _ in range(5)],[])),None),FIRE=(None,noi([(4,8),(7,7),(9,6),(10,7),(9,8),(8,9),(6,10),(4,11),(3,12),(2,12)])),ARROW=(pul(sweep(1500,700,7,7,2,0)),noi([(6,1),(3,2)])),
VALVE=(pul(sum([[(196,8,2),(185,8,2),(174,5,2),(0+165,3,2)] for _ in range(5)],[])),noi([(6,8),(3,9),(1,9),(0,9)]*5)),SWITCH=(pul(ns(60,3,11,0)+ns(67,6,10,0)),noi([(8,4),(3,6)])),DOOR=(pul(sweep(90,55,34,9,5,2)),noi([(8 if i%4<2 else 5,13) for i in range(34)])),
GLOW=(pul(sum([ns(n,3,8,2) for n in(74,78,81,86,90)],[])),None),PING=(pul([(1480,10*.93**i,2) for i in range(26)]),None),MOLE=(pul(sweep(700,1100,4,8,6,1)+sweep(600,1300,6,8,3,1)),None),TALK=(pul(ns(81,3,6,2)),None),TYPE=(pul([(880,4,2),(880,2,2)]),None),
LIFT=(pul(sweep(90,360,50,8,5,1)),noi([(4,10),(2,11)]*20)),PAUSE=(pul(ns(76,3,8)+ns(72,3,8)+ns(76,5,8)),None),GRADE=(pul(ns(72,4,10,1)+ns(76,4,10,1)+ns(79,4,10,1)+ns(84,4,10,1)+ns(88,12,11,1)),None),RUB=(None,noi([(3,3),(5,2),(4,3),(2,2)])))
def pack(tr,base):
    """列 → バイト"""
    o=bytearray();cur=None;tie=None
    def L(d):
        nonlocal cur
        if d!=cur:o.append(0x80|(d-1));cur=d
    for n,d in tr:
        if n=='i':o.append(0xC0|d);continue
        first=True
        while d>0:
            q=min(d,64);L(q);o.append(0x60 if n is None or not first else n);d-=q;first=False
    return bytes(o)
def build(DATA):
    names=[s[0] for s in SONGS];bank=8;off=0;ptrs=[];banks=[];tm=[]
    for name,bpm,tr4,intro,loop in SONGS:
        blob=[]
        for ci,t in enumerate(tr4):
            t=[(x if x[0] in('i',None) else (x[0]-24+(12 if ci==2 else 0),x[1])) if ci<3 else x for x in t]
            for x in t:assert x[0] in('i',None) or 0<=x[0]<96,(name,ci,x)
            # くり返しの頭
            a=[];b=[];s=0
            for x in t:
                if s<intro:
                    if x[0]=='i':a.append(x);continue
                    if s+x[1]>intro:
                        a.append((x[0],intro-s));b.append((None,x[1]-(intro-s)));s+=x[1];continue
                    a.append(x);s+=x[1]
                else:b.append(x)
            if b and b[0][0]!='i' and ci<3:
                last=[x for x in a if x[0]=='i'];b=(last[-1:] if last else [])+b
            blob.append((pack(a,0),pack(b,0)))
        size=sum(len(a)+len(b)+3 for a,b in blob)
        if off+size>8192:bank+=1;off=0
        p=[]
        for a,b in blob:
            ad=0x8000+off;p.append(ad);lp=ad+len(a);d=a+b+(bytes([0xF0,lp&255,lp>>8]) if loop else b'\xff')
            DATA[bank*8192+off:bank*8192+off+len(d)]=d;off+=len(d)
        ptrs+=p;banks.append(bank);tm.append(max(1,min(255,round(bpm*4*256/3600))))
    assert bank<24
    s='songbank: .byte %s\nsongtempo: .byte %s\nsongptr: .word %s\n'%(','.join(map(str,banks)),','.join(map(str,tm)),','.join(map(str,ptrs)))
    def tbl(pre,rows):
        o=''
        for i,r in enumerate(rows):o+='%s%d: .byte %s\n'%(pre,i,','.join(map(str,r)))
        return o
    s+=tbl('ins_',INS)+'insl: .byte %s\ninsh: .byte %s\n'%(','.join('<ins_%d'%i for i in range(len(INS))),','.join('>ins_%d'%i for i in range(len(INS))))
    s+=tbl('drm_',[d+[255] for d in DRUM])+'druml: .byte %s\ndrumh: .byte %s\n'%(','.join('<drm_%d'%i for i in range(len(DRUM))),','.join('>drm_%d'%i for i in range(len(DRUM))))
    P=[min(2047,round(CPU/16/(440*2**((n+24-69)/12))-1)) for n in range(96)]
    s+='notel: .byte %s\nnoteh: .byte %s\n'%(','.join(str(p&255) for p in P),','.join(str(p>>8|8) for p in P))
    K=list(SFX);seen={}
    tab={'a':[],'b':[]}
    for k in K:
        for j,c in enumerate('ab'):
            d=SFX[k][j]
            if d is None:tab[c].append('0');continue
            t=tuple(d)
            if t not in seen:seen[t]='sfd_%d'%len(seen);s+='%s: .byte %s\n'%(seen[t],','.join(map(str,d)))
            tab[c].append(seen[t])
    for c in 'ab':
        s+='sfx%sl: .byte %s\nsfx%sh: .byte %s\n'%(c,','.join('<'+x for x in tab[c]),c,','.join('>'+x for x in tab[c]))
    s+='HUDNAM\n'
    g=''.join('SFX_%s=%d\n'%(k,i) for i,k in enumerate(K))+''.join('SONG_%s=%d\n'%(n,i+1) for i,n in enumerate(names))
    return s,g
if __name__=='__main__':
    for n,b,t,i,l in SONGS:print(n,b,[ln(x) for x in t],[(min(v),max(v)) for v in ([x[0] for x in y if x[0] not in('i',None)] for y in t[:3])],'%.1f 秒'%(ln(t[0])/(b*4/60)))
