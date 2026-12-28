"""通路を検証用に開け，同じ状態から移動距離が変わる番地を探す．"""
import sys,pickle
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT/'tools'))
from nesrun import Nes
n=Nes(game='bomberman2');n.run(5);n.load_state(pickle.load(open(ROOT/'.cache/bomberman2/ext_play.st','rb')))
for c in range(13):n.wpoke(0x6314+c,0)
s=n.save_state();r=n.peek(0,0x8000)
def trial(a=None,v=0):
 n.load_state(s)
 if a is not None:n.wpoke(a,v)
 n.hold('right');n.run(8);x=int(n.ram[0x91]);n.run(8);return x-24,int(n.ram[0x91])-24,int(n.ram[0x8e])
print('base',trial(),flush=True)
for a in list(range(0x40,0x100))+list(range(0x6200,0x6314)):
 if a in [0x8f,0x90,0x91,0x92,0x93]:continue
 for v in [1,2,3]:
  if r[a]==v:continue
  x,y,alive=trial(a,v)
  if alive==1 and x>8 and y>x and y<64:print(hex(a),int(r[a]),v,x,y,flush=True)
