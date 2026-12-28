"""題名・口上・番付・大団円の画（言葉も選べる）：python3 test/screens.py 出力.png [en]"""
from duo import *
import acts as AT
n = boot(); en = len(sys.argv) > 2; sh = []
while not rd(n, "io_cap"): n.run(1)
n.run(60)
if en: n.press("select", 4, 80)
sh.append(n.frame.copy()); n.press("start", 4, 150); sh.append(n.frame.copy()); n.press("a", 3, 60)
while rd(n, "io_mode") != 2: n.run(5)
a = Actor(n, 3); c = Crew(n, 3); f = 0
while f < 24000 and rd(n, "io_mode") != 3:
    m = rd(n, "io_mode"); (a.step() if m == 2 and not rd(n, "trans") else setattr(n, "pad", 0)); n.run(3); f += 3; c.step()
    if f == 420: sh.append(n.frame.copy())
    if rd(n, "b1nt") and len(sh) < 4: n.run(60); sh.append(n.frame.copy())
g = 0
while len(sh) < 5 and g < 900: g += 1; n.run(10); rd(n, "io_mode") == 3 and rd(n, "songid") == 12 and (n.run(150), sh.append(n.frame.copy()))
# 大団円：最後の場面の通番だけ書きかえて見る（検査のため）
n.poke(SYM["io_act"], 5); n.press("a", 3, 200); sh.append(n.frame.copy()); n.press("a", 3, 200); sh.append(n.frame.copy()); n.press("a", 3, 420); sh.append(n.frame.copy())
sheet(sh, sys.argv[1], 4, 1.5)
