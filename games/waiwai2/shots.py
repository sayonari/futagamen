"""主な画面を仮の値で撮る → .cache/waiwai2/shots/shot_*.png（先に tools/build.py waiwai2）"""
import json, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
import gamelib
from shot import shot
g = gamelib.game("waiwai2"); out = os.path.join(g["cache"], "shots"); os.makedirs(out, exist_ok=True)
ST = {"waiwai2_ds": {"tf": [0, 3, 1, 0, 0, 2], "time": [3000, 400, 150, 0, 0, 300], "deaths": 4, "wdeath": {"1": 1, "4": 3}, "seen": {"0": 1, "1": 1, "2": 1, "4": 1}, "locks": 2, "best": 60}}
BASE = {"mode": 5, "world": 4, "hp": 11, "lives": 3, "ecnt": 2, "t0": 1, "t1": 2, "t2": 5, "hl": 0, "roul": 0, "rc": 0, "slot": 0, "flags": 0, "timer": 0, "st": 0}
def go(name, q, v, steps=None):
    d = dict(BASE, **v); data = json.dumps(([{"v": d}] + steps) if steps else d)
    r = shot("waiwai2", os.path.join(out, "shot_%s.png" % name), q + "&store=" + json.dumps(ST), data)
    print(name, "書き込み:", " ".join("%04X=%02X" % (a, b) for a, b in r["writes"]) or "なし", r["errors"] or "")
go("rickle", "tab=0", {})
go("roulette", "tab=0", {"roul": 1, "hl": 2, "rc": 3})
go("lock", "tab=0", {"roul": 1, "hl": 2, "rc": 3}, [{"tap": [266, 168]}, {"v": {}}])          # シモンで止める
go("reserve", "tab=0", {}, [{"tap": [54, 168]}])                                              # 光っていないときに予約
go("changed", "tab=0", {"flags": 4, "slot": 2, "timer": 47, "st": 4})
go("changed_low", "tab=0", {"flags": 4, "slot": 1, "timer": 8, "st": 4, "hp": 3})
go("title", "tab=0", {"mode": 0, "t0": 0})
go("world", "tab=1", {})
go("record", "tab=2", {})
