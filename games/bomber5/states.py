"""スーパーボンバーマン5 の確認用の状態を作る： python3 games/bomber5/states.py
  → .cache/bomber5/title.st（題名），s1.st（ノーマルゲーム 1-01 のはじめ）"""
import os, pickle, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT
C = os.path.join(ROOT, ".cache", "bomber5"); os.makedirs(C, exist_ok=True); n = Nes(game="bomber5"); u = lambda a: int(n.peek(0x7E0000 | a)[0])
def save(k): pickle.dump(n.save_state(), open(os.path.join(C, k + ".st"), "wb"))
n.run(900); n.press("start", 5, 200); save("title")
n.press("start", 5, 200)
for _ in range(6): n.press("a", 5, 200)
n.run(60); n.press("a", 5, 420); save("s1"); print("盤", hex(u(0x1053)), "自分", hex(u(0x507)), u(0x567), u(0x5C7))
