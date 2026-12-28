"""下画面を，実際にゲームを動かした RAM の値で撮る（確認用）．python3 games/karateka/shots.py → .cache/karateka/shots/_all.png，_game.png
流れ：崖の上から走る → 1 人めと戦う →（相手の体力 $229 を 1 に書き換えて）蹴って倒す → 2 人めへ走ってぶつかり，やられる．"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
g = G(); n = g.n
if not g.has("k1"): g.seq("w:200 start:5 w:120 start:5 w:600"); g.save("k1")
F = Feed(g); g.load("k1"); F.run(30); F.shot("01_start", "tab=0")
F.act("right:200")
for i in range(36): F.act("b:4 w:26 a:4 w:26")
F.shot("02_fight", "tab=0")
n.poke(0x229, 1)
for i in range(4): F.act("b:4 w:26 a:4 w:26")
F.shot("03_win", "tab=0")
F.act("right:500"); F.shot("04_next", "tab=0")
F.act("right:400 w:600"); F.tabs("05_over")
contact2(4)
