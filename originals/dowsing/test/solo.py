#!/usr/bin/env python3
"""下画面なし：ボタンだけで 音波・みがき・モグの操作・1 層目の通しができるか"""
from hdlib import *
g=Game(ds=False);g.begin();g.run(120)
b=g.b('st_bat');g.run(5,'select');g.run(5);assert g.b('st_bat')==b-8 and g.b('st_ping')>0;print('SELECT 短押し：音波 OK')
n=0
for i in sorted(range(6),key=lambda i:g.b('try',6)[i]):
    if n==2:break
    r=g.goto(g.b('trx',6)[i],g.b('try',6)[i],limit=7000)
    if r==4:
        for _ in range(400):
            g.run(1)
            if g.b('stimer')==255:break
        for _ in range(8):g.run(2,'a');g.run(4)
        assert g.b(0x730+g.b('st_last'))==3;n+=1
        for _ in range(200):
            g.run(1)
            if g.b('scene')==2:break
print('A 連打：みがき OK',n,'個')
def cells(k):ys,xs=(g.map()==K[k]).nonzero();return int(xs[0]),int(ys[0])
g.goto(*cells('RELIC'));g.run(3);g.run(3,'up');g.run(420);assert g.b('st_relic')==1 and g.b('scene')==2
g.goto(*cells('EXIT1'));g.run(3);g.run(3,'up');g.run(260);assert g.b('layer')==1 and g.b('scene')==2;print('1 層目を抜けた',g.tick,'コマ')
# 水門は上キーで回せる
x,y=[(int(a),int(b)) for b,a in zip(*(g.map()==K['VALVE']).nonzero())][0];g.goto(x,y);g.run(3);l=g.b('liqt');g.run(3,'up');g.run(3);assert g.b('liqt')!=l;print('水門：上キー OK')
# モグ（3 層目へ．開発用に層だけ書き換える）
g.n.poke(L['layer'],1);g.n.poke(L['scene'],5);g.n.poke(L['stimer'],0);g.run(300)
g.run(20,'select');x0=g.b('mo_x');g.run(50,'select','right');x1=g.b('mo_x');g.run(10);assert x1>x0 and g.b('moview')==0;print('SELECT 長押し：モグ OK',x0,'→',x1)
