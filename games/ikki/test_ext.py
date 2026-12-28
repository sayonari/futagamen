"""画面外の小判座標へ位置を合わせ，元の取得処理で8枚集めて面遷移を確認．"""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'imagefight'))
from ext_testlib import *
t=Trial('ikki','i2');n=t.n;assert len(t.feed()['state']['coins'])==8
st=n.save_state()
for i in range(8):
 a=n.ram;o=0x2c2+i*4;x=int(a[o+1])+(int(a[o])&1)*256;y=int(a[o+2])+((int(a[o])>>1)&1)*256-12
 for attempt in range(40):
  n.poke(0xc1,max(0,min(238,y-100)))
  for addr,val in [(0x26,x&255),(0x27,x>>8),(0x28,y&255),(0x29,y>>8)]:n.poke(addr,val)
  t.run(1)
  if not n.ram[o]&128:break
 assert not n.ram[o]&128,(i,n.ram[o])
assert len(t.feed()['state']['coins'])==0
t.capture('ext_all_coins');t.run(900);assert n.ram[0x28e]>=1
t.capture('ext_next_stage')
for effect in [64,32,16]:
 n.load_state(st);n.poke(0xc4,effect);n.poke(0xc3,96);t.run(6)
 assert n.ram[0xc4]&effect
 t.capture('ext_effect_'+str(effect))
n.load_state(st);t.feed();t.run(12);t.capture();t.finish()
