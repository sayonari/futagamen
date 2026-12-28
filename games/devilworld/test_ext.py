"""PPUの98ドットと取得数，聖書4冊，実際のフェーズ遷移を照合．"""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'imagefight'))
from ext_testlib import *
t=Trial('devilworld','d1');n=t.n
assert t.feed()['state']['dots']==98
for i in range(8):
 d=t.run(120,('a',('right','up','left','down')[i%4]));assert d['state']['dots']==98-int(n.ram[0xe4])
assert n.ram[0xe4]>0
# Xはスクロールを加えた中心座標と，衝突判定マスの中央で一致する．
assert d['state']['player'][0]==(((int(n.ram[0x604])+int(n.ram[0x44]))&255)//8)*8+4
t.capture()
# 完了数を入れてゲーム本来の遷移を起こす（公開UIは読むだけ）．
n.poke(0xe4,98);d=t.run(600);assert d['state']['phase']==2 and d['state']['books']==4,d
t.capture('ext_bible');t.finish()
