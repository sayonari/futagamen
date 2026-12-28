"""人なみの自動操作：相手や飛び物は 0.25〜0.4 秒前の姿しか見えず，太刀・跳ぶ・見得・裏方の仕事の 2 割をまちがえる．
演目ごとに倒れた回数を測る：python3 test/human.py 演目(0-5) 難しさ(0 ふつう 1 やさしい) 下画面(1/0) 種"""
from duo import *
import collections, acts as _AT
LATE = [(k, c) for k, c in [("e_t", 6), ("e_x", 6), ("e_y", 6), ("e_st", 6), ("s_x", 8), ("s_y", 8), ("s_t", 8), ("bs_x", 1), ("bs_y", 1), ("bs_open", 1), ("bs_on", 1), ("bs_die", 1)]]


class Eye:
    """役者から見える世界：自分のことは今，相手のことは少し前"""
    def __init__(s, n, r): s.n = n; s.r = r; s.past = collections.deque(maxlen=9); s.d = 6; s.t = 0; s.keys = (); s.bad = 0; s.ram = None
    def look(s):
        r = np.array(s.n.ram); s.past.append(r); s.t += 1
        if s.t % 20 == 0: s.d = s.r.randint(5, 8)      # 3 コマごと：15〜24 コマ
        o = s.past[max(0, len(s.past) - 1 - s.d)]; v = r.copy()
        for k, c in LATE: v[SYM[k]:SYM[k] + c] = o[SYM[k]:SYM[k] + c]
        s.ram = v
    def hold(s, *k):
        if s.bad: s.bad -= 1; return
        if "a" in k and "a" in s.keys and rd(s.n, "hgnd"): k = tuple(q for q in k if q != "a")      # 着地したら一度はなす（押しっぱなしでは跳べない）
        new = [q for q in k if q in ("a", "b") and q not in s.keys]; s.keys = k
        if new and s.r.random() < .2: s.bad = s.r.randint(3, 6); k = s.r.choice([(), ("a",), ("b",), ("left",), ("right",), ("down",)])      # まちがい：しばらく別のことをしてしまう
        s.n.hold(*k)


class Human(Actor):
    def __init__(s, n, seed): s.eye = Eye(n, random.Random(seed * 7 + 1)); Actor.__init__(s, s.eye, seed)
    def step(s): s.eye.look(); Actor.step(s)


class HCrew(Crew):
    def __init__(s, n, seed): Crew.__init__(s, n, seed); s.hr = random.Random(seed * 13 + 5); s.wrong = 0; s.mt = -1
    def tap(s, x, y):
        if s.wrong: s.wrong = 0; x, y = s.hr.choice([(70, 100), (160, 100), (250, 100), (40, 200), (280, 200)]); s.wait = s.hr.randint(8, 12); Crew.tap(s, x, y); s.hold = s.wait; return
        Crew.tap(s, x, y)
    def step(s):
        st = rd(s.n, "io_hst")
        if st == 3 and s.mt < 0: s.mt = s.hr.randint(5, 8) if s.hr.random() >= .2 else 99
        if st != 3: s.mt = -1
        if s.mt > 0: s.mt -= 1; s.mie = 1
        elif s.mt == 0: s.mie = 0; s.mt = 98
        new = rd(s.n, "io_cs") != s.cs and rd(s.n, "io_cq")
        if new: s.delay = s.hr.randint(5, 8); s.wrong = s.hr.random() < .2
        s.hold = 0; v = Crew.step(s)
        if s.hold: s.wait = s.hold
        return v


def why(n):
    """当たった訳：海に落ちた，飛び物，共演者"""
    hx, hy = rd(n, "hx"), rd(n, "hy") - 16
    if rd(n, "sea") and rd(n, "hpop"): return "・海"
    c = [(abs(rd(n, "e_x", i) - hx) + abs(rd(n, "e_y", i) - 13 - hy), list(_AT.FOES)[rd(n, "e_t", i) - 1]) for i in range(6) if rd(n, "e_t", i) and rd(n, "e_st", i) < 4] + [(abs(rd(n, "s_x", i) - hx) + abs(rd(n, "s_y", i) - hy), "飛び物") for i in range(8) if rd(n, "s_t", i)]
    return "・" + (min(c)[1] if c else "?")


def measure(act, diff, use, seed, mx=45000, cap=8):
    n = boot(); c = HCrew(n, seed) if use else None
    while rd(n, "io_mode") != 0 or rd(n, "curt") or not rd(n, "io_cap"): n.run(1)
    if diff: n.press("up", 4, 10)
    assert rd(n, "io_diff") == diff
    to_act(n, act); n.run(seed * 5); a = Human(n, seed); f = 0; last = 2; D = []; hits = 0; hp0 = 0; cost = collections.Counter()
    while f < mx and len(D) < cap:
        m = rd(n, "io_mode")
        if m == 2 and not rd(n, "trans"): a.step()
        else: n.pad = 0; (f // 3) % 40 == 0 and m == 4 and n.hold("a")
        n.run(3); f += 3; c and c.step(); h = rd(n, "hp")
        if m == 2 and h < hp0: hits += 1; cost[("大一番" if rd(n, "bs_on") else "%d場" % (rd(n, "side") + 1)) + why(n)] += 1
        hp0 = h
        if m == 4 and last != 4: D.append(rd(n, "io_bhp") if rd(n, "bs_on") else "道中")
        if m == 3: break
        last = m
    return dict(幕=act + 1, 難しさ=("ふつう", "やさしい")[diff], 下画面=use, 種=seed, 済んだ=m == 3, 秒=f // 60, 倒れた=len(D), 所=D, 当たった=hits, 場所=dict(cost), 処理落ち=rd(n, "io_lag"))
if __name__ == "__main__": print(json.dumps(measure(*map(int, sys.argv[1:5])), ensure_ascii=False), flush=True)
