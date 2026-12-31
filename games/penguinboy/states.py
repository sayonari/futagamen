"""確認用の状態を作る： python3 games/penguinboy/states.py [部屋の数=6] → .cache/penguinboy/ に title，intro，s1〜（各部屋の始め），clear1〜，over
部屋を早く終わらせるため，「あと何こ」の番地を書いて，つぎの 1 こで全部めくれたことにする（確認用だけ）"""
import os, pickle, random, sys
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."); sys.path.insert(0, os.path.join(R, "tools"))
from nesrun import Nes, ROOT
O = os.path.join(ROOT, ".cache", "penguinboy"); os.makedirs(O, exist_ok=True); n = Nes(game="penguinboy"); b = lambda a: int(n.peek(a)[0]); random.seed(3)
def save(f): n.run(1); pickle.dump(n.save_state(), open(os.path.join(O, f + ".st"), "wb"))
def mark(): return b(0x01001800 + 1) != 0 and b(0x01001800 + 32 * 5 + 1) != 0 and b(0x01001800 + 32 * 8 + 1) != 0
n.run(700); save("title"); n.press("start", 5, 1); [n.run(1) for _ in range(300) if b(0x01001C00 + 325) != 0x45]; n.run(4); save("intro")
for room in range(1, (int(sys.argv[1]) if len(sys.argv) > 1 else 6) + 1):
    for _ in range(80):
        n.run(10)
        if mark() and int(n.peek(0x03000000)[0]) in range(1, 150): break
    n.run(40); save("s%d" % room); N = b(0xC52E); P = b(0xC68C); print("部屋", room, "点", N, "枚", P, list(map(int, n.peek(0xC68D, P))))
    D = [tuple(int(v) for v in n.peek(0xC52F + i * 4, 4)) for i in range(N)]; st = n.save_state(); done = False
    for tr in range(40):
        n.load_state(st); n.run(1); k = "right"
        for t in range(500):
            o = n.peek(0x03000000, 4); y, x = int(o[0]) - 8, int(o[1]); d = min(D, key=lambda q: abs(q[0] + 8 - y) + abs(q[1] + 4 - x)); [n.poke(0xC68D + i, 1 if i in (d[2] & 127, d[3]) else 0) for i in range(P)]
            if t % 24 == 0: k = random.choice(["up", "down", "left", "right"])
            n.hold(k, *(("b",) if t % 8 < 4 else ())); n.run(1)
            if not n.peek(0xC68D, P).any(): done = True; break
        if done: break
    n.pad = 0; print("  めくった", done, tr); n.run(300); save("clear%d" % room); n.run(500); n.press("a", 5, 60); n.press("start", 5, 60)
n.load_state(pickle.load(open(os.path.join(O, "s1.st"), "rb")))
for _ in range(6000):
    n.run(1)
    if b(0x01001800 + 21) == 0 and b(0x01001800) == 0: break
n.run(60); save("over")
