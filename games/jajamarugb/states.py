"""確認用の状態を .cache/jajamarugb/ に作る：a（はじめの場面），low（ハート 10），ar<場面>（ハートを保って自動で進め，場面が変わった所．22 と 21 がボス）"""
import os, random, sys; R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path.insert(0, os.path.join(R, "games", "dq12gb", "dev"))
from k import N
n = N("jajamarugb"); os.makedirs(n.d, exist_ok=True); b = lambda a: int(n.n.peek(a)[0]); w = lambda a: b(a) | b(a + 1) << 8
n.go("w:600 start:5:60 start:5:120 a:5:120 a:5:120 a:5:120 start:5:120 a:5:120 right:60:10 b:5:20 right:60:10 a:10:40 right:60:5", False); n.save("a"); s = n.st(); n.wr((0xC27E, 0), (0xC27F, 0x10)); n.save("low"); n.n.load_state(s); random.seed(1); p = None; bx = st = 0
for i in range(1500):
    if b(0xC27E) < 5: n.wr((0xC27E, 5), (0xC27F, 0))
    ar, x = b(0xC2CA), w(0xC2BB)
    if ar != p: p = ar; bx = 0; n.save("ar%d" % ar); print("場面", ar)
    if x > bx + 4: bx = x; st = 0
    else: st += 1
    j = random.random(); d = random.choice(["right"] * (5 if st < 30 else 2) + ["left"])
    if j < .4: n.n.hold(d, "a"); n.n.run(random.choice([14, 34]))
    elif j < .5 and st > 10: n.n.hold(random.choice(["up", "down"]), random.choice(["a", "b"])); n.n.run(12)
    else: n.n.hold(d); n.n.run(3); n.n.pad = 0; n.n.hold("b"); n.n.run(5)
    n.n.pad = 0; n.n.run(5)
