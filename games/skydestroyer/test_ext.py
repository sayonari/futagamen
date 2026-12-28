"""得点表示は内部24ビット整数×10．実プレイの文字列と毎更新で照合．"""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'imagefight'))
from ext_testlib import *
t=Trial('skydestroyer','start');n=t.n
for i in range(160):
 d=t.run(6,('a',) if i%2 else ())
 if d['state']['score']:
  shown=int(''.join(str(int(c)-48 if 48<=c<=57 else 0) for c in n.ram[0x38:0x3e]))
  assert shown==d['state']['score'],(shown,d)
assert d['state']['score']>0
assert d['state']['high']>=d['state']['score'];t.capture();t.finish()
