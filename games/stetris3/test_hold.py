"""ホールドと「さきよみ」の通し試験：本物のゲームと，本物の下画面プログラム（node）をつないで自動で遊ばせる．
  python3 games/stetris3/test_hold.py [状態=Mte] [ブロック数=100] [乱数の種=1] [ホールドの確率=0.5] [--late] [--look]
・6 コマごとに値を渡し，書き込みは 0〜4 コマ遅らせて，まとめて同じコマに入れる（アプリと同じ）
・検算：置くたびに，次に出たブロックが，前に「つぎ」と見せた物か（色と爆弾の値も）．テトリスでは，盤面のマス数＝4×置いた数−10×消した列
--late：着地の 0〜12 段手前でタッチする"""
import json, os, pickle, random, re, subprocess, sys
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."); sys.path.insert(0, os.path.join(R, "tools"))
import numpy as np, gamelib
from nesrun import Nes
flags = [a for a in sys.argv[1:] if a.startswith("--")]; a = [x for x in sys.argv[1:] if not x.startswith("--")]
ST = a[0] if a else "Mte"; N = int(a[1]) if len(a) > 1 else 100; SEED = int(a[2]) if len(a) > 2 else 1; PH = float(a[3]) if len(a) > 3 else 0.5; LATE = "--late" in flags; LOOK = "--look" in flags; rnd = random.Random(SEED)
g = gamelib.game("stetris3"); pts = gamelib.points(g); SHAPE = json.loads(re.search(r"var SHAPE = (\[\[.*?\]\]\]\]);", open(os.path.join(g["dir"], "theme", "app.js"), encoding="utf-8").read(), re.S)[1])
node = subprocess.Popen(["node", os.path.join(R, "tools", "harness.js"), g["theme_dist"], "", str(SEED)], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True); assert node.stdout.readline().strip() == "ready"
def ask(m):
    node.stdin.write(json.dumps(m) + "\n"); node.stdin.flush(); r = json.loads(node.stdout.readline()); assert not r["err"], r["err"]; return r
n = Nes(game="stetris3"); b = lambda x: int(n.peek(0x7E0000 + x)[0]); w = lambda x: b(x) | b(x + 1) << 8; n.load_state(pickle.load(open(os.path.join(R, ".cache", "stetris3", ST + ".st"), "rb"))); n.run(1 + SEED)
q = []; dbg = None; placed = 0; bad = seqbad = holds = taps = late = 0; prev = b(0x153E); tetris = ST in ("Mte", "Mts"); l0 = w(0x1508)
field = lambda: n.peek(0x7E3800, 0x380).reshape(28, 32)[:, 11:21]; lines = lambda: abs(w(0x1508) - l0)
def step(*pad):
    global dbg, placed, prev, late
    for t in [t for t in q if t[0] <= n.frames]:
        if b(0x153E) != 4 and any(x == 0x7E1542 for x, _ in t[1]): late += 1
        for x, v in t[1]: n.poke(x, v)
        q.remove(t)
    n.hold(*pad); n.run(1); s = b(0x153E)
    if prev == 4 and s == 5: placed += 1
    prev = s
    if n.frames % 6 == 0: r = ask({"v": gamelib.read_all(n, pts)}); dbg = r["dbg"]; push(r["w"])
def push(x):
    if x: q.append((n.frames + rnd.randint(0, 4), x))
def ok(f, t, ro, r, c): return all(0 <= c + s[1] < 10 and r + s[0] < 28 and (r + s[0] < 0 or f[r + s[0], c + s[1]] == 0) for s in SHAPE[t][ro])
def plan():
    f = field(); t = b(0x1542); best = None; F = 27 if f[27, 0] == 255 else 28
    for ro in range(4):
        for c in range(-2, 10):
            if not ok(f, t, ro, 2, c): continue
            r = 2
            while ok(f, t, ro, r + 1, c): r += 1
            z = f[:F].copy()
            for s in SHAPE[t][ro]: z[r + s[0], c + s[1]] = 1
            m = z != 0; full = m.all(1); m = np.vstack([np.zeros((full.sum(), 10), bool), m[~full]]); h = [F - int(np.argmax(m[:, x])) if m[:, x].any() else 0 for x in range(10)]; gap = sum(int((~m[F - h[x]:, x]).sum()) for x in range(10)); s = -0.5 * sum(h) - 7 * gap - 1.8 * sum(abs(h[x] - h[x + 1]) for x in range(9)) + 8 * full.sum() - 3 * max(h) + rnd.random()
            if best is None or s > best[0]: best = (s, ro, c)
    return best
for _ in range(12): step()
if LOOK: push(ask({"tap": [268, 192]})["w"])
c0 = int((field() % 255 != 0).sum()); p0 = 0; shown = None; over = False
while placed < N and not over:
    k = placed; t0 = n.frames
    for _ in range(16): step()
    if b(0x153E) >= 0x10: break
    want = rnd.random() < PH; at = rnd.randint(2, 16); tapped = False; target = None
    if b(0x153E) == 4 and tetris:
        cells = int((field() % 255 != 0).sum())
        if cells != 4 * placed - 10 * lines(): bad += 1; print("NG マス", cells, "期待", 4 * placed - 10 * lines(), "置いた", placed, "列", lines())
    now = [[b(0x1542), w(0x1546)]] + (dbg["next"] or [])
    m = lambda x: x[0] if ST == "Msc" else x      # スパークリスは，出てくる時に「全部ばくだん」へ変わることがある（ゲームの決まり）
    if shown and not q and dbg["art"] is not None and m(now[0]) != m(shown[1]): seqbad += 1; print("NG 並び", shown[:3], "→", now[:3])
    if shown and LOOK and len(shown) > 3 and [m(x) for x in now[:4]] != [m(x) for x in shown[1:5]]: seqbad += 1; print("NG 先", shown, "→", now)
    used = False
    for _ in range(3000):
        s = b(0x153E)
        if s >= 0x10: over = True; break
        if placed != k:
            if s == 4: break
            step(); continue
        f = field(); y, x, t, ro = w(0x1540) >> 5, (w(0x1540) & 31) - 11, b(0x1542), b(0x1544) >> 1; d = 0
        while ok(f, t, ro, y + d + 1, x) and d < 28: d += 1
        if want and not tapped and (d <= at - 4 if LATE else n.frames - t0 >= at + 16):
            tapped = True; taps += 1; r = ask({"tap": [58, 55]}); push(r["w"]); used = bool(r["w"]); holds += used; target = None
        if q or dbg and dbg["pend"]: step(*(("down",) if LATE else ())); target = None; continue
        if want and not tapped and not LATE: step(); continue
        if target is None: target = plan() if t < 7 else (0, 0, 3)
        if target is None: step("down"); continue
        if ro != target[1]: step("a"); step(); step(); continue
        if x != target[2]: step("left" if x > target[2] else "right"); step(); step(); continue
        step("down")
    for _ in range(0): pass
    shown = None if q else [None] + (dbg["next"] or []) if not used else None
    if used: shown = None
    else: shown = [now[0]] + (now[1:] if not tapped or not used else [])
print(ST, "置いた", placed, "列", lines(), "得点", w(0x150C), "段", w(0x1500), "ゲームオーバー" if over else ""); print("タッチ", taps, "ホールド", holds, "マスの失敗", bad, "並びの失敗", seqbad, "置く途中に入った書き込み", late); print(json.dumps(dbg["sess"])); node.kill(); sys.exit(bool(bad or seqbad))
