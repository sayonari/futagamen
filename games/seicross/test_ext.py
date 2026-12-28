"""距離の実際の桁上がりから次の周回難度へ進むことを検証．"""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'imagefight'))
from ext_testlib import *
t=Trial('seicross','start');n=t.n;t.run(60);st=n.save_state()
for cycle,want in [(0,1),(1,2),(2,2)]:
 n.load_state(st);n.poke(0x61d,cycle);n.poke(0x61e,254);n.poke(0x61f,107);d=t.run(3)
 assert n.ram[0x61d]==want and n.ram[0x61f]==0
 assert d['state']['stage']==want+1
 t.capture('ext_cycle_'+str(cycle))
n.load_state(st);t.run(240,('a',));t.capture();t.finish()
