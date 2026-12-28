"""下画面の撮影（test_play.py が残した本物のプレイの値の列を使う）． python3 games/battlekid2/shots.py"""
import os, sys, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
vs = json.load(open(os.path.join(C, "play_vals.json")))
take("01_map_walk", "tab=0", vs[:16])
take("02_map_after_deaths", "tab=0", vs)
take("03_map_select", "tab=0", vs + [{"tap": [173, 104]}])
take("04_status", "tab=1", vs)
take("05_record", "tab=2", vs)
take("06_gameover", "tab=1", vs[:76])
take("07_title", "tab=0", {})
# 部屋が多いときの見え方（値は仮：部屋の位置だけを順に変えたもの）
big = []; v0 = dict(vs[0]["v"]); import random; random.seed(3); x, y, dc = 10, 50, 0
for i in range(260):
    dx, dy = random.choice([(1, 0), (1, 0), (-1, 0), (0, 1), (0, -1)]); x = max(0, min(40, x + dx)); y = max(40, min(62, y + dy))
    v = dict(v0); v.update(rx=x, ry=y, hp=1, dc=dc); big.append({"v": v})
    if i % 9 == 8: dc += 1; v = dict(v); v["dc"] = dc; big.append({"v": v})
take("08_map_many_mock", "tab=0", big)
sheet_all(4)
