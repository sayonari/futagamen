"""戦いの見込みを，実際の戦いと比べる（先に play の記録が要る）．  python3 games/sweethome/verify_fight.py [回数]
いろいろなレベル・武器・敵で，何十回も戦わせて，出た傷が下画面の計算の範囲に入るか，平均が合うかを数える"""
import collections, sys
from play import *
import random
N = int(sys.argv[1]) if len(sys.argv) > 1 else 24; r = R2("sweethome", "lang=ja"); n = r.n; random.seed(5)
CASE = [("p1", 1, [0, 0, 0], 3), ("p1", 2, [0x34, 0x44, 0], 1), ("p1", 4, [0x40, 0x38, 0x34], 4), ("p1", 7, [0x40, 0x41, 0x3B], 11), ("p1", 9, [0x42, 0x3C, 0x36], 13), ("p1", 12, [0x42, 0x37, 0x3E], 14), ("p1", 15, [0x43, 0x46, 0x3F], 19), ("p1", 20, [0x46, 0x43, 0x3A], 22)]
def w(a): return r.m(a) | r.m(a + 5) << 8
def one(seed, plan):
    """1回の番：3人が plan（0 たたかう 1 いのる）．変わった体力を返す"""
    for _ in range(seed): n.run(1)
    L = {"敵": [], "祈": [], "味": []}; eh = r.m(0x6250) << 8 | r.m(0x6252); hp = {i: w(0x6194 + i) for i in range(5)}; idle = 0
    for k in range(900):
        if r.m(0x51) != 0x0A or r.m(0x52) not in (3,): break
        if r.m(0x6E8) <= 1:                       # 命令を選ぶ：いのる は右へ1つ
            if r.m(0x6E8) == 1 and r.m(0x88) and not r.m(0x8A) is None:
                pass
        n.pad = 1 << 8 if k % 12 < 4 else 0; n.run(1); e2 = r.m(0x6250) << 8 | r.m(0x6252)
        if e2 != eh: L["敵"].append(((eh - e2) & 0xFFFF, r.m(0x6179))); eh = e2
        for i in hp:
            v = w(0x6194 + i)
            if v != hp[i]: L["味"].append(((hp[i] - v) & 0xFFFF, i)); hp[i] = v
        if r.m(0x6E8) == 3 and r.m(0x6E9) >= 3: idle += 1
        if L["味"] and idle > 30 or r.m(0x6E8) == 1 and k > 300: break
    n.pad = 0; return L
tot = bad = 0
for st, lv, wp, e in (CASE if N else []):
    r.load(st); r.run(20); r.boost(lv)
    for i, v in zip((0, 3, 4), wp): r.n.wpoke(0x6264 + i, v)
    r.run(20); r.encounter(e)
    for _ in range(60):
        if r.m(0x6E8) == 1 and r.m(0x6EA) == 1: break
        r.press("a", 3, 3)
    s0 = n.save_state(); P = {i: r.js("CO.hit(CO.who(%d),%d)" % (i, e)) for i in (0, 3, 4)}; Q = {i: r.js("CO.take(CO.who(%d),%d)" % (i, e)) for i in (0, 3, 4)}; A = collections.defaultdict(list); B = collections.defaultdict(list)
    for k in range(N):
        n.load_state(s0); L = one(k * 7 + 3, 0); [A[i].append(d) for d, i in L["敵"]]; [B[i].append(d) for d, i in L["味"]]
    for i in (0, 3, 4):
        x, p = A[i], P[i]; ng = [d for d in x if not p["lo"] <= d <= p["hi"]]; tot += len(x); bad += len(ng); y, q = B[i], Q[i]; nh = [d for d in y if not q["lo"] <= d <= q["hi"]]; tot += len(y); bad += len(nh)
        print("レベル%2d 武器%02X → %s　与える：見込み %d〜%d 平均%.1f／実際 %d回 平均%.1f 外れ%s　受ける：見込み %d〜%d 平均%.1f／実際 %d回 平均%.1f 外れ%s" % (lv, r.m(0x6264 + i), r.js("SH.foe[%d][0]" % e), p["lo"], p["hi"], p["av"], len(x), sum(x) / max(1, len(x)), ng[:5], q["lo"], q["hi"], q["av"], len(y), sum(y) / max(1, len(y)), nh[:5]), flush=True)
