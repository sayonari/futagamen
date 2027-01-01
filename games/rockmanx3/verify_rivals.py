"""ビットとバイトが「ボスを何人たおすと出るか」（theme/app.js の out）が，ゲームと同じかの試験： python3 games/rockmanx3/verify_rivals.py   先に states.py
  こおった町の とびらの部屋へ入る手前から始め，たおした人数を変え，乱数をずらして，部屋に来た敵の種類を数える"""
import collections, os, pickle, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.argv = [sys.argv[0]]
sys.path.insert(0, os.path.join(HERE, "..", "..", "tools"))
from nesrun import Nes, ROOT
src = open(os.path.join(HERE, "states.py")).read().split('go("w:420 "')[0]; exec(compile(src.split('"""', 2)[2], "states", "exec"))
for k in range(1, 8):
    c = collections.Counter()
    for t in range(6):
        load("st2"); kit([1, 2, 3, 4, 5, 6, 8][:k], 0x1F); go("w:%d" % (3 + t * 7)); jump(1); w(0x9D6, t * 37 & 255, t * 91 & 255); fly([(3060, 1430), (2980, 1400), (2900, 1420)]); go("w:60")
        kinds = {u8(s + 10) for s in range(0xD18, 0x10D8, 0x40) if u8(s)}; c["ビット" if 0x46 in kinds else "バイト" if 0x47 in kinds else "出ない"] += 1
    print("たおした人数", k, dict(c))
