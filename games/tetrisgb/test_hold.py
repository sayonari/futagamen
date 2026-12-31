"""ホールドと「さきよみ」の通し試験：本物のゲームと，本物の下画面プログラム（node）をつないで自動で遊ばせる．
  python3 games/tetrisgb/test_hold.py [ブロック数=150] [乱数の種=1] [ホールドの確率=0.5] [--late] [--look] [--level 0〜9] [--noguard]
・6 コマごとに値を渡し，書き込みは 0〜4 コマ遅らせて，まとめて同じコマに入れる（アプリと同じ）
・検算：置くたびに，盤面のマス数＝4×置いた数−10×消した列．次に出たブロック＝前に「つぎ」と見せた物．--look では 6 つ先までの並びが1つずつずれること
--late：下を押して落としている最中，着地の 0〜12 段手前でタッチする"""
import json, os, random, re, subprocess, sys
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."); sys.path.insert(0, os.path.join(R, "tools"))
import numpy as np, gamelib
from nesrun import Nes
flags = [a for a in sys.argv[1:] if a.startswith("--")]; a = [x for x in sys.argv[1:] if not x.startswith("--")]; LV = 0
if "--level" in flags: i = sys.argv.index("--level"); LV = int(sys.argv[i + 1]); a.remove(sys.argv[i + 1])
N = int(a[0]) if a else 150; SEED = int(a[1]) if len(a) > 1 else 1; PH = float(a[2]) if len(a) > 2 else 0.5; LATE = "--late" in flags; LOOK = "--look" in flags; rnd = random.Random(SEED)
g = gamelib.game("tetrisgb"); pts = gamelib.points(g); SHAPE = json.loads(re.search(r"var SHAPE = (\[\[.*?\]\]\]);", open(os.path.join(g["dir"], "theme", "app.js"), encoding="utf-8").read(), re.S)[1])
node = subprocess.Popen(["node", os.path.join(R, "tools", "harness.js"), g["theme_dist"], "?noguard=1" if "--noguard" in flags else "", str(SEED)], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True); assert node.stdout.readline().strip() == "ready"
def ask(m):
    node.stdin.write(json.dumps(m) + "\n"); node.stdin.flush(); r = json.loads(node.stdout.readline()); assert not r["err"], r["err"]; return r
n = Nes(game="tetrisgb"); b = lambda x: int(n.peek(x)[0]); n.run(1000 + SEED * 7)
for _ in range(2): n.press("start", 5, 60)
for _ in range(LV % 5): n.press("right", 4, 10)
if LV > 4: n.press("down", 4, 10)
n.press("start", 5, 60); assert b(0xFFE1) == 0 and b(0xFFA9) == LV
q = []; dbg = None; placed = 0; bad = 0; seqbad = 0; holds = taps = 0; prevlock = 0; shown = None; late = 0
bcd = lambda v: (v >> 4) * 10 + (v & 15); lines = lambda: bcd(b(0xFF9F)) * 100 + bcd(b(0xFF9E)); field = lambda: n.peek(0xC800, 0x240).reshape(18, 32)[:, 2:12]
def push(w):
    if w: q.append((n.frames + rnd.randint(0, 4), w))
def step(*pad):
    global dbg, placed, prevlock, late
    for t in [t for t in q if t[0] <= n.frames]:
        if b(0xFF98) and any(x == 0xC203 for x, _ in t[1]): late += 1
        for x, v in t[1]: n.poke(x, v)
        q.remove(t)
    n.hold(*pad); n.run(1); l = b(0xFF98)
    if l == 2 and prevlock != 2: placed += 1
    prevlock = l
    if n.frames % 6 == 0: v = gamelib.read_all(n, pts); r = ask({"v": v}); dbg = r["dbg"]; push(r["w"])
def ok(f, i, r, c): return all(0 <= c + s[1] < 10 and r + s[0] < 18 and (r + s[0] < 0 or f[r + s[0], c + s[1]] == 0x2F) for s in SHAPE[i])
def plan():
    f = field(); t = b(0xC203) >> 2; best = None
    for k in range(4):
        for c in range(10):
            i = t * 4 + k
            if not ok(f, i, 1, c): continue
            r = 1
            while ok(f, i, r + 1, c): r += 1
            z = f.copy()
            for s in SHAPE[i]:
                if r + s[0] >= 0: z[r + s[0], c + s[1]] = 1
            m = z != 0x2F; full = m.all(1); m = np.vstack([np.zeros((full.sum(), 10), bool), m[~full]]); h = [18 - int(np.argmax(m[:, x])) if m[:, x].any() else 0 for x in range(10)]; holes = sum(int((~m[18 - h[x]:, x]).sum()) for x in range(10)); s = -0.5 * sum(h) - 7 * holes - 1.8 * sum(abs(h[x] - h[x + 1]) for x in range(9)) + 8 * full.sum() - 3 * max(h) + rnd.random()
            if best is None or s > best[0]: best = (s, i, c)
    return best
for _ in range(20): step()
if LOOK: push(ask({"tap": [250, 190]})["w"]); 
over = False; msgs = {}
while placed < N and not over:
    for _ in range(20): step()
    cells = int((field() != 0x2F).sum()); exp = 4 * placed - 10 * lines()
    if cells != exp and int((field()[:2] != 0x2F).sum()) == 0: bad += 1; print("NG マス", cells, "期待", exp, "置いた", placed)
    now = [b(0xC203) >> 2, b(0xC213) >> 2, b(0xFFAE) >> 2] + (dbg["queue"][:4] if LOOK else [])
    if shown and not q and now[:len(shown) - 1] != shown[1:]: seqbad += 1; print("NG 並び", shown, "→", now)
    want = rnd.random() < PH; at = rnd.randint(2, 20); p0 = placed; t0 = n.frames; target = None; tapped = False; last = None
    for _ in range(4000):
        if b(0xFFE1) != 0: over = True; break
        if placed != p0:
            if b(0xFF98) == 0 and b(0xC201) <= 40: break
            step(); continue
        f = field(); y, x, i = (b(0xC201) - 24) // 8, (b(0xC202) - 63) // 8 + 4, b(0xC203); d = 0
        while ok(f, i, y + d + 1, x) and d < 20: d += 1
        if want and not tapped and (d <= at - 6 if LATE else n.frames - t0 >= at):
            tapped = True; taps += 1; r = ask({"tap": [40, 50]}); push(r["w"]); holds += bool(r["w"]); target = None
        if q or dbg and dbg["pend"]: step(*(("down",) if LATE else ())); target = None; continue
        if want and not tapped and not LATE: step(); continue
        if target is None or target[1] >> 2 != i >> 2: target = plan()
        if target is None: step("down"); continue
        if i != target[1]: step("a"); step(); step(); continue
        if x != target[2]: step("left" if x > target[2] else "right"); step(); step(); continue
        step("down")
    if over: break
    shown = None if want else now      # ホールドを使うと並びが動くので，その回は比べない
print("置いた", placed, "列", lines(), "得点 %02X%02X%02X" % tuple(n.peek(0xC0A0, 3)[::-1]), "レベル", b(0xFFA9), "ゲームオーバー" if over else ""); print("タッチ", taps, "ホールド", holds, "マスの失敗", bad, "並びの失敗", seqbad, "置く途中に入った書き込み", late); print(json.dumps(dbg["sess"])); node.kill(); sys.exit(bool(bad or seqbad))
