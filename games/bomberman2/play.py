"""本物のゲームと下画面をつないで動かし，場面ごとの上下の写真を撮り，案内の正しさを確かめる（先に tools/build.py bomberman2）． python3 games/bomberman2/play.py [us] [en] [a b c]
 a 題名・1-1・爆弾を置いて にげる・品・やられる・ほかのタブ   b 6つのエリアの面   c 敵を全部たおして出口→次の面，おまけ券→おまけの面，にげ道の案内の確かめ（下画面の言う通りに動くと助かるか）"""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "pacman"))
from collections import deque
from rig import *
import numpy as np
US = "us" in sys.argv; Z = 0x0E if US else 0; r = Rig("bomberman2", "lang=en" if US or "en" in sys.argv else "", root=os.path.join(R, ".cache", "us", "root") if US else R); n = r.n; part = [a for a in sys.argv[1:] if a in ("a", "b", "c", "d")] or list("abcd")
def m(a): return int(n.ram[a + (Z if 0x3D <= a < 0xC0 else 0)])
def pk(a, v): n.poke(a + (Z if 0x3D <= a < 0xC0 else 0), v)
def D(): return r.dbg()
def board(): return n.peek(0x6314, 352).reshape(11, 32).astype(int)
def me(): return m(0x90) - 1, m(0x8F) - 1
def boot():
    n.lib.retro_reset(); n.run(200); K = []
    while n.ram[0x31] != 1:
        n.hold("start"); n.run(5); n.pad = 0
        for _ in range(12): n.run(10); K.append(n.save_state())
    for st in K[::-1]:          # 面の番号を書いて，好きな面を（絵も読み込み直して）始められる状態を探す
        C = []
        for a in (0, 2):
            n.load_state(st); pk(0x3D, a); pk(0x3E, 0)
            for _ in range(90):
                n.run(10)
                if m(0x31) == 1 and m(0x8E) == 1: break
            C.append(bytes(n.vpeek(0, 0x1000)))
        if m(0x31) == 1 and m(0x3D) == 2 and n.peek(0x625A, 10).max() == 11 and C[0] != C[1]: return st
    raise AssertionError("状態が見つかりません")
def enter(a, s):
    n.load_state(ST); pk(0x3D, a); pk(0x3E, s)
    for _ in range(300):
        n.run(10)
        if m(0x31) == 1 and m(0x8E) == 1: break
    n.run(20); r.again = True; r.run(12); assert (m(0x3D), m(0x3E)) == (a, s)
def path(goal):
    b = board(); W = 29 if n.ram[0x4E1] else 13; st = me(); q = deque([st]); pv = {st: None}
    while q:
        c = q.popleft()
        if c == goal: break
        for d in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            e = (c[0] + d[0], c[1] + d[1])
            if 0 <= e[0] < 11 and 0 <= e[1] < W and e not in pv and b[e] & 0xF0 == 0: pv[e] = c; q.append(e)
    if goal not in pv: return None
    P = []; c = goal
    while c != st: P.append(c); c = pv[c]
    return P[::-1]
DIR = {(0, 1): "right", (0, -1): "left", (1, 0): "down", (-1, 0): "up"}
def go(goal, lim=1500):
    for _ in range(lim):
        if me() == goal: break
        p = path(goal)
        if p is None: n.pad = 0; return False
        n.hold(DIR[(p[0][0] - me()[0], p[0][1] - me()[1])]); r.run(1)
    for _ in range(24):
        dx, dy = 24 + 16 * goal[1] - m(0x91) - 256 * m(0x92), 24 + 16 * goal[0] - m(0x93)
        if not dx and not dy: break
        n.hold("left" if dx < 0 else "right" if dx > 0 else "up" if dy < 0 else "down"); r.run(1)
    n.pad = 0; return me() == goal
def clear(keep=()):
    b = board()
    for y in range(11):
        for x in range(29):
            if b[y, x] & 0xF0 == 0x20 and (y, x) not in keep: n.wpoke(0x6314 + y * 32 + x, 0)
def cell(v): return [tuple(map(int, q)) for q in np.argwhere((board() & 15 == v) & (board() & 0xF0 == 0x20))][0]
def nofoe():
    for i in range(10): n.wpoke(0x6250 + i, 0)
def blow(t):
    W = 29 if n.ram[0x4E1] else 13; N = [(t[0] + d[0], t[1] + d[1]) for d in ((0, -1), (-1, 0), (0, 1), (1, 0))]; N = [e for e in N if 0 <= e[0] < 11 and 0 <= e[1] < W and not (e[0] & 1 and e[1] & 1) and (e == me() or path(e))]; N.sort(key=lambda e: len(path(e) or [])); go(N[0]); r.run(6); d = D(); r.press("a", 3, 3)
    far = [c for c in ((0, 0), (0, 6), (6, 0), (6, 6), (10, 0), (2, 2), (2, 8)) if c[0] != N[0][0] and c[1] != N[0][1]][0]; go(far); r.run(240); return d
