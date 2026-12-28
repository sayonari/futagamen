"""下画面を，実際にゲームを動かした RAM の値で撮る（確認用）．python3 games/nankyoku/shots.py → .cache/nankyoku/shots/_all.png，_game.png
流れ：LEVEL 1 で開始 → 跳びながら走る →（残り距離を 20km 台に書き換えて）基地に着く → STAGE 2 を走る →（残り時間を 3 に書き換えて）時間切れ．"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
g = G(); n = g.n
if not g.has("n1"): g.seq("w:200 start:5 w:500"); g.save("n1")
F = Feed(g); g.load("n1"); F.run(12)
for i in range(12): F.act("up+a:8 up:40")
F.shot("01_run", "tab=0")
n.poke(0xD6, 0); n.poke(0xD5, 2)
for i in range(14): F.act("up+a:8 up:40")
F.shot("02_base", "tab=0")
for i in range(30): F.act("up+a:8 up:40")
F.shot("03_stage2", "tab=0")
n.poke(0xAB, 0); n.poke(0xAA, 0); n.poke(0xA9, 3)
for i in range(8): F.act("up:60")
F.shot("04_timeup", "tab=0"); F.run(900); F.tabs("05_over")
contact2(4)
