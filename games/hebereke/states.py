"""すごいへべれけの，8人それぞれの1人用の対戦の状態を作る（下画面の確認用）： python3 games/hebereke/states.py [人物の番号（0〜7） …]  → .cache/hebereke/c<番号>.st，人物を選ぶ画面 sel.st"""
import os, pickle, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT
C = os.path.join(ROOT, ".cache", "hebereke"); os.makedirs(C, exist_ok=True); n = Nes(game="hebereke"); put = lambda k: pickle.dump(n.save_state(), open(os.path.join(C, k + ".st"), "wb")); u = lambda a: int(n.peek(a)[0])
n.run(900); n.press("start", 5, 60); n.press("start", 5, 120); n.press("a", 5, 270); put("sel"); b = n.save_state()
for c in map(int, sys.argv[1:] or range(8)):
    n.load_state(b); n.run(1)
    for k in range(c % 4): n.press("right", 5, 30)
    if c > 3: n.press("down", 5, 30)
    for i in range(16):
        n.press("a", 5, 60)
        if u(0x7E0901) == 99 and u(0x7E1016): break
    n.run(80); put("c%d" % c); print(c, "人物", u(0x7E1010), "体力", u(0x7E1016))
