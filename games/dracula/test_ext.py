"""正規SELECT操作のPPUとタッチを比較する．全6×6組，旧環境・拒否条件も検査．"""
import json,pickle,subprocess,sys
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw
sys.path.insert(0,'tools');import gamelib
from nesrun import Nes
C=Path('.cache/dracula');G=gamelib.game('dracula');P=gamelib.points(G,ext=True)
n=Nes(game='dracula');n.load_state(pickle.load(open(C/'start.st','rb')));n.run(1)
n.poke(0x3c,5);n.press('start',4,20)
states={};names={};frames=[]
for i in range(6):
 w=int(n.ram[0xac]);states[w]=n.save_state();names[w]=n.vpeek(0x2728,6)
 n.press('select',4,20)
h=subprocess.Popen(['node','tools/harness.js',G['theme_dist']],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True);assert h.stdout.readline().strip()=='ready'
def send(m):
 h.stdin.write(json.dumps(m)+'\n');h.stdin.flush();r=json.loads(h.stdout.readline());assert not r['err'],r;return r
try:
 for src in range(2,8):
  for dst in range(2,8):
   n.load_state(states[src]);n.run(1);send({'v':gamelib.read_all(n,P)})
   k=dst-2;r=send({'tap':[58+k%3*101,104+k//3*34]})
   assert len(r['w'])==(0 if src==dst else 7),r
   gamelib.write_all(n,r['w']);n.run(2)
   assert n.ram[0xac]==dst
   assert np.array_equal(n.vpeek(0x2728,6),names[dst]),(src,dst)
   if src==2:frames.append(n.frame.copy())
 # 接続から届く状態でガードを検査．
 n.load_state(states[2]);n.run(1);v=gamelib.read_all(n,P)
 for ch in [{'mode':4},{'transform':0x50},{'shots':[1,0,0,0]},{'stage':0}]:
  send({'v':dict(v,**ch)});assert not send({'tap':[159,104]})['w'],ch
 send({'v':dict(v,_ext=0)});assert send({'tap':[159,104]})['w']==[[0xac,3]]
 n.load_state(states[3]);n.press('start',4,20);pickle.dump(n.save_state(),open(C/'ext_play.st','wb'))
 im=Image.new('RGB',(768,480))
 for i,f in enumerate(frames):im.paste(Image.fromarray(f),(i%3*256,i//3*240))
 im.save(C/'shots/ext_weapons.png')
 n.load_state(pickle.load(open(C/'ext_coin.st','rb')));n.run(1)
 assert int(n.ram[0x5d])==1 and int(n.ram[0x5e])==0
 send({'v':gamelib.read_all(n,P)})
 print('PASS 36 weapon pairs; 4 refusal cases; legacy single-byte write; actual coin pickup state')
finally:h.terminate();h.wait()
