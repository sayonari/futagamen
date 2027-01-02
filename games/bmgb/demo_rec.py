"""題名画面を放っておき，デモ演奏のあいだの値を記録する．  python3 games/bmgb/demo_rec.py <id> [コマ数] → .cache/<id>/demo_rec.pkl（live_test.py が使う）
  動いている間ずっと何も押さない．上の画面は 30 コマに 1 枚だけ残す"""
import os, pickle, sys
R = os.path.join(os.path.dirname(os.path.realpath(__file__)), "..", ".."); sys.path.insert(0, os.path.join(R, "tools"))
import gamelib
from nesrun import Nes, ROOT
gid = sys.argv[1]; N = int((sys.argv[2:] or [19000])[0]); G = gamelib.game(gid); P = gamelib.points(G, ext=True); n = Nes(game=gid); S = []; im = None
for f in range(N):
    n.run(1)
    if f % 30 == 0: im = n.frame.copy()
    if f % 3 == 0: S.append((gamelib.read_all(n, P), im))
pickle.dump({"steps": S, "every": 3}, open(os.path.join(ROOT, ".cache", gid, "demo_rec.pkl"), "wb")); print(gid, len(S))
