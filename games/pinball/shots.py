"""下画面を，実際にゲームを動かした RAM の値で撮る（確認用）．python3 games/pinball/shots.py → .cache/pinball/shots/_all.png，_game.png
流れ：開始 → 球を打ち出してフリッパーを動かす → 放置して落とす，をゲームオーバーまで．"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
g = G(); n = g.n
if not g.has("b1"): g.seq("w:150 start:8 w:300"); g.save("b1")
F = Feed(g); g.load("b1")
for i in range(100):
    n.hold("a") if i < 3 else n.hold(*(("left",) if i % 4 < 2 else ("a",))); F.run(24)
n.pad = 0; F.shot("01_play", "tab=0")
for i in range(300):
    n.hold("a") if (i // 3) % 2 else n.hold(); F.run(10)
F.shot("02_ball1", "tab=0")
for i in range(150):
    n.hold("a") if (i // 3) % 2 else n.hold(); F.run(10)
    if i % 100 == 99: print(i, "ball", n.ram[0x151], "play", n.ram[0x152])
n.pad = 0; F.run(60); F.tabs("03_end", 2)
contact2(4)
