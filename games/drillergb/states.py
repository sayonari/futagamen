"""確認用の状態を作る： python3 games/drillergb/states.py → .cache/drillergb/ に s0（始め），s6（17m あたり），m1000，mend（ほかの遊び方），d＜レベル＞＜0 か 1＞（お試し500m を自動で掘り進めた所），dying，result
自動の間は，エアとのこりを入れ直して進める"""
import os, pickle, random, sys
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."); sys.path.insert(0, os.path.join(R, "tools"))
from nesrun import Nes, ROOT
O = os.path.join(ROOT, ".cache", "drillergb"); os.makedirs(O, exist_ok=True); n = Nes(game="drillergb"); b = lambda a: int(n.peek(a)[0]); random.seed(2)
def save(f): n.run(1); pickle.dump(n.save_state(), open(os.path.join(O, f + ".st"), "wb"))
n.run(700); n.press("start", 5, 100); n.press("start", 5, 100); menu = n.save_state()
for i, m in enumerate(("m500", "m1000", "mend")):
    n.load_state(menu); n.run(1); [n.press("right", 5, 60) for _ in range(i)]; [n.press("a", 5, 100) for _ in range(3)]; n.run(300); save(m)
n.load_state(pickle.load(open(os.path.join(O, "m500.st"), "rb"))); n.run(1); save("s0"); last = None
for i in range(2500):
    n.poke(0xC686, 100); n.poke(0xC683, 3); n.press("down" if i % 9 < 6 else random.choice(["left", "right"]), 3, 2); n.press("a", 3, 6); v = (b(0xC68F), b(0xC68B) // 50)
    if v == (1, 0) and b(0xC68B) == 17 and last: save("s6"); last = None
    if v != last: save("d%d%d" % v); last = v
    if b(0xFF8B) != 6: break
print("場面", b(0xFF8B)); n.load_state(pickle.load(open(os.path.join(O, "d31.st"), "rb"))); n.run(1); n.poke(0xC686, 1); n.run(110); save("dying"); n.poke(0xC683, 0); n.run(500); save("result")
