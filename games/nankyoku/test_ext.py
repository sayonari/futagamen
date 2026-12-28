"""実際の収集判定を通すため位置・時間だけ補助し，得点と収集イベントを照合．"""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'imagefight'))
from ext_testlib import *
t=Trial('nankyoku','n1');n=t.n
for f in range(500):
 r=n.ram;n.hold('up');n.poke(0xe1,0x40)
 if r[0xef] and 0x18<=r[0x77]<0x1e:n.poke(0xe1,max(0,int(r[0x267])-6))
 if f%180==0:n.poke(0xa9,9);n.poke(0xaa,7)
 n.run(1)
 if f%6==5:t.feed()
n.pad=0;d=t.feed()['state'];assert d['flags']==1 and d['fish']==2,d
assert d['score']==1300,d
t.capture();t.finish()
