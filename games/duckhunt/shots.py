"""下画面を，実際にゲームを動かした RAM の値で撮る（確認用）．python3 games/duckhunt/shots.py → .cache/duckhunt/shots/_all.png，_game.png
銃の入力は送れないので，GAME A を始めて放置し，途中で RAM を書き換える（弾 $BA＝1，得点 $C5 を 5→15，何羽めか $BB＝9）．"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
g = G(); n = g.n
if not g.has("h1"): g.seq("w:150 start:8 w:500"); g.save("h1")
F = Feed(g); g.load("h1"); F.run(60); F.shot("01_start", "tab=0")
F.run(600); n.poke(0xBA, 1); n.poke(0xC5, 0x05); F.run(12); n.poke(0xC5, 0x15); F.run(12); F.shot("02_poked", "tab=0")
n.poke(0xBB, 9); F.run(900); F.shot("03_duck10", "tab=0"); F.run(1500); F.tabs("04_over", 2)
contact2(4)
