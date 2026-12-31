"""がんばれゴエモン2 の確認用の状態を作る（下画面の中では使わない）
  python3 games/goemon2/states.py [えりあ,番 …]   → .cache/goemon2/map.st（日本地図），e<えりあ>_<番>.st（例：0,0 は さいしょの道中，2,1 は あかふく むら）
  さいしょの道中を自動で走って日本地図へ出し，えりあ $7E00D2 と番 $7E0092 を書きかえてから入る"""
import os, pickle, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT
C = os.path.join(ROOT, ".cache", "goemon2"); os.makedirs(C, exist_ok=True); n = Nes(game="goemon2"); u = lambda a: int(n.peek(0x7E0000 + a)[0]) | int(n.peek(0x7E0001 + a)[0]) << 8
def save(k): pickle.dump(n.save_state(), open(os.path.join(C, k + ".st"), "wb"))
M = os.path.join(C, "map.st")
if not os.path.exists(M):
    n.run(700); save("title")
    ok = lambda: u(0x84) == 3 and u(0x1786) & 255 and u(0xAE)
    for _ in range(40):
        for _ in range(12):
            n.run(10)
            if ok(): break
        if ok(): break
        n.press("start", 5, 0)
    if not ok(): raise SystemExit("道中に入れませんでした")
    n.run(120); save("p1")
    for i in range(12000):
        x = u(0x1702) + u(0x40A); n.poke(0x7E0446, 6)
        if x < 5246: n.poke(0x7E040E, 0x38); n.poke(0x7E040F, 0); n.hold("right")      # 空を飛ばせて，ゴールの たぬきの 前へ
        else: n.hold(*(["y"] if i % 16 < 4 else []))
        n.run(1)
        if u(0x84) == 8: break
    n.pad = 0; n.run(400); save("map")
for a in sys.argv[1:]:
    ar, k = [int(q) for q in a.split(",")]; n.load_state(pickle.load(open(M, "rb"))); n.poke(0x7E00D2, ar); n.poke(0x7E0092, k); n.press("b", 5, 380); save("e%d_%d" % (ar, k)); print(a, "部屋 %X" % u(0x98))
