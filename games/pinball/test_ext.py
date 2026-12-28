"""1枚ずつ実際のカード描画処理を通し，卵・的とボーナス表示を照合．"""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'imagefight'))
from ext_testlib import *
t=Trial('pinball','b1');n=t.n;st=n.save_state()
# $D3 は札に触れたイベント．同時に1ビットだけを立てる．
for i in range(5):
 n.poke(0xd3,128>>i);d=t.run(6);assert sum(d['state']['cards'])==i+1,d
 t.capture('ext_cards_'+str(i))
# 自然に進めた既存の下台ステートで，卵・ひよこ・消灯を読み分ける．
n.load_state(pickle.load(open(t.cache/'b2.st','rb')));t.run(1)
d=t.feed();assert sorted(d['state']['eggs'])==[0,6,255],d
t.capture('ext_eggs')
# 穴に入ったイベントを立てて，通常のアニメーションからボーナス面へ遷移させる．
n.load_state(pickle.load(open(t.cache/'b2.st','rb')))
for a,v in [(0xd2,0x81),(0x23,0),(0x24,0)]:n.poke(a,v)
for i in range(360):
 t.run(1)
 if n.ram[0xbf]==2:break
assert n.ram[0xbf]==2
t.run(15)
for col,bit in enumerate([128,64,32]):
 n.poke(0xd8+col,bit);t.run(1)
 assert n.ram[0x136+col*4+col]==1
t.run(8);t.capture('ext_bonus')
n.load_state(pickle.load(open(t.cache/'b2.st','rb')));t.run(1);t.capture();t.finish()
