"""がんばれゴエモン きらきら道中 の確認用の状態を作る（下画面の中では使わない）
  python3 games/goemon4/states.py            → .cache/goemon4/title.st，w0.st（惑星の絵地図），w1.st（オアシスタウン）
  python3 games/goemon4/states.py 2 11 …     → 部屋の番号（16 進）を書きかえて入る．r<部屋>.st"""
import os, pickle, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT
C = os.path.join(ROOT, ".cache", "goemon4"); os.makedirs(C, exist_ok=True); n = Nes(game="goemon4"); u = lambda a: int(n.peek(0x7E0000 + a)[0]) | int(n.peek(0x7E0001 + a)[0]) << 8
def save(k): pickle.dump(n.save_state(), open(os.path.join(C, k + ".st"), "wb"))
W = os.path.join(C, "w0.st")
if not all(os.path.exists(os.path.join(C, k + ".st")) for k in ("title", "w0", "w1")):
    n.run(740); save("title")
    for _ in range(4): n.press("start", 5, 142)
    n.run(60)
    for _ in range(10):
        if u(0x98) == 4 and u(0xB6) == 0x1B0: break
        n.run(60)
    else: raise SystemExit("絵地図に着けませんでした")
    save("w0"); n.press("start", 5, 300); save("w1")
for a in sys.argv[1:]:
    n.load_state(pickle.load(open(W, "rb"))); n.run(1); n.hold("start")
    for i in range(400):
        n.run(1)
        if i == 5: n.pad = 0
        if u(0xB6) != 0x1B0: break
    r = int(a, 16); n.poke(0x7E00B6, r & 255); n.poke(0x7E00B7, r >> 8); n.run(300); save("r%03X" % r); print(a, "部屋 %X" % u(0xB6), "場面", u(0x98))
