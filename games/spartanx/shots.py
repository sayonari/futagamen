"""下画面を，実際にゲームを動かした RAM の値で撮る（確認用）．python3 games/spartanx/shots.py → .cache/spartanx/shots/_all.png，_game.png
流れ：1 階で敵を 6 人倒す → やられる →（階 $58 を 2 に書き換えて）3 階で再開 → 残り 1 人にしてやられ，ゲームオーバー．"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
g = G(); n = g.n
if not g.has("f1"): g.seq("w:150 start:5 w:60 start:5 w:350"); g.save("f1")
F = Feed(g); g.load("f1"); F.run(130)
for i in range(4):
    for k in range(8): F.act("left:2 b:4 w:8")
F.shot("01_play", "tab=0")
for i in range(4):
    for k in range(8): F.act("left:2 b:4 w:8")
F.shot("02_dying", "tab=0")
F.run(200); n.poke(0x58, 2); F.run(300); F.shot("03_floor3", "tab=0")
n.poke(0x4A5, 0x10); F.run(12); F.shot("04_boss", "tab=0")
n.poke(0x5C, 1); n.poke(0x4A6, 1); F.run(900)
F.tabs("05_over")
Feed.shot(type("E", (), {"steps": [], "n": n})(), "06_empty", "tab=0")
contact2(4)
