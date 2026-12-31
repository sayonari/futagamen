"""宴のページの画面写真 → .cache/dq2/shots/st_*.png（一覧は st_sheet.png）
  python3 tools/build.py dq2 && python3 games/dq2/stream_shots.py [en]"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, "..", "dq1")); sys.path.insert(0, HERE)
from stream_lib import *
import warp
s = Show("dq2"); warp.warp(s.nes, warp.warp_state(s.nes), 1, 200, 56, 150, pokes=[(0x63F, 0x84), (0x651, 0x84)]); s.run(30)
import pickle; pickle.dump(s.nes.save_state(), open(os.path.join(s.g["cache"], "world2.st"), "wb"))
s.poor = lambda: (s.nes.poke(0x624, 5), s.nes.poke(0x625, 0)) and None
LOG = [(0, "冒険の はじまり", "始", 0, 0), (190, "ローレシアのしろに 着いた", "castle", 0, 0), (420, "はじめて スライムを たおした", "m1", 0, 0), (600, "ああああが レベル2に なった", "上", 0, 0), (900, "トンヌラが 仲間に なった！", "友", 1, 0), (1500, "タホドラキーに やられて 全滅した", "滅", 1, 1), (1620, "宿屋に 泊まった", "宿", 0, 0), (2100, "ホイミを おぼえた", "術", 0, 0), (2420, "はじめて タホドラキーを たおした", "m14", 0, 0), (3000, "みずうみのどうくつに 着いた", "cave", 0, 0), (3620, "お題 たっせい：3戦にげない", "題", 0, 0), (4300, "ビンゴが 1列 そろった！", "祝", 1, 0), (4810, "ムーンペタに 着いた", "town", 0, 0)]
CELLS = ["k10", "hp5", "inn", "buy", "crt", "slw", "g77", "one", "lv3", "die", "wip", "ag4", "sel", "f2", "clm", "cst", "mix", "trp", "cln", "och", "psn", "m3", "lrn", "nw1"]
shoot(s, "dq2_utage", 6, LOG, {"kill": 118, "win": 74, "lv": 11, "gin": 3264, "wipe": 1, "flee": 5, "step": 4120}, {"low": 0.06, "hp": 5, "mhp": 88, "f": [[14, 3], [9, 2]], "pl": "みずうみのどうくつ"}, CELLS, ["ローレシアのしろ", "リリザ", "サマルトリア", "ムーンペタ", "みずうみのどうくつ"], "en" if "en" in sys.argv else "", book=5, extra=[("hide_pw", "world2", "tab=4", {"pw": True}, {"dq2_ds": {"seen": {}, "kills": {}, "pw": [{"s": "あいうえおかきくけこさしすせそたちつてとなにぬねの", "t": 1798300800000, "lv": 5, "g": 120, "m": 6}], "lastWorld": {"x": 200, "y": 56}}}), ("guide", "world2", "tab=1&guide=1", {"spoil": True}, None), ("battle", "rpg_bt3", "tab=0", {}, None)]); s.done()
