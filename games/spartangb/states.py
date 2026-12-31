"""確認用の状態を .cache/spartangb/ に作る：sel（EASY・HARD をえらぶ画面），s0〜s5（各ミッションの始め．$FFBB を書いて飛ぶ），boss0〜（ボスが出た所．体力を戻しながら自動で進む．出ないこともある），low（体力がへった所）"""
import os, random, sys; R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path.insert(0, os.path.join(R, "games", "dq12gb", "dev"))
from k import N
n = N("spartangb"); os.makedirs(n.d, exist_ok=True); b = lambda a: int(n.n.peek(a)[0]); n.go("w:600 start:5:60", False); n.save("sel")
for k in range(6): n.load("sel"); n.wr((0xFFBB, k)); n.go("start:5:5 w:305", False); n.save("s%d" % k)
n.load("s0"); n.wr((0xC717, 20)); n.save("low")
for k in (0, 1, 2, 5):
    random.seed(k); n.load("s%d" % k)
    for t in range(2600):
        if b(0xC219) and t > 20: n.save("boss%d" % k); print("ボス", k); break
        n.wr((0xC717, 0x50), (0xC73E, 9)); n.n.hold(random.choice(["right"] * 4 + ["down"]), *random.choice([["a"], ["b"], ["b"], ["up", "b"], ["up"], []])); n.n.run(6); n.n.pad = 0; n.n.run(3)