# いのり・道具：命令の窓で選び，使った量と傷を1回ずつ照らす
def pick(k):
    for _ in range(200):
        if r.m(0x6EA) == 3 and r.m(0x88): break
        r.run(2)
    for j in range(40):      # 0 たたかう 1 どうぐ 2 よぶ 3 いのる 4 にげる
        if r.m(0x89) == k: r.run(8)
        if r.m(0x89) == k: return True
        r.press(({3: ("up", "right"), 1: ("up", "up", "down")}[k])[j % (2 if k == 3 else 3)], 3, 9)
    return False
def ready(st, lv, e, item=0, wp=0):
    r.load(st); r.run(20); r.boost(lv); r.n.wpoke(0x6264, wp); item and r.n.wpoke(0x625A, item); r.run(20); r.encounter(e)
    for _ in range(60):
        if r.m(0x6E8) == 1 and r.m(0x6EA) == 1: break
        r.press("a", 3, 3)
def hurt(lim=500):
    eh = r.m(0x6250) << 8 | r.m(0x6252)
    for k in range(lim):
        n.pad = 1 << 8 if k % 12 < 4 and r.m(0x6E8) >= 2 or (r.m(0x6E8) == 1 and r.m(0x622B) > 0 and k % 12 < 4) else 0; n.run(1); e2 = r.m(0x6250) << 8 | r.m(0x6252)
        if e2 != eh: n.pad = 0; return (eh - e2) & 0xFFFF
    return None
ok = ng = 0
for lv, e, wp in ((3, 4, 0), (6, 6, 0x34), (9, 12, 0x40), (13, 14, 0x3A), (18, 21, 0x46)):
    for t in (20, 60, 100, 120):
        ready("p1", lv, e, 0, wp); m0 = w(0x61C6); q = pick(3); r.press("a", 3, 4)
        for _ in range(600):
            r.n.run(1)
            if r.m(0x55) == 2 and t <= r.m(0x6D8) < t + 12: break
        r.hold("a"); r.n.run(3); r.n.pad = 0; r.n.run(6); sv = r.m(0x6DA); x = r.js("(()=>{let a=CO.who(0);a.mp=9999;return CO.pray(a,%d,%d)})()" % (sv, e)); d = hurt(); used = (m0 - w(0x61C6)) & 0xFFFF; good = d == x["d"] and used == x["use"]; ok += good; ng += not good
        print("いのり レベル%d 強さ%d → 傷 %s（見込み %d） 使った量 %d（見込み %d） %s" % (lv, sv, d, x["d"], used, x["use"], "○" if good else "×"), flush=True)
for item, e in ((5, 3), (5, 4), (10, 3), (1, 2), (6, 14), (22, 5), (24, 9), (47, 13), (16, 15), (18, 12), (21, 20), (42, 11)):
    innate = item in (1, 5); ready("p1", 8, e, 0 if innate else item, 0x40)
    if innate: r.n.wpoke(0x6255, item)
    r.run(6); x = r.js("CO.toolHit(CO.who(0),%d,%d)" % (item, e)); q = pick(1); r.press("a", 3, 30)
    for _ in range(12):
        c = r.m(0x89); g = 0 if innate else 1
        if c == g: break
        r.press("down" if c < g else "up", 3, 9)
    r.press("a", 3, 12); d = hurt(); good = d == x; ok += good; ng += not good; print("道具 %s → %s　傷 %s（見込み %s） %s" % (r.js("SH.item[%d]" % item), r.js("SH.foe[%d][0]" % e), d, x, "○" if good else "×"), flush=True)
print("いのりと道具：一致 %d，ちがい %d" % (ok, ng))
print("合計 %d 回のうち，範囲の外 %d 回" % (tot, bad)); r.close()
