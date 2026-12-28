"""仕上がりの条件 4 の確認：実際のプレイ中の RAM の値を下画面に渡してタッチさせ（tools/shot.py），
表示された書き込みをそのまま nes.poke で 1 バイトずつ（2 コマあけて）入れ，上画面の前後を並べる．
  python3 games/tetris2bombliss/demo_hold.py   →  .cache/tetris2bombliss/shots/hold_demo.png（上画面の前後），hold_1.png〜（下画面）"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from probe import boot, montage, ROOT, C
sys.path.insert(0, os.path.join(ROOT, "tools"))
import gamelib, shot

g = gamelib.game("tetris2bombliss"); pts = gamelib.points(g)
S = os.path.join(C, "shots"); os.makedirs(S, exist_ok=True)
nes = boot("ta2"); frames = []; hold = -1
NAME = "IOZSJLT"
def vals():
    r = nes.ram; return gamelib.decode(pts, lambda a, n: r[a:a + n])
def place(keys):
    for k in keys: nes.press(k, 2, 6)
    c = nes.ram[0x30A]; nes.hold("down")
    for _ in range(600):
        nes.run(1)
        if nes.ram[0x30A] != c: break
    nes.pad = 0; nes.run(30)
steps = [("hold", None), ("place", ["left"] * 3), ("hold", None), ("place", ["right"] * 3), ("place", []), ("hold", None), ("place", ["left"]), ("hold", None)]
n = 0
for kind, arg in steps:
    if kind == "place": place(arg); continue
    n += 1; v = vals(); before = nes.frame.copy()
    r = shot.shot("tetris2bombliss", os.path.join(S, "hold_%d.png" % n), "tab=0" + ("&hold=%d" % hold if hold >= 0 else ""), json.dumps([{"v": v}, {"v": v}, {"tap": [160, 100]}]))
    w = r["writes"]
    print("%d 回目  落下中=%s 次=%s ホールド=%s  書き込み: %s" % (n, NAME[v["type"]], NAME[(v["next"] - 12) // 5], NAME[hold] if hold >= 0 else "なし", " ".join("%04X=%02X" % (a, b) for a, b in w) or "（なし＝断られた）"))
    for a, b in w: nes.poke(a, b); nes.run(2)
    nes.run(12); after = nes.frame.copy(); v2 = vals()
    if w: hold = v["type"]
    print("        → 落下中=%s 次=%s ホールド=%s" % (NAME[v2["type"]], NAME[(v2["next"] - 12) // 5], NAME[hold] if hold >= 0 else "なし"))
    frames += [before, after]
montage(frames, "shots/hold_demo.png", 4, (64, 0, 256, 232))
