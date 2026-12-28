"""調査用：残機を書き足しながら（確認用）自動操作で進め，ステージ・自機の状態（$79）・チャレンジングステージの命中数（$C4）などの変化を記録する．
  .cache/venv/bin/python games/galaga/probe_stage.py"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
nes = boot(); prev = nes.ram; fr = []; W = (0x79, 0x483, 0x464, 0x477, 0xC6, 0x62, 0x7A)
def num(r, a, n): return int("".join(str(int(x) & 15) for x in r[a:a + n]))
for f in range(40000):
    pad = (("a",) if f % 6 < 3 else ()) + (("left",) if f % 200 < 80 else ("right",) if 100 <= f % 200 < 180 else ())
    nes.poke(0x487, 3); nes.poke(0x485, 3)
    nes.hold(*pad); nes.run(1); r = nes.ram
    for a in W:
        if r[a] != prev[a]: print("f%d $%03X: %d→%d  （ステージ %d，$79=%d，$C4=%d，撃 %d 当 %d）" % (f, a, prev[a], r[a], num(r, 0x480, 3), r[0x79], r[0xC4], num(r, 0x4A0, 8), num(r, 0x4A8, 8)))
    if r[0xC4] != prev[0xC4] and r[0xC4] in (1, 10, 20, 30, 40): print("f%d $C4=%d" % (f, r[0xC4]))
    if prev[0x464] != r[0x464] or (r[0x483] == 3 and f % 300 == 0 and len(fr) < 11): fr.append(nes.frame.copy())
    if r[0x483] == 4 and prev[0x483] == 3: save(nes, "after_challenge"); fr.append(nes.frame.copy()); break
    if r[0x483] == 3 and prev[0x483] == 2: save(nes, "challenge_start")
    prev = r
montage(fr[:16], "ga_challenge.png", 4)
