#!/usr/bin/env python3
"""宝の置き場所の候補 16×6 が，すべて掘って届く場所かを地図の上で確かめる"""
from hdlib import *
bad=[]
for s in range(6):
    m=layers.MAPS[s]();a=m.a.copy()
    for n in('DOOR0','DOOR1','DOOR2'):a[a==K[n]]=0        # とびらは開けられる
    g=Game.__new__(Game);g.ymax=47;g.map=lambda:a
    g.b=lambda q,n=1:dict(liq=96,liqk_lava=0,pst=1).get(q,0);sx,sy=m.start;g.cell=lambda:(sx,sy+1)
    ok=lambda x,y:g.plan(lambda i,j:(i,j)==(x,y)) is not None
    for t in m.cand+[m.relic,m.exit]:
        x,y=t
        # その場に立つ／真下から上へ掘る／横から（足もとか頭の高さ）
        if not(ok(x,y) or ok(x,y+2) or any(ok(x+d,y+e) for d in(-1,1) for e in(0,1))):bad.append((s+1,t))
print('届かない場所',bad);assert not bad
