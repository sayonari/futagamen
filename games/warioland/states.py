"""確認用の状態を作り，地図を照合する： python3 games/warioland/states.py [面の番号,…]
→ .cache/warioland/rb.st（はじめの世界の地図），lv<番号>.st（その面の始め）．面の番号は書きかえて入る（確認用だけ）"""
import os, pickle, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools")); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from nesrun import Nes, ROOT
import wl
C = os.path.join(ROOT, ".cache", "warioland"); os.makedirs(C, exist_ok=True); n = Nes(game="warioland"); R = wl.Rom(bytes(n.romdata)); P = lambda a, v: n.poke(0x04000000 + a - 0xA000, v)
n.run(700); n.press("start", 5, 900); n.press("start", 8, 260); n.press("start", 8, 300); n.hold("up"); n.run(30); n.pad = 0; n.run(60); st = n.save_state(); pickle.dump(st, open(os.path.join(C, "rb.st"), "wb"))
for lv in [int(x) for x in (sys.argv[1] if len(sys.argv) > 1 else "7,0,17").split(",")]:
    n.load_state(st); n.run(5); n.hold("a"); n.run(6); n.pad = 0
    for k in range(260):
        if k < 170: P(0xA804, lv); P(0xA7A0, lv)
        n.run(1)
    n.run(60); m = R.blocks(lv)[1]; c = n.peek(0xC000, 0x2000); pickle.dump(n.save_state(), open(os.path.join(C, "lv%d.st" % lv), "wb")); print("面 %d（コース %d）：マスの一致 %d / 8192" % (lv, R.number(lv), sum(int(a) & 127 == b for a, b in zip(c, m))), flush=True)
