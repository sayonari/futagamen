"""下画面の確認用の画像を .cache/portopia/shots/ に作る（先に tools/build.py portopia と verify.py，bot.py を実行しておく）．
  実際に遊ばせた状態（.cache/portopia/*.st）の RAM の値をそのまま流す．迷路は verify.py が歩いた記録（maze_trail.json）を順に流す．"""
import json, os, pickle, subprocess, sys
from pt import *
import gamelib
sys.path.insert(0, os.path.join(ROOT, "tools"))
from shot import shot
g = gamelib.game("portopia"); pts = gamelib.points(g); OUT = os.path.join(C, "shots")
def vals(name=None, poke=()):
    if name: load(name)
    for a, v in poke: nes.poke(a, v)
    r = nes.ram
    return gamelib.decode(pts, lambda a, n: r[a:a + n].tobytes())
def S(name, query, data): print(name, shot("portopia", os.path.join(OUT, name + ".png"), query, json.dumps(data)))

v0 = vals("menu"); vb = vals("b1"); nes.screenshot(os.path.join(OUT, "game_b1.png"))
S("place_start", "tab=0", v0)
S("place_title", "tab=0", {})
S("place_b1", "tab=0", [{"v": v0}, {"v": vb}])
S("people_b1", "tab=1", [{"v": v0}, {"v": vb}, {"tap": [160, 80]}, {"tap": [160, 100]}, {"tap": [160, 100]}, {"tap": [160, 120]}, {"tap": [160, 120]}, {"tap": [160, 120]}])
S("items_b1", "tab=2", [{"v": v0}, {"v": vb}, {"tap": [60, 50]}])
# 迷路：歩いた記録を流す
vm = vals("maze"); nes.screenshot(os.path.join(OUT, "game_maze.png")); trail = json.load(open(os.path.join(C, "maze_trail.json")))["trail"]
base = dict(vm); steps = [{"v": vb}]
for x, y, d in trail: steps.append({"v": dict(base, mx=x, my=y, md=d), "wait": 1})
S("maze_auto_30", "", steps[:31])              # 30 歩ぶん．迷路に入ると自動で「めいろ」に切り替わる
S("maze_auto", "", steps)
S("maze_all", "all=1", steps)
S("maze_secret", "all=1&secret=1", steps)
S("maze_outside", "tab=3", steps + [{"v": vb}, {"tap": [280, 230]}, {"tap": [200, 230]}])
# 持ち物・人物を全部立てた状態（番地は verify.py で確かめたもの）
full = dict(vb); full["f41"] = 0xFF; full["f42"] = 0xA0; full["f45"] = full.get("f45", 0) | 0x02
for a in range(0x83, 0x8C): full["p%02x" % a] = 2
full["p88"] = 1
S("items_full", "tab=2", [{"v": vb}, {"v": full}])
S("people_full", "tab=1", [{"v": vb}, {"v": full}])
S("place_honbu", "tab=0", [{"v": vb}, {"v": dict(full, loc=7, who=2)}])
S("hints_list", "tab=4", vb)
S("hints_open", "tab=4", [{"v": vb}, {"tap": [160, 70]}, {"tap": [160, 60]}, {"tap": [160, 100]}])
S("hints_maze", "tab=4&topic=4", [{"v": vb}, {"tap": [160, 60]}, {"tap": [160, 90]}, {"tap": [160, 120]}, {"tap": [160, 160]}])
