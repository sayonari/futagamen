"""移動段階の実変位，ラウンド表示値，BCDハイスコアを実メモリで確認．"""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'imagefight'))
from ext_testlib import *
t=Trial('insectorx',None);n=t.n
n.run(400);n.press('start',5,130);n.press('a',5,25);n.press('a',5,25);n.run(600);t.feed()
st=n.save_state();dist=[]
for speed in range(4):
 n.load_state(st);n.poke(0xce,speed);n.run(1);x=int(n.ram[0xd1]);n.hold('left');n.run(20);n.pad=0;dist.append(x-int(n.ram[0xd1]))
assert dist==sorted(set(dist)),dist
n.load_state(st);d=t.run(120,('b',));assert d['state']['stage']==1
assert d['state']['high']>=30000
# アイテム取得後と同じ装備欄を設定し，ゲームの弾表示を撮る．ユーザー向け書き込みではない．
n.poke(0xcb,0x80);n.poke(0xcc,2);n.poke(0xcd,1);n.poke(0xce,2)
d=t.run(40,('b',));assert d['state']['eq']==[2,1,2];t.capture('ext_equipment')
n.load_state(st);t.run(180,('b',));t.capture();print('移動段階の変位',dist);t.finish()
