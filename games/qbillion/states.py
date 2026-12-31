"""確認用の状態を作る： python3 games/qbillion/states.py [面の番号 1〜 …] → .cache/qbillion/ に g<番号−1>（その面の始め），title．面の番号 $C117 を書いて入る（確認用だけ）"""
import os, pickle, sys
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."); sys.path.insert(0, os.path.join(R, "tools"))
from nesrun import Nes, ROOT
O = os.path.join(ROOT, ".cache", "qbillion"); os.makedirs(O, exist_ok=True); n = Nes(game="qbillion")
def save(f): n.run(1); pickle.dump(n.save_state(), open(os.path.join(O, f + ".st"), "wb"))
n.run(400); save("title"); n.press("start", 5, 120); n.press("start", 5, 220); n.press("start", 12, 200); st = n.save_state()
for k in [int(a) - 1 for a in sys.argv[1:]] or [0, 1, 2, 3, 4, 6, 7, 10, 11, 15, 29, 50]:
    n.load_state(st); n.run(1); n.poke(0xC117, k); n.press("start", 12, 160); save("g%d" % k)
