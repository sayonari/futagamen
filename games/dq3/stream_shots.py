"""宴のページの画面写真 → .cache/dq3/shots/st_*.png（一覧は st_sheet.png）
  python3 tools/build.py dq3 && python3 games/dq3/stream_shots.py [en]"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, "..", "dq1")); sys.path.insert(0, HERE)
from stream_lib import *
s = Show("dq3"); s.load("rpg_party_world"); s.run(200)
s.poor = lambda: (s.nes.poke(0x7AC, 5), s.nes.poke(0x7AD, 0)) and None
LOG = [(0, "冒険の はじまり", "始", 0, 0), (190, "アリアハンのしろに 着いた", "castle", 0, 0), (420, "はじめて スライムを たおした", "m0", 0, 0), (600, "ああああが レベル2に なった", "上", 0, 0), (900, "スタロンが 仲間に なった！", "友", 1, 0), (1500, "いっかくうさぎに やられて 全滅した", "滅", 1, 1), (1620, "宿屋に 泊まった", "宿", 0, 0), (2100, "ホイミを おぼえた", "術", 0, 0), (2420, "はじめて いっかくうさぎを たおした", "m2", 0, 0), (3000, "ナジミのとうに 着いた", "cave", 0, 0), (3620, "お題 たっせい：3戦にげない", "題", 0, 0), (4300, "ビンゴが 1列 そろった！", "祝", 1, 0), (4810, "ロマリアに 着いた", "town", 0, 0)]
CELLS = ["k10", "hp5", "inn", "buy", "crt", "slw", "g77", "one", "lv3", "die", "wip", "ag4", "sel", "f1", "clm", "cst", "mix", "trp", "cln", "och", "psn", "ngt", "lrn", "nw1"]
shoot(s, "dq3_utage", 6, LOG, {"kill": 118, "win": 74, "lv": 11, "gin": 3264, "wipe": 1, "flee": 5, "step": 4120}, {"low": 0.06, "hp": 7, "mhp": 121, "f": [[7, 3], [4, 2]], "pl": "ナジミのとう"}, CELLS, ["castle0", "p47", "p46", "p40"], "en" if "en" in sys.argv else "", book=4, extra=[("hide_in", "tr_tower", "tab=0", {"spoil": True}, None), ("night", "world", "tab=6&sub=2&skin=night", {}, None), ("battle", "rpg_party_battle", "tab=0", {}, None)]); s.done()
