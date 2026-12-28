"""主な画面を仮の値で撮る → .cache/waiwai/shots/shot_*.png（先に tools/build.py waiwai）"""
import json, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
import gamelib
from shot import shot
g = gamelib.game("waiwai"); out = os.path.join(g["cache"], "shots"); os.makedirs(out, exist_ok=True)
ST = {"waiwai_ds": {"use": [900, 300, 50, 400, 120, 0, 0, 0], "dmg": [5, 3, 14, 9, 2, 0, 0, 0], "down": [0, 0, 1, 0, 0, 0, 0, 0], "sw": 7, "last": 0}}
BASE = {"mode": 10, "base": 0, "pause": 0, "stage": 2, "req": 0, "two": 1, "cur": 3, "sel": 3, "sel2": 0, "got": 0x3F, "hp0": 14, "hp1": 9, "hp2": 0, "hp3": 2, "hp4": 12, "hp5": 7, "hp6": 0, "hp7": 0,
        "keys": 3, "bl": 57, "bh": 0, "viper": 1, "twin": 0}
def go(name, q, v, steps=None):
    d = dict(BASE, **v); data = json.dumps(([{"v": d}] + steps) if steps else d)
    r = shot("waiwai", os.path.join(out, "shot_%s.png" % name), q + "&store=" + json.dumps(ST), data)
    print(name, "書き込み:", " ".join("%04X=%02X" % (a, b) for a, b in r["writes"]) or "なし", r["errors"] or "")
go("party", "tab=0", {})
go("party_switch", "tab=0", {}, [{"tap": [40, 110]}])                    # フウマにタッチ
go("party_refuse_dead", "tab=0", {}, [{"tap": [200, 50]}])               # たおれたゴエモン
go("party_refuse_unknown", "tab=0", {}, [{"tap": [280, 110]}])           # まだ助けていないコング
go("party_best", "tab=0", {}, [{"tap": [263, 150]}])                     # いちばん元気な仲間へ
go("party_base", "tab=0", {"mode": 0, "base": 1}, [{"tap": [40, 50]}])   # 基地では断る
go("party_title", "tab=0", {"mode": 0, "got": 0})
go("party_all", "tab=0", {"got": 255, "hp6": 14, "hp7": 11, "cur": 6, "sel": 6, "twin": 1})
go("stage", "tab=1", {})
go("stage_all", "tab=1", {"got": 255, "twin": 1, "stage": 5})
go("record", "tab=2", {})
