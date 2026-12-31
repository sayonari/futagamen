"""確認用の途中保存を .cache/milongb/ に作る（書きかえて飛ぶ．確認用だけ）： python3 games/milongb/states.py
  out（城の外） rm<0〜10>（部屋） boss<0〜6>（番人．道具と体力は全部ある） shop<0〜14>（店．$99）"""
import os, sys; R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path.insert(0, os.path.join(R, "games", "dq12gb", "dev"))
from k import N
n = N("milongb"); os.makedirs(n.d, exist_ok=True); b = lambda a: int(n.n.peek(a)[0])
n.go("w:500 start:5:60 start:5:180 w:360", False); n.save("out")
for i in range(200):
    if abs(0x38 - b(0xC703)) < 2: break
    n.n.hold("right"); n.n.run(1)
n.n.pad = 0; n.n.run(8); s = n.st()      # 部屋 1 の扉の前
def go(name, w, mode=None, early=()):
    n.n.load_state(s); n.n.run(2)
    for i in range(420):
        n.n.hold(*(["up"] if i < 10 else []))
        if i < 200 or mode: n.wr(*early)
        if b(0xC0A0) != mode and i < 200 or mode is None and i < 200: n.wr(*w)
        if mode and b(0xC0A0) == 3: n.wr((0xC0A0, mode), *w)
        n.n.run(1)
    n.save(name)
for k in range(11): go("rm%d" % k, [(0xDF8C, k)])
for k in range(7): go("boss%d" % k, [(0xD44F, k)], 5, [(0xDF56, 255), (0xDF57, 15), (0xDF92, 16), (0xDF91, 16)])
for k in range(15): go("shop%d" % k, [(0xFFF5, k), (0xDF8D, 99)], 7)
