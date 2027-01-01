"""別の世界（ゴットサイドの島・地底）の地図の確かめ：本物のゲームを各地に立たせて，上下の画面を並べて撮る → .cache/dq4/shots/ot_*.png
  python3 tools/build.py dq4 && python3 games/dq4/other_shots.py [en]"""
import os, sys
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(H, "..", "pacman"))
from rig import *
T = "en_" if "en" in sys.argv else ""; r = Rig("dq4", "lang=en" if T else ""); n = r.n; m = lambda a: int(n.ram[a])
def stand(w, x, y): r.load("warp"); n.poke(0x42, x); n.poke(0x43, y); n.poke(0x65, w); r.run(200); print("世界", m(0x65), "位置", m(0x42), m(0x43), "マップ", m(0x64), m(0x63))
def tap(): r.tap(100, 100); r.run(12)
for i, (w, x, y, name) in enumerate(((1, 32, 29, "gott"), (1, 23, 48, "tower"), (3, 35, 43, "gate"), (3, 35, 33, "castle"), (0, 164, 46, "ground"), (2, 20, 20, "no"))):
    stand(w, x, y); r.shot(T + "ot_%d_%s_book" % (i, name))
    if w == 2: continue
    tap(); r.shot(T + "ot_%d_%s_near" % (i, name)); tap(); r.shot(T + "ot_%d_%s_wide" % (i, name)); tap()
for w, x, y, d in ((1, 32, 29, "up"), (3, 35, 32, "up"), (3, 17, 19, "up"), (1, 23, 48, "up"), (1, 17, 17, "up"), (3, 35, 43, "up")):
    stand(w, x, y); r.hold(d); r.run(20); n.pad = 0; r.run(240); r.shot(T + "ot_9_in_%d_%d_%d" % (w, x, y)); print("  1歩入る → マップ", m(0x63), m(0x64), "世界", m(0x65), r.js("DS.V.map+' '+DS.V.wld"))
print(r.sheet(T + "ot_sheet", scale=.4, cols=7)); print("訳し漏れ", r.missing(), r.errs); r.close()
