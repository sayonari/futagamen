"""仕上がりの条件 4・5 の確認：実際のプレイ中の RAM の値を下画面に渡してタッチさせ（tools/shot.py），
表示された書き込みをそのまま nes.poke で 1 バイトずつ（2 コマあけて）入れ，上画面の前後を並べる．
  python3 games/tetris/demo_hold.py   →  .cache/tetris/shots/hold_demo.png（上画面の前後），hold_1.png〜（下画面）"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from probe import boot, montage, ROOT, C
sys.path.insert(0, os.path.join(ROOT, "tools"))
import gamelib, shot

g = gamelib.game("tetris"); pts = gamelib.points(g)
os.makedirs(os.path.join(C, "shots"), exist_ok=True)
nes = boot(); frames = []; hold = -1
NAME = "TJZOSLI"; TYPE = [0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 3, 4, 4, 5, 5, 5, 5, 6, 6]

def vals():
    r = nes.ram; return gamelib.decode(pts, lambda a, n: r[a:a + n])

def place(keys):
    """いまのブロックを左右に寄せて置き，次が出るまで待つ"""
    for k in keys: nes.press(k, 2, 4)
    nes.hold("down")
    for _ in range(400):
        nes.run(1)
        if nes.ram[0x48] != 1: break
    nes.pad = 0
    for _ in range(100):
        nes.run(1)
        if nes.ram[0x48] == 1: break
    nes.run(20)

steps = [("hold", None), ("place", ["left"] * 4), ("hold", None), ("place", ["right"] * 3), ("place", []), ("hold", None), ("hold", None), ("place", ["left"] * 2), ("hold", None)]
n = 0
for kind, arg in steps:
    if kind == "place": place(arg); continue
    n += 1; v = vals(); before = nes.frame.copy()
    # 同じ値を 3 回渡してから（下画面が「新しいブロックが出た」と分かるように）タッチし，結果の画面を撮る
    r = shot.shot("tetris", os.path.join(C, "shots", "hold_%d.png" % n), "tab=0" + ("&hold=%d" % hold if hold >= 0 else ""),
                  json.dumps([{"v": v}, {"v": v}, {"tap": [160, 100]}]))
    w = r["writes"]
    print("%d 回目  落下中=%s 次=%s ホールド=%s  書き込み: %s" % (n, NAME[TYPE[v["piece"]]], NAME[TYPE[v["next"]]], NAME[hold] if hold >= 0 else "なし",
          " ".join("%04X=%02X" % (a, b) for a, b in w) or "（なし＝断られた）"))
    for a, b in w: nes.poke(a, b); nes.run(2)
    nes.run(12); after = nes.frame.copy(); v2 = vals()
    if w: hold = TYPE[v["piece"]]
    print("        → 落下中=%s 次=%s y=%d x=%d ホールド=%s" % (NAME[TYPE[v2["piece"]]], NAME[TYPE[v2["next"]]], v2["py"], v2["px"], NAME[hold] if hold >= 0 else "なし"))
    frames += [before, after]
montage(frames, "shots/hold_demo.png", 4, (16, 16, 256, 232))
