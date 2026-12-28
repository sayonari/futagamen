"""クラブごとの飛距離の目安を測る（風 0m の 1 番ホールのティーから，いちばん強く・真っすぐ打ったとき）．
  python3 games/golf/clubs.py  → 画面の点の数（px）と，1px＝2.15m としたときの m を表示"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
g = G(); n = g.n
g.seq("w:260 start:5 w:120 start:5 w:300"); r = n.ram
print("wind", r[0x1C] * 10 + r[0x1B]); st = n.save_state()
def shot(club, w1, w2):
    n.load_state(st)
    for _ in range(club): g.seq("down:3 w:6")
    assert n.ram[0x17] == club
    g.seq("a:3 w:%d a:3 w:%d a:3 w:430" % (w1, w2)); r = n.ram
    return math.hypot(int(r[0x38]) - 187, int(r[0x3B]) - 214), int(r[0x38]), int(r[0x3B]), int(r[0x2C])
best = (0, 42, 16)        # 総当たりで，いちばん飛んだ間合い（パワーの頂点あたり．少し右へ出る）
for club in range(13):
    d = shot(club, best[1], best[2]); print("club", club, "%.1f px  %d m" % (d[0], round(d[0] * 2.15)), d[1:])
