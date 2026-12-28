"""仕上がりの条件 2・4・5 の確認：実際のプレイ中の RAM の値を下画面に渡して各タブを撮り，タッチさせ（tools/shot.py），
表示された書き込みをそのまま nes.poke で 1 バイトずつ（2 コマあけて）入れ，上画面の前後を並べる．
  python3 games/drmario/demo_hold.py   →  .cache/drmario/shots/hold_demo.png（上画面の前後），hold_1.png〜・tab*.png（下画面）"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from probe import boot, montage, ROOT, C
sys.path.insert(0, os.path.join(ROOT, "tools"))
import gamelib, shot

g = gamelib.game("drmario"); pts = gamelib.points(g)
S = os.path.join(C, "shots"); os.makedirs(S, exist_ok=True)
nes = boot("lv20" if "--lv20" in sys.argv else "play0"); frames = []; hold = None
NAME = "黄赤青"

def vals():
    r = nes.ram; return gamelib.decode(pts, lambda a, n: r[a:a + n])
def name(p): return NAME[p[0]] + NAME[p[1]] if p else "なし"
def place(keys):
    for k in keys: nes.press(k, 2, 4)
    nes.hold("down")
    for _ in range(400):
        nes.run(1)
        if nes.ram[0x317] != 0: break
    nes.pad = 0
    for _ in range(300):
        nes.run(1)
        if nes.ram[0x317] == 0: break
    nes.run(20)

steps = [("hold", None), ("place", ["left"] * 3), ("hold", None), ("place", ["right"] * 3 + ["a"]), ("place", []), ("hold", None), ("hold", None), ("place", ["left"]), ("hold", None)]
n = 0
for kind, arg in steps:
    if kind == "place": place(arg); continue
    n += 1; v = vals(); before = nes.frame.copy()
    r = shot.shot("drmario", os.path.join(S, "hold_%d.png" % n), "tab=0" + ("&hold=%d%d" % tuple(hold) if hold else ""), json.dumps([{"v": v}, {"v": v}, {"tap": [160, 100]}]))
    w = r["writes"]
    print("%d 回目  落下中=%s 次=%s ホールド=%s  書き込み: %s" % (n, name([v["c1"], v["c2"]]), name([v["n1"], v["n2"]]), name(hold), " ".join("%04X=%02X" % (a, b) for a, b in w) or "（なし＝断られた）"))
    for a, b in w: nes.poke(a, b); nes.run(2)
    nes.run(12); after = nes.frame.copy(); v2 = vals()
    if w: hold = [v["c1"], v["c2"]]
    print("        → 落下中=%s 次=%s y=%d x=%d ホールド=%s" % (name([v2["c1"], v2["c2"]]), name([v2["n1"], v2["n2"]]), v2["py"], v2["px"], name(hold)))
    frames += [before, after]
montage(frames, "shots/hold_demo.png", 4)
v = vals()
for t in range(3):
    shot.shot("drmario", os.path.join(S, "tab%d_real.png" % t), "tab=%d&hold=%d%d" % (t, hold[0], hold[1]), json.dumps([{"v": v}, {"v": v}]))
