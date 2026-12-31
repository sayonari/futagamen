"""がんばれゴエモン（ゆき姫救出絵巻）の確認用の状態を作る（下画面の中では使わない）
  python3 games/goemon1/states.py            → .cache/goemon1/st0.st 〜 st8.st（各ステージの始まり）と p1.st
  ステージの番号 $7E0082 を書きかえ，場面 $7E0070 を 4（読みこみ）に戻すと，そのステージの頭から始まる"""
import os, pickle, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT
C = os.path.join(ROOT, ".cache", "goemon1"); os.makedirs(C, exist_ok=True); n = Nes(game="goemon1"); W = lambda a: int(n.peek(0x7E0000 + a)[0])
def save(k): pickle.dump(n.save_state(), open(os.path.join(C, k + ".st"), "wb"))
n.run(800); save("title")
for _ in range(12):
    n.press("start", 5, 120)
    if W(0x70) == 10: break
while W(0x70) != 10: n.run(10)
n.run(300); save("p1"); S = n.save_state()
for s in range(9):
    n.load_state(S)
    for a, v in ((0x82, s), (0x8A, 0), (0x8C, 0), (0x72, 0), (0x70, 4)): n.poke(0x7E0000 + a, v)
    for _ in range(2000):
        n.run(1)
        if W(0x70) == 10: break
    n.run(200); save("st%d" % s); print(s, "部屋", W(0x8A), "種類", W(0x8C))
