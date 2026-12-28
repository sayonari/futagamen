"""自動で遊ぶ役者（見えている物だけで動く）と，裏方（下画面の代わりに注文箱へ書く／本物の下画面とつなぐ）"""
import random, subprocess
from nk import *
E_T = ["e_t", "e_x", "e_y", "e_st", "e_p"]


class Actor:
    def __init__(s, n, seed=1, skill=1.): s.n = n; s.r = random.Random(seed); s.t = 0; s.skill = skill; s.b = 0; s.j = 0; s.act = 0; s.goal = None
    def step(s):
        n = s.n; r = n.ram; A = SYM; hx, hy, st = int(r[A["hx"]]), int(r[A["hy"]]), int(r[A["hst"]]); k = []; s.t += 1
        s.b = max(0, s.b - 1); s.j = max(0, s.j - 1)
        en = [(int(r[A["e_x"] + i]), int(r[A["e_y"] + i]), int(r[A["e_st"] + i]), int(r[A["e_t"] + i])) for i in range(6) if r[A["e_t"] + i] and r[A["e_st"] + i] < 4]
        bad = [(int(r[A["s_x"] + i]), int(r[A["s_y"] + i])) for i in range(8) if r[A["s_t"] + i] in s.badset]
        fly = r[A["hfly"]]; ready = r[A["ki"]] >= r[A["kimax"]] > 0; boss = r[A["bs_on"]] and not r[A["bs_die"]]; ga = int(r[A["hgnd"]])
        tgt = None
        if en and st == 0 and (ga or fly):       # 早替わり：近い敵の火の色に合わせる
            e = min(en, key=lambda e: abs(e[0] - hx)); fl = s.flag[e[3] - 1]
            if fl and (fl == 2) != bool(r[A["hform"]]) and s.b == 0 and not fly: n.hold("down", "b"); s.b = 14; return
            if not fl and r[A["hform"]] and s.b == 0 and not fly: n.hold("down", "b"); s.b = 14; return
        if en: tgt = min(en, key=lambda e: abs(e[0] - hx) + abs(e[1] - hy) * .7)
        if ready and st == 0 and (len(en) >= 2 or boss) and (ga or fly): n.hold("up", "b"); return
        sea = r[A["sea"]]
        if sea and st == 0:
            L = [32, 104, 176]; me = next((i for i, x in enumerate(L) if x <= hx < x + 48), None)
            if me is None or not ga:       # 空中：いちばん近い舟の真ん中へ
                g_ = s.goal if s.goal is not None and not ga else min(range(3), key=lambda i: abs(L[i] + 24 - hx)); dx = L[g_] + 24 - hx
                if abs(dx) > 5: k.append("right" if dx > 0 else "left")
                if s.j or hy > 170: k.append("a")
                n.hold(*k); return
            s.goal = None; c = L[me] + 24; want = None
            if boss and r[A["bs_open"]]: want = 1
            elif tgt and tgt[3] != 0 and abs(tgt[0] - hx) > 40 and not (tgt[1] > 176): want = min(range(3), key=lambda i: abs(L[i] + 24 - tgt[0]))
            hot = [e for e in en if abs(e[0] - hx) < 22 and e[1] > hy + 16]       # 足の下から来る
            if hot: want = (me + 1) if me < 2 else 1
            if want is not None and want != me:
                d = 1 if want > me else -1; edge = c + d * 20
                if (hx - edge) * d >= 0: s.goal = me + d; s.j = 22; k += ["a", "right" if d > 0 else "left"]
                else: k.append("right" if d > 0 else "left")
                n.hold(*k); return
            tt = [e for e in en if abs(e[0] - hx) < 42 and abs(e[1] - hy) < 44]
            if tt or (boss and r[A["bs_open"]]):
                tx = tt[0][0] if tt else 128
                if (r[A["hdir"]] == 0) != (tx > hx) and abs(tx - hx) > 4: k.append("right" if tx > hx else "left")
                elif s.b == 0: k.append("b"); s.b = 6
                if boss and r[A["bs_open"]] and ga and hy > 150: k.append("a"); s.j = 16
            elif abs(hx - c) > 8: k.append("right" if hx < c else "left")
            n.hold(*k); return
        near = [b for b in bad if abs(b[0] - hx) < 34 and abs(b[1] - hy + 18) < 34]
        if near and st == 0:
            b = near[0]; low = b[1] > hy - 14
            if low and ga and s.r.random() < s.skill: n.hold("a"); s.j = 14; return
            if s.b == 0 and not low: s.b = 8; n.hold("b", "right" if b[0] > hx else "left"); return
        if boss and not (tgt and abs(tgt[0] - hx) < 40):
            bx = int(r[A["bs_x"]]); bx = bx - 256 if bx > 127 else bx; w = int(r[A["bs_wx"]]) + bx; wy = int(r[A["bs_wy"]]) + int(r[A["bs_y"]]); op = r[A["bs_open"]]; ww = int(r[A["bs_ww"]])
            dx = w - hx
            if op:
                if abs(dx) > ww * .5 + 12: k.append("right" if dx > 0 else "left")
                elif not fly:
                    if ga and hy - 40 > wy + int(r[A["bs_wh"]]): k.append("a"); s.j = 16
                    elif s.b == 0: k.append("b"); s.b = 5
                    k.append("right" if dx > 0 else "left") if abs(dx) > 6 else None
                    if s.j: k.append("a")
                if fly:
                    if hy - 20 > wy + 8: k.append("up")
                    if hy - 20 < wy - 8: k.append("down")
                    if s.b == 0: k.append("b"); s.b = 5
            else:
                if s.t % 90 < 45 and abs(dx) < 50: k.append("left" if hx > 128 else "right")
        elif tgt:
            dx = tgt[0] - hx; dy = hy - tgt[1]
            if abs(dx) > 24: k.append("right" if dx > 0 else "left")
            elif abs(dx) < 10 and not fly: k.append("left" if dx > 0 else "right") if s.t % 3 else None
            else: k.append("right" if dx > 0 else "left") if (r[A["hdir"]] == 0) != (dx > 0) else None
            if abs(dx) < 40 and abs(dy) < 30 and s.b == 0: k.append("b"); s.b = 5
            if fly:
                if dy > 10: k.append("up")
                if dy < -10: k.append("down")
            elif dy > 24 and ga and abs(dx) < 60: k.append("a"); s.j = 14
            elif s.j: k.append("a")
            if ga and s.t % 24 == 0 and abs(dx) > 30: k.append("a"); s.j = 10
        elif abs(hx - 128) > 40 and s.t % 40 < 20: k.append("right" if hx < 128 else "left")
        n.hold(*k)
    badset = ()


def badids(): # 当たると痛い飛び物の種
    sys.path.insert(0, R + "/tools"); import acts as AT
    return tuple(i + 1 for i, k in enumerate(AT.SHOTS) if AT.SHOTS[k][2] & 1)
Actor.badset = badids()
import acts as _AT; Actor.flag = [_AT.FOES[k][5] for k in _AT.FOES]
