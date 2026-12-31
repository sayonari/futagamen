"""確認用の状態を作る： python3 games/korokoro/states.py [面の番号 0〜31 …] → .cache/korokoro/ に s1（1-1 の始め），up1（1-1 の少し先），miss，st<番号>（ほかの面の始め）
ほかの面へは，面の番号 $C194 を書いてから やり直して入る（確認用だけ）"""
import os, pickle, sys
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."); sys.path.insert(0, os.path.join(R, "tools"))
from nesrun import Nes, ROOT
O = os.path.join(ROOT, ".cache", "korokoro"); os.makedirs(O, exist_ok=True); n = Nes(game="korokoro"); b = lambda a: int(n.peek(a)[0])
def save(f): n.run(1); pickle.dump(n.save_state(), open(os.path.join(O, f + ".st"), "wb"))
def go(y1):
    y = b(0xFFA8) << 8 | b(0xFFA9)
    while y > y1 and b(0xC114) == 1: y -= 5; n.poke(0xFFA8, y >> 8); n.poke(0xFFA9, y & 255); n.run(2); y = b(0xFFA8) << 8 | b(0xFFA9)
def ok(): return b(0xC114) == 1 and b(0xC1AC) == 16 and int(n.peek(0x01001C08)[0]) == 0xD3
n.run(700); n.press("start", 5, 100); n.press("start", 5, 100)
for _ in range(3): n.press("a", 5, 100 if _ < 2 else 200)
for _ in range(20):
    if ok(): break
    n.press("a", 5, 150)
n.run(360); save("s1"); s1 = n.save_state(); n.hold("up"); n.run(180); go(0xE00); n.pad = 0; save("up1"); n.load_state(s1); n.run(1); n.hold("up"); n.run(100); go(0xC10); n.pad = 0
for _ in range(400):
    if b(0xC114) == 4: break
    y = b(0xFFA8) << 8 | b(0xFFA9); y -= 5; n.poke(0xFFA8, y >> 8 & 255); n.poke(0xFFA9, y & 255); n.run(4)
n.run(200); print("場面", b(0xC114)); save("miss"); miss = n.save_state()
for k in [int(a) for a in sys.argv[1:]] or [3, 8, 13, 18, 22, 27, 30]:
    n.load_state(miss); n.run(1); n.poke(0xC194, k)
    for _ in range(20):
        n.press("a", 5, 120)
        if ok(): break
    n.run(300); save("st%d" % k); print(k, "場面", b(0xC114), "広さ", [int(x) for x in n.peek(0xC1AA, 8)], "組", b(0xFFB6))
