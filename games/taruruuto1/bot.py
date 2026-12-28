"""やり直しつきの自動操作：数十コマずつ無作為な操作を試し，やられたら少し前の状態へ戻して別の操作を試す（面を進めて場面を作るための道具）"""
import random
from gl import *
ACTS = [("right",), ("right", "a"), ("right", "b"), ("right", "a", "b"), ("b",), ("a",), ("left", "a"), ()]
W = [8, 6, 5, 4, 1, 1, 1, 1]

def run(nes, alive, done, prog, maxf=20000, chunk=24, log=None, acts=ACTS, w=W, seed=1, hook=None):
    """alive(ram)→やられていないか，done(ram)→面を抜けたか，prog(ram)→進み具合"""
    rnd = random.Random(seed); snaps = [(nes.save_state(), prog(nes.ram))]; f = 0; fails = 0; best = 0
    while f < maxf:
        act = rnd.choices(acts, w)[0]; ok = True
        if hook: hook(nes)
        for i in range(chunk):
            a = [k for k in act if not (k == "b" and i % 8 >= 4)]
            nes.hold(*a); nes.run(1); f += 1
            if log is not None: log.append(nes.ram)
            r = nes.ram
            if not alive(r): ok = False; break
            if done(r): nes.pad = 0; run.last = (snaps[-1][0], act); return True, f
        if ok:
            snaps.append((nes.save_state(), prog(nes.ram)))
            if snaps[-1][1] > best: best = snaps[-1][1]; fails = 0
            if len(snaps) > 400: snaps.pop(0)
        else:
            fails += 1; back = min(len(snaps) - 1, 1 + fails // 2)
            for _ in range(back): snaps.pop()
            nes.load_state(snaps[-1][0])
    nes.pad = 0
    return False, f

MIX = [("right",), ("right", "a"), ("right", "b"), ("right", "a", "b"), ("b",), ("a",), ("left", "a"), (), ("left",), ("left", "b"), ("a", "b"), ("up",), ("down", "b")]
MIXW = [8, 6, 5, 4, 1, 1, 1, 1, 2, 2, 2, 1, 1]
