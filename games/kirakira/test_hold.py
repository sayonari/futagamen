"""ホールドと「ほしさがし」の通し試験：本物のゲームと，本物の下画面プログラム（node）をつないで自動で遊ばせる．
  python3 games/kirakira/test_hold.py [組の数=60] [乱数の種=1] [ホールドの確率=0.5] [--late] [--find] [--state 名前]
・6 コマごとに値を渡し，書き込みは 0〜4 コマ遅らせる．検算：ホールドのあとの組，見通しの★の数と本物で増えた★の数（下から列がせり上がって続けて消えた時や，れんさの おまけの時は，本物の方が多くなる＝bonus）
--late：着地の手前でタッチする／--find：ほしさがしの場所へ置く"""
import json, os, pickle, random, subprocess, sys
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."); sys.path.insert(0, os.path.join(R, "tools"))
import gamelib
from nesrun import Nes
ar = sys.argv[1:]; S = "top"
if "--state" in ar: i = ar.index("--state"); S = ar[i + 1]; del ar[i:i + 2]
flags = [a for a in ar if a.startswith("--")]; a = [x for x in ar if not x.startswith("--")]; N = int(a[0]) if a else 60; SEED = int(a[1]) if len(a) > 1 else 1; PH = float(a[2]) if len(a) > 2 else 0.5; LATE = "--late" in flags; FIND = "--find" in flags; rnd = random.Random(SEED)
g = gamelib.game("kirakira"); pts = gamelib.points(g)
node = subprocess.Popen(["node", os.path.join(R, "tools", "harness.js"), g["theme_dist"], "", str(SEED)], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True); assert node.stdout.readline().strip() == "ready"
def ask(m):
    node.stdin.write(json.dumps(m) + "\n"); node.stdin.flush(); r = json.loads(node.stdout.readline()); assert not r["err"], r["err"]; return r
n = Nes(game="kirakira"); b = lambda x: int(n.peek(0x7E0000 + x)[0]); w = lambda x: b(x) | b(x + 1) << 8
def load(): n.load_state(pickle.load(open(os.path.join(R, ".cache", "kirakira", S + ".st"), "rb"))); n.run(1 + rnd.randint(0, 5))
load(); q = []; dbg = None; st = dict(pairs=0, taps=0, holds=0, holdbad=0, ok=0, bonus=0, bad=0, stray=0, stars=0, restart=0)
def step(*pad):
    global dbg
    for t in [t for t in q if t[0] <= n.frames]:
        st["stray"] += b(0x8978) != t[2]
        for x, v in t[1]: n.poke(x, v)
        q.remove(t)
    n.hold(*pad); n.run(1)
    if n.frames % 6 == 0: r = ask({"v": gamelib.read_all(n, pts)}); dbg = r["dbg"]; r["w"] and q.append((n.frames + rnd.randint(0, 4), r["w"], b(0x8978)))
idle = 0
while st["pairs"] < N:
    if dbg is None: step(); continue
    k = b(0x8978); s0 = w(0x892E); col = rnd.randint(0, 4); rot = 1; want = rnd.random() < PH; at = rnd.randint(4, 30); t0 = n.frames; tapped = False; exp = None; pred = None;
    for _ in range(6): step()
    if FIND and not (want and not LATE):
        r = ask({"tap": [215, 194]}); p = r["dbg"]["plan"]
        if p: (i, _), (j, _) = p["at"]; col = i % 6; rot = 1 if j == i + 1 or j % 6 == col + 1 else 3 if j % 6 == col - 1 else 0 if j < i else 2
    for _ in range(1500):
        if b(0x8978) != k: break
        if dbg["p"] and dbg["out"] and not q: pred = dbg["out"]["s"], dbg["out"]["n"], w(0x893C), b(0x893B)
        if exp and not q: st["holdbad"] += [w(0x8936), w(0x8938)] != exp; exp = None
        y = w(0x893E); y = 0 if y > 60000 else y
        if want and not tapped and (LATE and y > rnd.randint(30, 120) or not LATE and n.frames - t0 > at):
            tapped = True; st["taps"] += 1; h = dbg["hold"]; r = ask({"tap": [160, 45]})
            if r["w"]: q.append((n.frames + rnd.randint(0, 4), r["w"], k)); st["holds"] += 1; exp = h
        c, ro = (w(0x893C) + 8) // 16, b(0x893B) >> 6
        if n.frames % 6 < 3: step(*(["a"] if ro != rot and n.frames % 12 < 3 else [] if ro != rot else ["left"] if c > col else ["right"] if c < col else ["down"]))
        else: step(*(["down"] if ro == rot and c == col else []))
    else: load(); q.clear(); st["restart"] += 1; dbg = None; ask({"v": {"chk": 0}}); continue
    if not dbg["on"]: load(); q.clear(); st["restart"] += 1; dbg = None; continue
    for _ in range(600):      # 次の組が上に出るまで（＝消え終わるまで）待つ
        if w(0x893E) <= 24 and b(0x895C) == 0: break
        step()
    st["pairs"] += 1; got = w(0x892E) - s0; st["stars"] += max(0, got)
    if pred and got >= 0: st["ok" if got == pred[0] else "bonus" if got > pred[0] else "bad"] += 1
print(st); print({x: dbg["save"][x] for x in ("best", "one", "chain", "total", "holds")} if dbg else None); node.kill()
