"""宴のページの画面写真（日誌・きょう・ビンゴ・お題・設定・祝い・伏せた地図・伏せたじゅもん）→ .cache/dq1/shots/st_*.png
  python3 tools/build.py dq1 && python3 games/dq1/stream_shots.py [en]"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from stream_lib import *
L = "en" if "en" in sys.argv else ""; s = Show("dq1"); s.load("world"); s.run(30)
LOG = [(0, "冒険の はじまり", "始", 0, 0), (190, "ラダトームのまちに 着いた", "town", 0, 0), (260, "こんぼうを 買った", "買", 0, 0), (420, "はじめて スライムを たおした", "m0", 0, 0), (600, "レベル2に なった", "上", 0, 0), (1500, "ドラキーに やられて 全滅した", "滅", 1, 1), (1620, "宿屋に 泊まった", "宿", 0, 0), (2100, "レベル5に なった", "上", 0, 0), (2420, "はじめて まほうつかいを たおした", "m4", 0, 0), (3000, "いわやまのどうくつに 着いた", "cave", 0, 0), (3620, "お題 たっせい：3戦にげない", "題", 0, 0), (4300, "ビンゴが 1列 そろった！", "祝", 1, 0), (4810, "ガライのまちに 着いた", "town", 0, 0)]
CELLS = ["k10", "hp5", "inn", "buy", "crt", "slw", "g77", "one", "lv3", "fle", "wip", "ag4", "sel", "f2", "clm", "cst", "box", "trp", "cln", "och", "sl5", "g300", "lrn", "nw1"]
D = demo(LOG, {"kill": 63, "win": 58, "lv": 6, "gin": 842, "wipe": 2, "flee": 7, "step": 2310}, {"low": 0.13, "hp": 4, "mhp": 31, "f": [[5, 1]], "pl": "いわやまのどうくつ"}, CELLS, [0, 1, 2, 3, 4, 9, 11, 14, 18, 20], {"i": "ns3", "n": 1, "t": 0, "p": 1, "s": "run", "c": {}, "wait": 0}, ["ラダトームのしろ", "ラダトームのまち", "ガライのまち"])
def st(**k): q = json.loads(json.dumps(D)); q["set"].update(k); return {"dq1_utage": q}
P = [s.picture("%s%d" % (L, i), "tab=5&sub=%d%s" % (i, "&cell=7" if i == 2 else ""), st(), lang=L) for i in range(5)]
q = st(); q["dq1_utage"]["odai"] = None; P.append(s.picture(L + "spin", "tab=5&sub=3", q, [(248, 192)], 20, lang=L))
P.append(s.picture(L + "hide_map", "tab=0", st(spoil=True), lang=L)); P.append(s.picture(L + "hide_book", "tab=4", dict(st(spoil=True), dq1_ds={"seen": {"0": 5, "1": 2}, "kills": {"0": 4}, "pw": [], "lastWorld": {"x": 43, "y": 43}}), lang=L))
P.append(s.picture(L + "hide_pw", "tab=3", dict(st(pw=True), dq1_ds={"seen": {}, "kills": {}, "pw": [{"s": "あいうえおかきくけこさしすせそたちつてと", "t": 1798300800000, "lv": 5, "g": 120, "e": 230}], "lastWorld": {"x": 43, "y": 43}}), lang=L))
q = st(); q["dq1_utage"]["bingo"]["m"] = {"12": 1, "0": 1, "1": 1, "3": 1, "4": 1}; q["dq1_utage"]["bingo"]["l"] = 0; q["dq1_utage"]["bingo"]["c"][2] = "gno"; P.append(s.picture(L + "cheer", "tab=5&sub=2", q, n=14, lang=L))
s.load("cave"); s.run(30); P.append(s.picture(L + "hide_cave", "tab=0", st(spoil=True), lang=L)); s.load("battle"); s.run(30); P.append(s.picture(L + "battle", "tab=0", st(), lang=L))
sheet(P, os.path.join(s.g["cache"], "shots", "st_sheet%s.png" % L)); s.done()
