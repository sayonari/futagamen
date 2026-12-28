#!/usr/bin/env python3
"""電池の保存：書いている途中のどこで電源が切れても，前か後の正しい記録が残ることを確かめる"""
from hdlib import *
g=Game(ds=False);n=g.n;S0,S1=0x7E00,0x7F00
g.run(70);assert g.b('hassave')==0,'まっさらなのに記録がある'
g.begin()
def save():
    n.poke(0x718,7);n.poke(0x71C,(g.b(0x71D)+1)&255);g.run(3);assert g.b(0x71E)==0
def slot():return [bytes(int(x) for x in n.peek(a,64)) for a in(S0,S1)]
n.poke(L['st_val'],111);save();a=slot();n.poke(L['st_val'],222);save();b=slot()
ch=[i for i in(0,1) if a[i]!=b[i]];assert len(ch)==1,'2 か所を同時に書きかえている'
i=ch[0];old,new=a[i],b[i];base=(S0,S1)[i];order=[(62,0),(63,0)]+[(k,new[k]) for k in range(61,-1,-1)]+[(62,new[62]),(63,new[63])]
def boot(img):
    for s in(0,1):
        for k,v in enumerate(img[s]):n.wpoke((S0,S1)[s]+k,v)
    n.lib.retro_reset();g.run(40);return g.b('hassave'),g.b('st_val')
res=[]
for k in range(len(order)+1):
    img=[bytearray(x) for x in a]
    for p,v in order[:k]:img[i][p]=v
    h,v=boot(img);assert h==1 and v in(111,222),(k,h,v);res.append(v)
assert res[-1]==222 and res[0]==111
z=[bytearray(b'\xA7'*64)]*2;assert boot(z)[0]==0,'こわれた記録を読んだ'
# 続きから始める
img=[bytearray(x) for x in b];boot(img);g.run(40);g.run(3,'start');g.run(200);assert g.b('scene')==2
print('電池: 切れ目',len(order)+1,'か所すべて正しい記録に戻った．途中の値',res.count(111),'回は前，',res.count(222),'回は後')
