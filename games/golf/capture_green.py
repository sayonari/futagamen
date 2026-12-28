"""capture_holes.py の出発点（1番ホールのティー h1.st，グリーン上 h1e.st）を電源投入から作る．
capture_holes.py の make_states() は 1W のまま打つのでグリーンに乗らず，全ホールが1番の絵になる．
ここでは球をグリーンの手前に置き，PW（$17=$0B）で軽く打って乗せる"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from capture_holes import G, put
g = G(); n = g.n
g.seq("w:200 start:5 w:120 start:5 w:300"); g.save("h1")
g.load("h1"); n.poke(0x17, 0x0B); put(n, 187, 60); n.run(20)
g.seq("a:3 w:10 a:3 w:5 a:3 w:600")
assert n.ram[0x17] == 0x0E, "グリーンに乗らなかった"
g.save("h1e")
