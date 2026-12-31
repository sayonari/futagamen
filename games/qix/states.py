"""確認用の状態を作る： python3 games/qix/states.py → .cache/qix/ に s1（始め），cl0（39% 取った所），over（ゲームオーバーのあと）"""
import os, pickle, sys
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."); sys.path.insert(0, os.path.join(R, "tools"))
from nesrun import Nes, ROOT
O = os.path.join(ROOT, ".cache", "qix"); os.makedirs(O, exist_ok=True); n = Nes(game="qix"); b = lambda a: int(n.peek(a)[0])
def save(f): n.run(1); pickle.dump(n.save_state(), open(os.path.join(O, f + ".st"), "wb"))
n.run(700); n.press("start", 5, 80); n.press("start", 5, 80); n.run(640); save("s1"); st = n.save_state()
for w in range(0, 900, 60):
    n.load_state(st); n.run(1 + w); n.hold("right"); n.run(60); n.hold("up", "a"); n.run(420); n.pad = 0; n.run(40)
    if b(0xC640) > 20: save("cl0"); print("取った", b(0xC640)); break
for i in range(20000):
    n.run(1)
    if not b(0xC642): n.run(200); save("over"); break
print("のこり", b(0xC642))