def killall():
    for _ in range(12):
        I = [i for i in range(10) if n.peek(0x6250 + i)[0] == 1]
        if not I: return
        go((0, 6)); r.press("a", 3, 3); go((2, 4))
        for _ in range(230):
            for i in I:
                if n.peek(0x6250 + i)[0] == 1: n.wpoke(0x6264 + i, 24 + 96); n.wpoke(0x626E + i, 0); n.wpoke(0x6278 + i, 24)
            r.run(1)


if __name__ == "__main__":
    ST = boot()
    if "a" in part:
        n.lib.retro_reset(); r.run(200); r.shot("01_title"); enter(0, 0); r.shot("02_start"); nofoe(); it = cell(1); clear([it, cell(2)] + [q for q in map(tuple, np.argwhere(board() & 0xF0 == 0x20)) if q[0] > 5]); go((0, 2)); r.press("a", 3, 9); r.shot("04_flee"); go((1, 0)); r.run(40); r.shot("05_bomb"); r.run(170); clear([it, cell(2)]); N = blow(it); r.shot("06_item"); print("品の種類", m(0x4E3), "置く前の案内", N["blast"]["hit"], it); go(it); r.run(12); r.shot("07_got"); print("取ったあと 火", m(0x85), "爆弾", m(0x82), D()["is"]); enter(0, 0); r.press("a", 3, 3); r.run(170); r.shot("08_dead"); enter(0, 0)
        for t in (1, 2, 3, 4): r.tap_id("tab:%d" % t); r.run(6); r.shot("1%d_tab" % t)
        r.tap_id("tab:0"); r.tap_id("hide"); r.run(6); r.shot("15_hide"); r.tap_id("reveal"); r.run(6); r.shot("16_reveal"); r.tap_id("hide"); print(r.sheet("sheet_a", cols=5, scale=.55))
    if "b" in part:
        for a, s in ((0, 4), (1, 1), (1, 2), (2, 2), (2, 4), (3, 1), (3, 7), (4, 1), (4, 6), (5, 1), (5, 7)): enter(a, s); pk(0x85, 2); r.run(60); r.shot("2%d_%d" % (a, s)); print(a + 1, s + 1, "品", m(0x4E3), "敵", [f["t"] for f in D()["foes"]])
        print(r.sheet("sheet_b", cols=6, scale=.45))
    if "c" in part:
        enter(0, 5); ex = cell(2); clear([ex]); killall(); r.run(6); r.shot("30_nofoe"); blow(ex); r.shot("31_exit"); pk(0xA6, 1); go(ex); L = []; k = 0
        for _ in range(600):
            r.run(6); c = (m(0x3D), m(0x3E), m(0x31), D()["bonus"])
            if not L or c != L[-1]:
                L.append(c); r.run(30)
                if c[2]: r.shot("32_%d" % k); k += 1
            if c[1] == 6 and c[2]: break
        print("出口から", L, "記録", {k: v["clear"] for k, v in D()["save"]["rec"].items()})
        # にげ道：いろいろなマスに置いて，下画面の矢印の通りに動く
        KEY = {"→": "right", "←": "left", "↓": "down", "↑": "up"}; ok = ng = no = 0; rng = np.random.RandomState(1)
        for a, s in ((0, 0), (2, 0), (3, 1), (4, 3)):
            for fire in (0, 1, 2, 4):
                for _ in range(3):
                    enter(a, s); nofoe(); pk(0x85, fire); b = board(); F = [(y, x) for y in range(11) for x in range(13) if b[y, x] == 0 and (y, x) != me() and path((y, x))]
                    if F: go(F[rng.randint(len(F))])
                    r.run(6); e = D()["escHere"]
                    if not e["ok"]: no += 1; continue
                    r.press("a", 3, 0); t = 0
                    while t < 190 and m(0x8E) & 1:
                        d = D()["esc"]; n.hold(*([KEY[d["first"]]] if d["in"] and d.get("first") else [])); r.run(3); t += 3
                    n.pad = 0; alive = m(0x8E) & 1; ok += alive; ng += not alive
        print("言う通りに にげた：助かった", ok, "やられた", ng, "（にげられないと出た所", no, "）"); print(r.sheet("sheet_c", cols=5, scale=.5))
    if "d" in part:             # 対戦（VS・バトル）とゲームオーバー
        for k, nm in ((1, "vs"), (2, "battle")):
            n.lib.retro_reset(); r.run(200); r.press("start", 5, 120); r.press("start", 5, 120)
            for _ in range(3):
                if n.ram[0x31] != 0x80: break
                r.press("start", 5, 120)
            for _ in range(k): r.press("down", 5, 20)
            r.shot("4%d_%s_menu" % (k, nm))
            for _ in range(6): r.press("start", 5, 100)
            r.run(400); r.shot("4%d_%s" % (k, nm)); print(nm, "$31", m(0x31), "面", m(0x3D), m(0x3E), "記録", D()["save"]["rec"])
        enter(0, 0); n.poke(0x4E5, 0); r.press("a", 3, 3); r.run(600); r.shot("43_over"); r.tap_id("tab:4"); r.run(6); r.shot("44_pass"); r.tap_id("tab:0"); print(r.sheet("sheet_d", cols=6, scale=.5))
    print("訳し漏れ", r.missing()); r.close()
