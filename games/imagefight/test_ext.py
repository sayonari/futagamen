"""python3 games/imagefight/test_ext.py．スピードの実書き込みと移動量，編隊・得点を検証．"""
from ext_testlib import *
t=Trial('imagefight','ext_fresh');n=t.n;st=n.save_state();dist=[]
for speed in range(4):
 n.load_state(st);t.feed();r=t.ask({'tap':[280,182-speed*38]})
 assert r['w']==([] if speed==0 else [[0x400,speed]]),r
 gamelib.write_all(n,r['w']);n.run(1);x=int(n.ram[0x402]);n.hold('right');n.run(20);n.pad=0;dist.append(int(n.ram[0x402])-x)
assert dist==[30,40,55,75],dist
n.load_state(st)
for a,v in [(0x404,1),(0x405,0),(0x408,1),(0x409,1),(0x40c,1),(0x40d,0)]:n.poke(a,v)
t.run(24);d=t.feed()['state'];assert [p['color'] for p in d['pods']]==['青','赤','青'];t.capture()
# 6桁の数字列と末尾の固定0（$F223 のスプライト配列）．
for i in range(6):n.poke(0x338+i,i+1)
d=t.feed()['state'];assert d['score']==6543210,d
# デモ・タイトルでは速度を書かない．
v=dict(t.v,demo=1);t.ask({'v':v});assert not t.ask({'tap':[280,68]})['w']
print('速度',dist);t.finish()
