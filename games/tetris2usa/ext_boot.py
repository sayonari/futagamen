"""セーブステート不要の1人用・ラウンド1起動（試験専用）．"""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'tools'))
from nesrun import Nes

def boot(wait=10):
 gid=Path(__file__).resolve().parent.name
 (ROOT/'.cache'/gid).mkdir(parents=True,exist_ok=True)
 n=Nes(game=gid);n.run(300)
 for mode,delay in [(3,60),(7,120)]:
  for _ in range(20):
   if n.ram[0x4b]==mode:break
   n.press('start',5,60)
  assert n.ram[0x4b]==mode, '起動手順が合わない'
  n.run(delay)
 n.press('a',3,wait)
 assert n.ram[0x340]==0 and n.ram[0x480]==0
 return n
