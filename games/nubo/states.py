"""確認用の状態を作る： python3 games/nubo/states.py → .cache/nubo/ に pw（あいことばを入れる画面），B0〜B7（8 つの面の始まり．ゲームの隠し画面 STAGE SELECT から）"""
import os, pickle, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.realpath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT
O = os.path.join(ROOT, ".cache", "nubo"); os.makedirs(O, exist_ok=True); n = Nes(game="nubo"); put = lambda f: pickle.dump(n.save_state(), open(os.path.join(O, f + ".st"), "wb"))
n.run(500); n.press("start", 5, 120); n.press("start", 5, 120); n.press("down", 4, 20); n.press("a", 4, 100); put("pw")
for i, k in enumerate((0, 2, 1, 3)):
    for _ in range(k): n.press("a", 4, 20)
    if i < 3: n.press("right", 4, 20)
n.press("start", 4, 300); base = n.save_state()
for k in range(8):
    n.load_state(base)
    for _ in range(k): n.press("right", 4, 20)
    n.press("a", 4, 200)
    for _ in range(40):
        if n.peek(0xFFA9, 2).tolist() == [2, 1]: break
        n.press("a", 4, 60)
    n.run(150); put("B%d" % k); print(k, "面", int(n.peek(0xD4C0)[0]), "画面", int(n.peek(0xD4C2)[0]), n.peek(0xFFA9, 2).tolist())
