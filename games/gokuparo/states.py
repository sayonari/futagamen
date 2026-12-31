"""極上パロディウスの確認用の状態を作る： python3 games/gokuparo/states.py [面の番号 0〜8 …]
  → .cache/gokuparo/sel.st（パワーアップえらび．マニュアル） g1.st（1面のはじめ） st<番号>.st（その面のはじめ．$7E1FCC に書いて始める＝下画面の「行った 面から はじめる」と同じ）"""
import os, pickle, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT
C = os.path.join(ROOT, ".cache", "gokuparo"); os.makedirs(C, exist_ok=True); n = Nes(game="gokuparo"); u = lambda a: int(n.peek(0x7E0000 | a)[0]) | int(n.peek(0x7E0001 + a)[0]) << 8
def save(k): pickle.dump(n.save_state(), open(os.path.join(C, k + ".st"), "wb"))
n.run(900)
for _ in range(4): n.press("start", 5, 200)
n.press("a", 5, 200); n.press("down", 5, 30); save("sel"); sel = n.save_state()
for k in [None] + [int(a) for a in sys.argv[1:]]:
    n.load_state(sel); n.press("a", 5, 20)
    for _ in range(80):
        if k is not None: n.poke(0x7E1FCC, k)
        n.run(2)
    n.run(380); save("g1" if k is None else "st%d" % k); print(k, "面", u(0x90), "表", hex(u(0x1B54)), "自機", hex(u(0xB70)))
