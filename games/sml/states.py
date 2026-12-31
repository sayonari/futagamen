"""確認用の状態を作る： python3 games/sml/states.py
→ .cache/sml/ に w11，w21，w32，w43（それぞれの面の始め），room（1-1 の土管の中），over（ゲームオーバー）"""
import os, pickle, sys
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."); sys.path.insert(0, os.path.join(R, "tools"))
from nesrun import Nes, ROOT
O = os.path.join(ROOT, ".cache", "sml"); os.makedirs(O, exist_ok=True); n = Nes(game="sml"); b = lambda a: int(n.peek(a)[0]); save = lambda f: pickle.dump(n.save_state(), open(os.path.join(O, f + ".st"), "wb"))
for w, e in ((0x11, 0), (0x21, 3), (0x32, 7), (0x43, 11)):
    n.lib.retro_reset(); n.run(420)
    for a, v in ((0xFFB4, w), (0xFFE4, e), (0xFF9A, 2)): n.poke(a, v)
    n.run(3); n.press("start", 5, 3); n.poke(0xFF9A, 0); n.run(240); save("w%x" % w); print("%x" % w, hex(b(0xFFB3)))
def mx(): return (b(0xFFE5) * 20 + b(0xFFE6) - ((b(0xFFE9) & 31) - (b(0xFFA4) >> 3) + 32) % 32) * 8 + (b(0xFFA4) & 7) + b(0xC202) - 8 - 480
n.load_state(pickle.load(open(os.path.join(O, "w11.st"), "rb"))); n.run(2)
for i in range(3000):      # 1つめの入れる土管（始めから 328 ドット）に乗って，下を押す
    n.poke(0xC0D3, 0xF8); x = mx()
    if b(0xFFE5) < 3: break
    if x < 322: n.hold("right", "a") if i % 30 < 22 else n.hold("right")
    elif x > 342: n.hold("left", "a") if i % 30 < 22 else n.hold("left")
    else: n.hold("down")
    n.run(1)
n.pad = 0; n.run(120); print("部屋", b(0xFFE5), b(0xFFF9)); save("room")
n.load_state(pickle.load(open(os.path.join(O, "w11.st"), "rb"))); n.run(2); n.poke(0xDA15, 0)
for i in range(3000):
    n.hold("right"); n.run(1)
    if b(0xFFB3) in (0x39, 0x3A): break
n.pad = 0; n.run(60); print("ゲームオーバー", hex(b(0xFFB3)), b(0xDA15)); save("over")
