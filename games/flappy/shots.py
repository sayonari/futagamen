"""下画面の主な画面を tools/shot.py で撮って .cache/flappy/shots/ に置く（先に tools/build.py flappy）．値は実際のゲームの RAM から読む．"""
import sys, os, json, urllib.parse; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
import dsrig
n = nes(); n.run(100); title = dsrig.values(n)
load("play"); n.hold("right"); n.run(40); n.pad = 0; n.run(10); play = dsrig.values(n); n.screenshot(os.path.join(C, "shots", "game_play.png"), 1)
n.poke(0x30, 57); n.poke(0x31, 6); n.poke(0x74, 1); n.run(400); s57 = dsrig.values(n); n.screenshot(os.path.join(C, "shots", "game_57.png"), 1)
n.poke(0x31, 4); n.run(2); s57 = dsrig.values(n)
REC = {"flappy_ds": {"top": 57, "sides": dict({str(i): {"c": 1 + i % 3, "s": 40 + i * 7, "t": 30 + i * 5, "m": i % 4} for i in range(1, 38)}, **{"41": {"c": 0, "s": 0, "t": 0, "m": 3}, "57": {"c": 1, "s": 212, "t": 388, "m": 2}})}}
q = "&store=" + urllib.parse.quote(json.dumps(REC))
T = dsrig.take
run2 = [{"v": dict(play, tlo=play["tlo"] + 1)}, {"v": play}]     # タイムが動いている（＝ボタンが使える）状態
T("01_title", "tab=0", title)
T("02_now", "tab=0&steps=8", run2)
T("03_now_rec", "tab=0&run=1&steps=96" + q, s57, fresh=False)
T("04_now_arm", "tab=0&steps=8", run2 + [{"tap": [60, 160]}])
T("05_now_paused", "tab=0", play)
T("06_sides", "tab=1&run=1&sel=41" + q, s57, fresh=False)
T("07_sides_arm", "tab=1&run=1&sel=120" + q, [{"v": s57}, {"tap": [80, 198]}], fresh=False)
r = T("08_sides_go", "tab=1&run=1&sel=120" + q, [{"v": s57}, {"tap": [80, 198]}, {"tap": [80, 198]}, {"v": dict(s57, side=120, lives=s57["lives"] + 1)}, {"v": dict(s57, side=120, lives=s57["lives"] + 1)}], fresh=False)
T("09_keywords", "tab=2" + q, s57, fresh=False)
T("10_keywords_new", "tab=2", play)
# shot.py が表示した書き込みを，そのままの順でゲームへ入れて確かめる（1 コマに 1 個）
load("play"); n.poke(0x30, 57); n.poke(0x31, 6); n.poke(0x74, 1); n.run(400); n.poke(0x31, 4); n.run(2)
print("入れる前: 面", n.ram[0x30], "残機", n.ram[0x31])
for a, v in r["writes"]: n.poke(a, v); n.run(1)
n.run(400); print("入れた後: 面", n.ram[0x30], "残機", n.ram[0x31]); n.screenshot(os.path.join(C, "shots", "game_after_writes.png"), 1)
dsrig.sheet(["01_title", "02_now", "03_now_rec", "04_now_arm", "05_now_paused", "06_sides"], "sheet1")
dsrig.sheet(["07_sides_arm", "08_sides_go", "09_keywords", "10_keywords_new"], "sheet2", 2)
