"""忍者龍剣伝III：忍術の持ち替え（アイテムを自機の位置に出してゲームに取らせる）を，動いている最中に行う試験（先に tools/build.py と play.py states）．  python3 games/ninjaryu3/verify.py
本物の下画面をつなぎ，右へ走る・跳ぶなどの状態で，時機を変えてタッチする．見ること：忍術が替わるか／替わるまでのコマ数／取りそこねたアイテムが残らないか／残機が変わらないか"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "pacman"))
from rig import *
r = Rig("ninjaryu3", store={"ninjaryu3_ds": {"stock": [0, 1, 2, 3, 4], "deaths": [0] * 7, "swaps": 0, "reached": 0, "clears": 0}}); n = r.n; m = lambda a: int(n.ram[a]); ng = 0
for name, room, pads in (("立ち止まり", 0, []), ("右へ走る", 0, [("right", 1, 1)]), ("走りながら跳ぶ", 0, [("right", 1, 1), ("a", 40, 14)]), ("走りながら跳ぶ（2-2B）", 6, [("right", 1, 1), ("a", 34, 12)]), ("左右に動きながら跳ぶ（4-2A）", 17, [("right", 60, 30), ("left", 60, 0), ("a", 28, 10)])):
    ok, no, bad, waits = 0, 0, [], []
    for t in range(3, 43, 4):
        r.load("rm%02d" % room); target = 1 + t // 4 % 4; lives = m(0xC4); r.log.clear(); f = 0; done = None
        while f < t * 6 + 240:
            r.hold(*[p for p, per, w in pads if f % per < w]); r.run(6, each=lambda _: n.poke(0xA7, 16)); f += 6
            if f == t * 6: r.tap_id("a:%d" % target); f0 = f
            if f > t * 6 and done is None and m(0x9F) == target: done = f - f0
        used = {a - 0x4EA for _, a, v in r.log if v == 0x81}; left = [i for i in used if m(0x4EA + i) & 0x83 == 0x81 and m(0x3E2 + i) == target]; n.pad = 0
        if not r.log: no += 1
        elif done is None or left or m(0xC4) != lives: bad.append((t, done, left, lives, m(0xC4)))
        else: ok += 1; waits.append(done)
    ng += len(bad); print(name, "替わった", ok, "断った", no, "うまくいかない", bad, "替わるまでのコマ", sorted(set(waits)))
print("すべて想定どおり" if not ng else "うまくいかない所がある"); r.close()
