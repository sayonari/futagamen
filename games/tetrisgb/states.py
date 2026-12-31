"""確認用の状態を作る： python3 games/tetrisgb/states.py → .cache/tetrisgb/ に play（始め），well（棒で 4 列消せる形），over（ゲームオーバー）"""
import os, pickle, sys
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."); sys.path.insert(0, os.path.join(R, "tools"))
from nesrun import Nes, ROOT
O = os.path.join(ROOT, ".cache", "tetrisgb"); os.makedirs(O, exist_ok=True); n = Nes(game="tetrisgb"); b = lambda a: int(n.peek(a)[0]); save = lambda f: pickle.dump(n.save_state(), open(os.path.join(O, f + ".st"), "wb"))
n.run(1000); n.press("start", 5, 60); n.press("start", 5, 60); n.press("start", 5, 60); save("play")
T = [0x84, 0x81, 0x83, 0x82, 0x86, 0x85]
for r in range(12, 18):
    for c in range(9):
        if r > 13 or c < 6 + r % 2: n.poke(0xC802 + r * 32 + c, T[(c * 3 // 4 + r // 2) % 6])
n.poke(0xFFAE, 8); n.poke(0xFFE3, 2); n.run(60); save("well")      # $FFE3：盤面を画面へ書き直す段
for i in range(3000):
    n.hold("down") if i % 50 < 45 else n.hold(); n.run(1)
    if b(0xFFE1) == 0x0D: break
n.pad = 0; n.run(80); print("場面", hex(b(0xFFE1))); save("over")
