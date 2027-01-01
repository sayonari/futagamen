"""拡張盤面：途中接続・出口・敵撃破・速度・旧環境を実ゲームで確かめる．"""
import json,subprocess,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT/'tools'))
from nesrun import Nes
import gamelib
(ROOT/'.cache/bomberman2').mkdir(parents=True,exist_ok=True)
n=Nes(game='bomberman2');g=gamelib.game('bomberman2');n.run(200)
for delay in [60,120,120]:n.press('start',5,delay)
for _ in range(2000):
 if n.ram[0x31]==1 and n.ram[0x8e]==1:break
 n.run(1)
assert n.ram[0x31]==1 and n.ram[0x8e]==1, '1-1の起動に失敗'
n.run(30);s=n.save_state()
p=subprocess.Popen(['node',str(ROOT/'games/bomberman2/harness.js'),g['theme_dist']],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True);assert p.stdout.readline().strip()=='ready'
pts=gamelib.points(g,ext=True)
def ask(v=None):
 v=v or gamelib.read_all(n,pts);p.stdin.write(json.dumps({'v':v})+'\n');p.stdin.flush();o=json.loads(p.stdout.readline());assert not o['err'],o['err'];assert not o['w'];return o['dbg']
try:
 d=ask();v=gamelib.read_all(n,pts);ex=[{'r':r,'c':c} for r in range(11) for c in range(29 if v['wide'] else 13) if v['board'][r*32+c]&15==2]
 assert d['cur']['exit']==ex[0] and d['cur']['mid'];assert d['enemyLeft']==3
 # 下画面を途中から開いても，作業用の古い出口番地を使わない．
 ask(dict(v,ex=0,ey=0,ea=0));assert ask()['cur']['exit']==ex[0]
 (ROOT/'.cache/bomberman2/ext_real.json').write_text(json.dumps(v));n.screenshot(str(ROOT/'.cache/bomberman2/ext_test_top.png'),2)
 n.press('a',3,3);n.hold('down');n.run(30);n.pad=0;n.run(80)
 for f in range(20):
  for a,x in [(0x626b,24),(0x6275,0),(0x627f,24),(0x6289,1),(0x6293,1)]:n.wpoke(a,x)
  n.run(6);d=ask()
 assert d['defeated']==1 and d['enemyLeft']==2,d
 n.screenshot(str(ROOT/'.cache/bomberman2/ext_enemy_defeated.png'),2)
 print('PASS mid-session exit, real explosion kill',d['defeated'],d['enemyLeft'])
 distances=[]
 for speed in range(4):
  n.load_state(s)
  for c in range(13):n.wpoke(0x6314+c,0)
  n.poke(0xa5,speed);n.hold('right');n.run(8);x=int(n.ram[0x91])-24;n.run(8);y=int(n.ram[0x91])-24
  assert (x,y)==(8+2*speed,16+4*speed);distances.append([speed,x,y])
 print('PASS speed $A5 (8/16 frames)',distances)
 n.load_state(s);n.run(1);v=gamelib.read_all(n,pts);v['_ext']=0;d=ask(v);assert d['enemyLeft'] is None
 print('PASS ext=false; no theme writes')
finally:p.terminate();p.wait()
