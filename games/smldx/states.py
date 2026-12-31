"""確認用の状態を .cache/smldx/ に作る：l0〜l11（コースの始め），miss（やられた所），over（ゲームオーバー），room（1-1 の土管の中）"""
import os, sys; R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path.insert(0, os.path.join(R, "games", "dq12gb", "dev"))
from k import N
n = N("smldx"); os.makedirs(n.d, exist_ok=True); b = lambda a: int(n.n.peek(a)[0])
for e in range(12):
    n.n.lib.retro_reset(); n.n.run(420); n.wr((0xFFB4, (e // 3 + 1) << 4 | e % 3 + 1), (0xFFE4, e), (0xFF9A, 2)); n.n.run(3); n.n.press("start", 5, 3); n.wr((0xFF9A, 0)); n.n.run(200); n.save("l%d" % e)
def mx(): return (b(0xFFE5) * 20 + b(0xFFE6) - ((b(0xFFE9) & 31) - (b(0xFFA4) >> 3) + 32) % 32) * 8 + (b(0xFFA4) & 7) + b(0xC202) - 8 - 480
n.load("l0")
for i in range(3000):
    n.wr((0xC0D3, 0xF8)); x = mx()
    if b(0xFFE5) < 3: break
    k = ["right"] if x < 322 else ["left"] if x > 342 else ["down"]; n.n.hold(*k, *(["a"] if k[0] != "down" and i % 30 < 22 else [])); n.n.run(1)
n.n.pad = 0; n.n.run(120); n.save("room"); print("部屋", b(0xFFE5))
n.load("l0"); n.wr((0xDA15, 0)); s = 0
for i in range(3000):
    n.n.hold("right"); n.n.run(1)
    if b(0xFFB3) == 1 and not s: s = 1; n.save("miss")
    if b(0xFFB3) in (0x39, 0x3A): break
n.n.pad = 0; n.n.run(60); n.save("over"); print("終わり", hex(b(0xFFB3)))
