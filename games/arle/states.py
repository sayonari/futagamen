"""確認用の状態を作る： python3 games/arle/states.py → .cache/arle/ に start（冒険の始まり．かぜのおか）"""
import os, pickle, sys
R = os.path.join(os.path.dirname(os.path.realpath(__file__)), "..", ".."); sys.path.insert(0, os.path.join(R, "tools"))
from nesrun import Nes, ROOT
O = os.path.join(ROOT, ".cache", "arle"); os.makedirs(O, exist_ok=True); n = Nes(game="arle"); P = lambda a, k=1: [int(v) for v in n.peek(a, k)]
def put(f): pickle.dump(n.save_state(), open(os.path.join(O, f + ".st"), "wb")); print(f, "部屋", P(0xA50D, 3), "マス", P(0xA82F, 2))
def go(s):
    for q in s.split():
        k, *t = q.split(":"); n.hold(k); n.run(int(t[0])); n.pad = 0; n.run(int(t[1]) if len(t) > 1 else 20)
if __name__ == "__main__":
    n.run(700); go("start:5:120 a:5:60 a:5:60 a:5:60 a:5:60 start:5:30")
    for i in range(42): go("a:5:70")      # 名前を入れる画面まで（名前は「あ」が並ぶ）
    go("down:5 down:5")
    for i in range(13): go("right:5:10")
    for i in range(60): go("a:5:80")
    n.run(200); put("start")
