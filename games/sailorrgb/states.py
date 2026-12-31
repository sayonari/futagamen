"""確認用の途中保存を .cache/sailorrgb/ に作る： python3 games/sailorrgb/states.py [walk] [act] [game]
  t0（題名） w0（はじまり） w1（路地の前） c1〜c5（各章の始まり．書きかえて飛ぶ） e1〜e5（下画面と同じ道案内で，たたかいの前まで歩いた後） act0〜14（たたかい） mg0〜5（ミニゲーム） pw1〜5（パスワード）"""
import os, sys; R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path[:0] = [os.path.join(R, "games", "dq12gb", "dev"), os.path.dirname(os.path.abspath(__file__))]
from k import N
import gamelib, sailorr
R_ = sailorr.Rom(gamelib.rom_bytes(gamelib.game("sailorrgb"))); n = N("sailorrgb"); b = lambda a: int(n.n.peek(a)[0]); w = lambda a: b(a) | b(a + 1) << 8


def talk():
    for _ in range(1500):
        if b(0xFF92) in (3, 4) and b(0xFF95) == 4: n.n.run(20); return
        n.n.press("a", 3, 5)
def begin():
    n.go("w:600", False); n.save("t0"); n.go("start:5:200 a:5:120 w:100 a:5:120 a:5:120", False); talk(); n.n.run(60); n.save("w0")
    while w(0xC021) < 2424: n.n.hold("right"); n.n.run(1)
    n.n.pad = 0; n.n.run(20); n.save("w1")
def door(lv, pos, before=(), hold=()):
    """路地の前（w1）で，行き先を書きかえた出入口に入る"""
    n.load("w1"); x = w(0xC021) - 8; n.wr(*before, *[(0xDE48 + i, v) for i, v in enumerate((0x40, x & 255, x >> 8, 255, lv, pos, 0, 0))], (0xD1B4, 0x48), (0xD1B5, 0xDE)); n.n.press("up", 6, 2)
    for _ in range(30): n.wr(*hold); n.n.run(1)
    n.n.run(220)
def walk(x):
    for _ in range(3000):
        d = x - w(0xC021)
        if abs(d) < 3 or b(0xFF92) != 3: break
        n.n.hold("right" if d > 0 else "left"); n.n.run(1)
    n.n.pad = 0; n.n.run(12)
def goal(ch, pr):
    """app.js の goal() と同じ"""
    S = [R_.start(ch)[2]]; best = None
    for l in S: S += [d[3] for d in R_.doors(l) if d[3] not in S and not S.append(d[3])] and []
    for l in S:
        C = [(d[5], d[1] + d[2] // 2, "auto" if d[0] < 64 else "door", d) for d in R_.doors(l) if d[5] and (d[0] >= 64 or d[0] == pr)] + [(m[4], m[5], "man", m) for m in R_.men(l) if sailorr.shown(m, pr)]
        for t, x, kind, q in C:
            r = R_.talk(t, ch, pr); v = 0 if not r else 2 if r[1] == pr + 1 else 1 if r[2] >= 0 else 0
            if v and (not best or v > best[0]): best = (v, l, x, kind, q)
    return best
def route(lv, to, pr):
    q = [(lv, None)]; seen = {lv}
    while q:
        l, f = q.pop(0)
        if l == to: return f
        for d in R_.doors(l):
            if (d[0] >= 64 or d[0] == pr) and d[3] not in seen: seen.add(d[3]); q.append((d[3], f or d))
def enter(d): walk(d[1] + d[2] // 2); n.n.press("up" if d[0] == 64 else "down", 6, 10) if d[0] >= 64 else None; n.n.run(200); talk()
def story(ch):
    s = R_.start(ch); door(s[2], s[3], [(0xD400, ch), (0xD401, 1), (0xDE9C, ch - 1), (0xDE9E, s[0]), (0xDE80, s[4])]); n.save("c%d" % ch); n.snap(); log = []
    for _ in range(40):
        pr = b(0xD401); g = goal(ch, pr)
        if b(0xFF92) == 4 or not g: break
        if b(0xD19F) != g[1]: d = route(b(0xD19F), g[1], pr); enter(d) if d else None; continue
        if g[3] == "man":
            for t in range(12):
                m = next((h for h in (0xC100, 0xC200, 0xC300) if b(h) == g[4][4]), None); x = w(m + 0x21) if m else g[2]; e = (-20, 20, -10, 10)[t % 4]; walk(x + e); n.n.press("right" if e < 0 else "left", 3, 3); n.n.press("a", 5, 20)
                if b(0xFF92) != 3: talk()
                if b(0xD401) != pr or b(0xFF92) == 4: break
            talk()
        else: enter(g[4]); 
        if b(0xD401) == pr and b(0xFF92) != 4: log.append("%d で止まった（場面 %d x %d）" % (pr, b(0xD19F), w(0xC021))); break
        log.append("%d→%d" % (pr, b(0xD401)))
    print("章", ch, log, "いま", b(0xFF92), "たたかい", b(0xDE9D)); n.save("e%d" % ch); n.snap()


if __name__ == "__main__":
    a = sys.argv[1:] or ["walk", "act", "game"]; begin()
    if "walk" in a: [story(c) for c in (map(int, a[1:]) if a[0] == "walk" and a[1:] else range(1, 6))]; n.sheet("z", 5)
    if "act" in a:
        for k in range(15): door(0, 1, [(0xDE80, [1, 1, 1, 3, 3, 3, 4, 4, 4, 2, 2, 5, 5, 5, 1][k])], [(0xFF92, 4), (0xDE9D, k), (0xDE96, 0)]); n.save("act%d" % k)
    if "game" in a:
        for c in range(1, 6): door(0, 1, (), [(0xFF92, 21), (0xDE9C, c)]); n.save("pw%d" % c)
        for g in range(6):
            door(0, 1, (), [(0xFF92, 13), (0xDEA1, g), (0xDEA2, 0), (0xDE9F, 3)])
            for _ in range(60):
                if b(0xFF92) != 13: break
                n.n.press("a", 5, 40)
            n.n.run(200); n.save("mg%d" % g)
