"""ROM の表から作った物を，本物のゲームの画面・メモリと照らす．  python3 games/momoden/verify.py mon map   （先に play.py の a で .cache/momoden/field.st を作る）"""
import os, pickle, sys; HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, "..", ".."); sys.path.insert(0, os.path.join(ROOT, "tools")); sys.path.insert(0, HERE)
import numpy as np, gamelib, romdata
from nesrun import Nes
n = Nes(game="momoden"); n.run(3); C = os.path.join(ROOT, ".cache", "momoden"); R = romdata.Rom(gamelib.prg(n.romdata)); ST = pickle.load(open(os.path.join(C, "field.st"), "rb"))
def field(): n.load_state(ST); n.run(2)
def fight(i): field(); n.poke(0xD7, i); n.hold("down"); n.run(16); n.pad = 0
if "mon" in sys.argv:        # 103 体の絵：戦いの画面のどこかに，色まで同じ絵があるか
    bad = []
    for i in range(1, 103):
        if i in (93, 99): continue
        fight(i); n.run(250 if i > 93 else 170); f = n.frame[:160].astype(int); o, org, sp = R.monpic(i); a = o[..., 3] > 0; best = 1.0
        for y in range(0, 160 - o.shape[0] + 1, 8):
            for x in range(0, 257 - o.shape[1], 8):
                q = f[y:y + o.shape[0], x:x + o.shape[1]]
                if q.shape == o[..., :3].shape:
                    e = (np.abs(q[a] - o[..., :3][a].astype(int)).sum(1) > 24).mean()
                    if e < best: best = e; at = (x, y)
        if best > 0.02: bad.append((i, R.msg(0x32F + i).split("\n")[0], round(float(best), 2), at, (org[0] * 8, org[1] * 8)))
    print("合わない絵", bad)
if "map" in sys.argv:        # 地図のマスと，メモリの 16×15 のマス（$0200）
    bad = 0; num = 0
    for m in list(range(1, 39)) + list(range(40, 73)):
        field(); n.poke(0x6A, m); n.run(200); r = n.ram; x, y = int(r[0x38]), int(r[0x39]); T = R.tiles(m); w = r[0x200:0x2F0].reshape(15, 16); k = 0
        for j in range(15):
            for i in range(16):
                a, b = x - 8 + i, y - 7 + j
                if 0 <= a < T.shape[1] and 0 <= b < T.shape[0]: num += 1; k += T[b, a] != w[j, i]
        if k: print("地図", m, "ちがうマス", k, int(r[0x7F]), (x, y)); bad += k
    print("くらべたマス", num, "ちがい", bad)
