"""装備の番地さがし：1-1 の開始直後に候補の番地へ値を入れ，(1) 16 コマで進む距離，(2) 爆弾を 2 個置けるか，(3) 爆風の大きさ，
(4) 置いてから爆発までのコマ数，(5) ブロックをすり抜けるか を測る．"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gl, wram
gl._nes = wram.NesW(game="bomberman2")
from gl import *
n = nes(); load("s11"); st = n.save_state(); r0 = n.ram


def fire(f): return int(((f[:, :, 0] > 200) & (f[:, :, 1] > 100) & (f[:, :, 2] < 120)).sum())


def trial(pokes):
    out = {}
    n.load_state(st)
    for a, v in pokes: n.poke(a, v)
    n.run(2); x0 = int(n.ram[0x91]); n.hold("right"); n.run(16); n.pad = 0; out["dx"] = int(n.ram[0x91]) - x0
    # (0,2) はブロック．そのまま右へ押し続けて入れるか
    n.hold("right"); n.run(40); n.pad = 0; out["wall"] = int(n.ram[0x91])
    n.load_state(st)
    for a, v in pokes: n.poke(a, v)
    n.run(2); n.press("a", 3, 3); n.hold("down"); n.run(16); n.pad = 0; n.run(2); n.press("a", 3, 3)
    w = n.wram; out["bombs"] = sum(1 for i in range(0x314, 0x474) if w[i] & 0x80 or w[i] in (0x10, 0x11, 0x12, 0x13, 0x08))
    out["cells"] = sorted(set(int(w[i]) for i in range(0x314, 0x474)) - {0, 0x20, 0x40, 0x21, 0x22})
    best = 0; when = None
    for t in range(60):
        n.run(5); c = fire(n.frame)
        if c > base_fire + 150 and when is None: when = t * 5
        best = max(best, c)
    out["fire"] = best; out["when"] = when; out["lives"] = int(n.ram[0x4E5])
    return out


base_fire = 10 ** 6; base = trial([]); base_fire = 0
n.load_state(st); n.run(30); base_fire = fire(n.frame); base = trial([]); print("base", base, flush=True)
cands = [int(x, 16) for x in sys.argv[1:]] or list(range(0x36B, 0x380)) + list(range(0x80, 0xA0))
for a in cands:
    for v in (1, 2, 0x80):
        if r0[a] == v: continue
        t = trial([(a, v)])
        d = {k: t[k] for k in t if t[k] != base[k]}
        if d: print("%03X=%d (もと %d)" % (a, v, r0[a]), d, flush=True)
