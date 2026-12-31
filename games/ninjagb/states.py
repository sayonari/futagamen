"""確認用の状態を .cache/ninjagb/ に作る：title（題名），s<場面>（0〜18．場面の番号を書きかえて飛ぶ．下画面の「絵巻」と同じ書き方），dead（やられた所）"""
import os, sys; R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path.insert(0, os.path.join(R, "games", "dq12gb", "dev"))
from k import N
n = N("ninjagb"); os.makedirs(n.d, exist_ok=True); b = lambda a: int(n.n.peek(a)[0]); n.go("w:620 start:5:200", False); n.save("title"); n.n.press("start", 5, 0)
for i in range(400):
    n.n.run(1)
    if b(0xC001) == 4 and b(0xC002) == 5: break
s = n.st()
for k in range(19): n.n.load_state(s); n.n.run(1); n.wr((0xC070, k), (0xC003, 0), (0xC002, 4)); n.n.run(400); n.save("s%d" % k)
n.load("s0"); n.wr((0xC09B, 1)); n.n.hold("right")
for i in range(1500):
    n.n.run(1)
    if b(0xC002) == 14: break
n.n.pad = 0; n.n.run(20); n.save("dead")
