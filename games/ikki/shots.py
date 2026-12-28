"""下画面を，実際にゲームを動かした RAM の値で撮る（確認用）．python3 games/ikki/shots.py → .cache/ikki/shots/_all.png，_game.png
流れ：開始 → 決まった乱数ででたらめに動く（小判を 1 枚拾い，そのあとやられる）→ 再開．"""
import sys, os, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
g = G(); n = g.n; random.seed(3)
if not g.has("i1"): g.seq("w:200 start:5 w:400"); g.save("i1")
F = Feed(g); g.load("i1")
for i in range(150):
    d = random.choice(["up", "down", "left", "right"])
    n.hold(d, "a") if i % 2 else n.hold(d)
    F.run(24)
    if i == 60: F.shot("01_play", "tab=0")
n.pad = 0; F.shot("02_koban", "tab=0"); F.run(1150); F.shot("03_after_miss", "tab=0"); F.tabs("04_rec")
contact2(4)
