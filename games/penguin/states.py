"""確認用の状態を作る： python3 games/penguin/states.py → .cache/penguin/ に title，foe（相手の紹介），s1（1 セットめ），won，lost，set2
玉の奥行きの番地を書いて，勝ち負けを早く付ける（確認用だけ）"""
import os, pickle, sys
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."); sys.path.insert(0, os.path.join(R, "tools"))
from nesrun import Nes, ROOT
O = os.path.join(ROOT, ".cache", "penguin"); os.makedirs(O, exist_ok=True); n = Nes(game="penguin"); b = lambda a: int(n.peek(a)[0])
def save(f): n.run(1); pickle.dump(n.save_state(), open(os.path.join(O, f + ".st"), "wb"))
def text():
    m = n.peek(0x01001800, 576).reshape(18, 32)[:, :20]; return " ".join("".join(chr(54 + v) if 11 <= v < 37 else str(v - 1) if 1 <= v <= 10 else " " for v in map(int, r)).strip() for r in m)
n.run(960); save("title")
for i in range(60):
    if "ADVERSARY" in text(): break
    n.press("start" if "PLAYER" in text() or "1P GAME" in text() else "a", 5, 45)
n.run(20); save("foe"); print(" ".join(text().split()))
for _ in range(60):
    if "HI" in text() and "GAME" in text(): break
    n.press("a", 5, 25)
n.run(260); save("s1"); st = n.save_state()
for nm, d in (("won", 0x18), ("lost", 0xE8)):
    n.load_state(st); n.run(1)
    for t in range(2500):
        n.run(1)
        if t % 20 == 0:
            for i in range(10):
                if b(0xD100 + 16 * i) == 0x61: n.poke(0xD102 + 16 * i, d)
        s = " ".join(text().split())
        if "SET" in s or "WIN" in s or "WON" in s: break
    n.run(60); print(nm, " ".join(text().split())); save(nm)
n.run(300); save("set2")
