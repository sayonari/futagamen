"""下画面を，実際にゲームを動かした RAM の値で撮る（確認用）．python3 games/devilworld/shots.py → .cache/devilworld/shots/_all.png，_game.png
流れ：1 PLAYER で開始 → 決まった乱数ででたらめに動く（何度かやられる）→ ゲームオーバーまで．"""
import sys, os, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
g = G(); n = g.n; random.seed(5)
if not g.has("d1"): g.seq("w:150 start:8 w:400"); g.save("d1")
F = Feed(g); g.load("d1")
for i in range(140):
    d = random.choice(["up", "down", "left", "right"]); n.hold(d, "a"); F.run(24)
    if i == 12: F.shot("01_right", "tab=0")
    if i == 60: F.shot("02_mid", "tab=0")
    if i == 97: F.shot("03_late", "tab=0")
n.pad = 0; F.run(600); F.tabs("04_over", 2)
contact2(4)
