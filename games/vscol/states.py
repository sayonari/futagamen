"""確認用の状態を作る： python3 games/vscol/states.py → .cache/vscol/ に menu（ゲームえらび），p0〜p3（たまご・ゆきだま・レース・たっくの途中）"""
import os, pickle, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.realpath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT
O = os.path.join(ROOT, ".cache", "vscol"); os.makedirs(O, exist_ok=True); n = Nes(game="vscol"); put = lambda f: pickle.dump(n.save_state(), open(os.path.join(O, f + ".st"), "wb"))
n.run(500); n.press("start", 5, 152); n.press("start", 5, 132); put("menu"); base = n.save_state()
for k in range(4):
    n.load_state(base)
    for _ in range(k): n.press("down", 5, 17)
    for _ in range(4): n.press("start", 5, 132)
    n.run(900); put("p%d" % k); print(k, "背景 1 の並び", int(n.peek(0x6000007)[0]))
