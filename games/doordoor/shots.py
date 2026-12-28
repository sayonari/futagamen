"""下画面の主な画面を tools/shot.py で撮って .cache/doordoor/shots/ に置く（先に tools/build.py doordoor）．値は実際のゲームの RAM から読む．"""
import sys, os, json, urllib.parse; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
import dsrig
n = nes(); n.run(100); title = dsrig.values(n)
load("r1"); r1 = dsrig.values(n); n.screenshot(os.path.join(C, "shots", "game_r1.png"), 1)
load("play"); n.poke(0xF3, 9); n.poke(0xD4, 0x7B); n.run(400); r9 = dsrig.values(n); n.screenshot(os.path.join(C, "shots", "game_r9.png"), 1)
REC = {"doordoor_ds": {"best": 4, "trapped": 61, "top": 12, "r": dict({str(i): {"c": 1 + i % 2, "k": 1 + i % 4, "p": 1 if i % 5 == 0 else 0, "m": i % 3} for i in range(1, 12)}, **{"12": {"c": 0, "k": 2, "p": 0, "m": 4}})}}
q = "&store=" + urllib.parse.quote(json.dumps(REC))
T = dsrig.take
T("01_title", "tab=0", title)
T("02_now_r1", "tab=0", r1)
T("03_now_r9", "tab=0&cur=" + urllib.parse.quote('{"best":3,"total":5}') + q, r9, fresh=False)
T("04_rounds", "tab=1&sel=12" + q, r9, fresh=False)
r = T("05_rounds_go", "tab=1&sel=30" + q, [{"v": r9}, {"tap": [80, 190]}, {"tap": [80, 190]}, {"v": dict(r9, round=29)}, {"v": dict(r9, round=29)}], fresh=False)
T("06_now_arm", "tab=0", [{"v": r1}, {"tap": [60, 160]}])
# shot.py が表示した書き込みを，そのままの順でゲームへ入れて確かめる（1 コマに 1 個）
print("入れる前:", n.ram[0xF3], "残機", n.ram[0xCC])
for a, v in r["writes"]: n.poke(a, v); n.run(1)
n.run(600); print("入れた後:", n.ram[0xF3], "残機", n.ram[0xCC], "敵", n.ram[0xB5]); n.screenshot(os.path.join(C, "shots", "game_after_writes.png"), 1)
dsrig.sheet(["01_title", "02_now_r1", "03_now_r9", "04_rounds", "05_rounds_go", "06_now_arm"], "sheet1")
