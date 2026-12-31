"""確認用の状態を作る： python3 games/puyogb/states.py → .cache/puyogb/ に st1（ステージ 1），lesson（やさしい），toko2（とことん），won（勝った所），lost（負けた所），stage10
勝ち負けは，どちらかの盤面を埋めて早く終わらせて作る"""
import os, pickle, sys
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."); sys.path.insert(0, os.path.join(R, "tools"))
from nesrun import Nes, ROOT
O = os.path.join(ROOT, ".cache", "puyogb"); os.makedirs(O, exist_ok=True); n = Nes(game="puyogb"); b = lambda a: int(n.peek(a)[0])
def save(f): n.run(1); pickle.dump(n.save_state(), open(os.path.join(O, f + ".st"), "wb"))
def load(st): n.load_state(st); n.run(1)
def start(k=140): n.press("start", 5, k)
def fill(base):
    for r in range(3, 17):
        for c in range(1, 7): n.poke(base + r * 8 + c, 0x51 if (r + c) % 2 else 1 + 16 * ((r * 3 + c) % 4))
def ready():
    for i in range(400):
        n.run(10)
        if b(0xC8B2) and b(0xCE25) == 1 and 50 < b(0xCE28) < 100: return
        if i % 12 == 11 and not b(0xC8B2): n.press("start", 4, 4)
n.run(900); start(); menu = n.save_state(); start(); start(); ready(); save("st1"); st1 = n.save_state()
load(menu); start(); n.press("left", 5, 40); start(); ready(); save("lesson")
load(menu); n.press("down", 5, 30); n.press("down", 5, 30); start(200); n.press("a", 5, 200); ready(); save("toko2")
load(st1); fill(0xCA40); n.run(300); save("won"); load(st1); fill(0xC780); n.run(210); save("lost")
load(st1)
while b(0xC1BE) < 12: fill(0xCA40); s = b(0xC1BE); n.run(400); [n.press("start", 4, 80) for _ in range(12) if b(0xC1BE) == s and not b(0xC8B2)]; ready()
save("stage10"); print("できました")
