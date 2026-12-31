"""超魔界村の，どの面からでも始めた状態を作る（下画面の確認用）： python3 games/chomakai/states.py [面の番号（$028D：0 1 2 3 6 7 8 9）-なかば（0/1） …]  → .cache/chomakai/k<番号><なかば>.st
1面を始めて，ミスをさせ，面を読みこむ前に番号を書く（下画面の「旅路」と同じやり方）"""
import os, pickle, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT
C = os.path.join(ROOT, ".cache", "chomakai"); os.makedirs(C, exist_ok=True); n = Nes(game="chomakai"); u = lambda a: int(n.peek(a)[0])
n.run(700); n.press("start", 5, 200); n.press("start", 5, 300)
for i in range(7): n.press("start", 5, 150)
n.press("start", 5, 30); n.run(90); base = n.save_state(); pickle.dump(base, open(os.path.join(C, "s1.st"), "wb"))
for a in sys.argv[1:] or ["0-1", "1-0", "2-0", "3-0", "6-0", "7-0", "8-0", "8-1", "9-0"]:
    k, h = map(int, a.split("-")); n.load_state(base); n.run(5)
    for i in range(8): n.poke(0x7E045E, 250); n.run(4)
    for i in range(330):
        n.run(6)
        if u(0x7E0278) == 2: n.poke(0x7E028D, k); n.poke(0x7E028F, h)
    pickle.dump(n.save_state(), open(os.path.join(C, "k%d%d.st" % (k, h)), "wb")); print(a, "番号", u(0x7E028D), "場面", u(0x7E0278))
