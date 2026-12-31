"""スーパーテトリス3の確認用の状態を作る： python3 games/stetris3/states.py → .cache/stetris3/ に Mte Mts（テトリス），Mme Mms（マジカリス），Msc Msp（スパークリス），over（おしまい）"""
import os, pickle, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT
C = os.path.join(ROOT, ".cache", "stetris3"); os.makedirs(C, exist_ok=True); n = Nes(game="stetris3"); b = lambda x: int(n.peek(0x7E0000 + x)[0]); sv = lambda k: pickle.dump(n.save_state(), open(os.path.join(C, k + ".st"), "wb"))
n.run(1000)
for k, w in (("start", 200), ("a", 92), ("a", 22), ("a", 22), ("a", 22), ("start", 62), ("start", 62), ("a", 62), ("a", 122), ("a", 122), ("a", 122), ("a", 202)): n.press(k, 5, w)
s1 = n.save_state()
for k, m, s in (("te", (), 0), ("ts", (), 1), ("me", ("right",), 0), ("ms", ("right",), 1), ("sc", ("down",), 0), ("sp", ("down",), 1)):
    n.load_state(s1); n.press("a", 5, 200)
    for q in m: n.press(q, 5, 20)
    n.press("a", 5, 60)
    if s: n.press("down", 5, 20)
    for _ in range(4): n.press("a", 5, 130)
    for _ in range(20):
        if b(0x153E) == 4 and n.frame.mean() > 20: break
        n.press("a", 5, 60)
    n.run(20); sv("M" + k); print(k, "遊び方", b(0x1900), "場面", b(0x153E))
n.load_state(pickle.load(open(os.path.join(C, "Mte.st"), "rb"))); n.run(1); n.hold("down")
for _ in range(6000):
    n.run(1)
    if b(0x153E) >= 0x15: break
n.pad = 0; n.run(30); sv("over")
