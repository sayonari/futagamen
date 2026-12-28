"""主な画面を仮の値で撮る → .cache/kirby/shots/shot_*.png（先に tools/build.py kirby）"""
import json, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
import gamelib
from shot import shot
g = gamelib.game("kirby"); out = os.path.join(g["cache"], "shots"); os.makedirs(out, exist_ok=True)
ST = {"kirby_ds": {"slots": [{"a": 0, "c": 0}, {"a": 6, "c": 3}, {"a": 0x17, "c": 0}], "seen": {str(i): 1 for i in (0, 1, 3, 6, 9, 15, 16, 19, 23)}, "lv": 3, "put": 5, "out": 2,
                   "rooms": {}, "cur": None}}
BASE = {"mode": 1, "fb": 4, "hub": 0, "room": 0x40, "hp": 31, "hpmax": 47, "lives": 5, "sc0": 0x10, "sc1": 0x27, "sc2": 0, "abil": 3, "form": 3, "sub": 0, "cnt": 0, "mouth": 255, "mcnt": 0,
        "pend": 0xEE, "inv": 0, "prog": 2, "cl1": 15, "bs1": 128, "cl2": 31, "bs2": 128, "cl3": 5, "sw3": 1}
def go(name, q, v, steps=None):
    d = dict(BASE, **v); data = json.dumps(([{"v": d}] + steps) if steps else d)
    r = shot("kirby", os.path.join(out, "shot_%s.png" % name), q + "&store=" + json.dumps(ST), data)
    print(name, "書き込み:", " ".join("%04X=%02X" % (a, b) for a, b in r["writes"]) or "なし", r["errors"] or "")
go("stock_sword", "tab=0", {})
go("stock_normal_resv", "tab=0", {"abil": 255, "form": 0}, [{"tap": [54, 140]}, {"v": {}}])                       # すっぴんでファイアを予約
go("stock_swap", "tab=0", {"abil": 1, "form": 2}, [{"v": {}}, {"v": {}}, {"v": {}}, {"tap": [159, 140]}, {"v": {}}])    # スパーク → マイクにその場で入れ替え
go("stock_store_resv", "tab=0", {"abil": 9, "form": 5, "hp": 7}, [{"tap": [279, 80]}])                             # 3つ埋まっているので断られる
go("stock_title", "tab=0", {"mode": 0, "fb": 0})
go("stock_pause", "tab=0", {"mode": 7, "abil": 0x13, "form": 2, "cnt": 1})
go("doors", "tab=1", {"hub": 2, "room": 2})
go("book", "tab=2&pick=15", {})
go("book_unseen", "tab=2&pick=5", {})
