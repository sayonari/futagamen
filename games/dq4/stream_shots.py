"""宴のページの画面写真 → .cache/dq4/shots/st_*.png（一覧は st_sheet.png）
  python3 tools/build.py dq4 && python3 games/dq4/stream_shots.py [en]"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, "..", "dq1")); sys.path.insert(0, HERE)
from stream_lib import *
s = Show("dq4"); s.load("rpg_w0"); s.run(60)
s.poor = lambda: (s.nes.wpoke(0x6157, 5), s.nes.wpoke(0x6158, 0)) and None
LOG = [(0, "冒険の はじまり", "始", 0, 0), (190, "バトランドに 着いた", "castle", 0, 0), (420, "はじめて スライムを たおした", "m0", 0, 0), (600, "ライアンが レベル2に なった", "上", 0, 0), (900, "ホイミンが 仲間に なった！", "友", 1, 0), (1500, "キリキリバッタに やられて 全滅した", "滅", 1, 1), (1620, "宿屋に 泊まった", "宿", 0, 0), (2100, "ホイミを おぼえた", "術", 0, 0), (2420, "はじめて キリキリバッタを たおした", "m1", 0, 0), (3000, "どうくつに 着いた", "cave", 0, 0), (3620, "お題 たっせい：3戦にげない", "題", 0, 0), (4300, "ビンゴが 1列 そろった！", "祝", 1, 0), (4810, "イムルに 着いた", "town", 0, 0)]
CELLS = ["k10", "hp5", "inn", "buy", "crt", "slw", "g77", "one", "lv3", "die", "wip", "ag4", "sel", "f6", "clm", "cst", "mix", "trp", "cln", "och", "psn", "ngt", "lrn", "nw1"]
shoot(s, "dq4_utage", 7, LOG, {"kill": 118, "win": 74, "lv": 11, "gin": 3264, "wipe": 1, "flee": 5, "step": 4120}, {"low": 0.06, "hp": 3, "mhp": 54, "f": [[6, 2], [9, 1]], "pl": "どうくつ"}, CELLS, ["m2", "m18", "who6"], "en" if "en" in sys.argv else "", book=4, extra=[("record", "town", "tab=5", {"spoil": True}, None), ("note", "town", "tab=1", {}, None), ("battle", "rpg_bt0", "tab=0", {}, None)]); s.done()
