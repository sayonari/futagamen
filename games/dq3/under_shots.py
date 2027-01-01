"""下の世界（アレフガルド）の地図の確かめ：本物のゲームを下の世界の各地に立たせて，上下の画面を並べて撮る → .cache/dq3/shots/un_*.png
  python3 tools/build.py dq3 && python3 games/dq3/under_shots.py [en]"""
import json, os, sys
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(H, "..", "pacman"))
from rig import *
r = Rig("dq3", "lang=en" if "en" in sys.argv else ""); n = r.n; m = lambda a: int(n.ram[a]); P = json.load(open(os.path.join(r.g["cache"], "places_under.json"))); T = "en_" if "en" in sys.argv else ""
def stand(x, y, u=2, t=70):
    r.load("ret"); n.poke(0x2A, x); n.poke(0x2B, y); n.poke(0x2F, u); n.poke(0x6DF, t); r.press("a", 5, 160)
def tap(): r.tap(160, 100); r.run(12)
for i, (x, y, name) in enumerate(((63, 54, "ra"), (45, 100, "do"), (123, 84, "ri"), (150, 128, "edge"), (47, 23, "claw"))):
    stand(x, y); r.shot(T + "un_%d_%s_book" % (i, name)); tap(); r.shot(T + "un_%d_%s_near" % (i, name)); tap(); r.shot(T + "un_%d_%s_wide" % (i, name)); tap()
stand(63, 53); r.hold("up"); r.run(18); n.pad = 0; r.run(200); r.shot(T + "un_6_town"); print("町の中", hex(m(0x9A)), "マップ", m(0x8B), "2F", m(0x2F))
stand(169, 218, 0); r.shot(T + "un_7_upper"); print("上の世界 2F", m(0x2F)); print(r.sheet(T + "un_sheet", scale=.4, cols=6)); print("訳し漏れ", r.missing(), r.errs); r.close()
