"""下画面の主な画面を tools/shot.py で撮って .cache/lemmings/shots/ に置く（先に tools/build.py lemmings）．値は実際のゲームの RAM から読む．"""
import sys, os, json, urllib.parse; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
import dsrig
n = nes(); n.run(200); title = dsrig.values(n)
load("play"); n.run(60); p1 = dsrig.values(n)
load("dug"); p2 = dsrig.values(n); n.screenshot(os.path.join(C, "shots", "game_l2.png"), 1)
mix = dict(p2, c0=3, c1=10, c2=2, c3=5, c4=20, c5=0, c6=1, c7=8, sel=4, saved=3, need=8, total=10, rest=0, active=2, lvl=31)
REC = {"lemmings_ds": {"top": 32, "r": dict({str(i): {"c": 1, "s": 5 + i % 6} for i in range(0, 31)}, **{"31": {"c": 0, "s": 3}})}}
q = "&store=" + urllib.parse.quote(json.dumps(REC))
T = dsrig.take
T("01_title", "tab=0", title)
T("02_skills_l1", "tab=0", p1)
r = T("03_skills_tap", "tab=0", [{"v": p1}, {"tap": [280, 160]}, {"v": dict(p1, sel=7)}])
T("04_skills_mix", "tab=0" + q, mix, fresh=False)
T("05_level", "tab=1&page=1" + q, mix, fresh=False)
T("06_level_new", "tab=1", p2)
T("07_record", "tab=2" + q, mix, fresh=False)
# shot.py が表示した書き込みを，そのままの順でゲームへ入れて確かめる（1 コマに 1 個）
load("play"); n.run(60)
for a, v in r["writes"]: n.poke(a, v); n.run(1)
n.run(10); print("入れた後: $E4 =", n.ram[0xE4]); n.screenshot(os.path.join(C, "shots", "game_after_writes.png"), 1)
dsrig.sheet(["04_skills_mix", "05_level", "07_record"], "sheet2")
dsrig.sheet(["01_title", "02_skills_l1", "03_skills_tap", "04_skills_mix", "05_level", "06_level_new"], "sheet1")
