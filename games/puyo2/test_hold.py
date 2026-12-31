"""ホールドと見通しの通し試験：本物のゲームと，本物の下画面プログラム（node）をつないで自動で遊ばせる．
  python3 games/puyo2/test_hold.py [組の数=60] [乱数の種=1] [ホールドの確率=0.6] [--late]
・6 コマごとに値を渡し，書き込みは 0〜4 コマ遅らせて，まとめて同じコマに入れる（アプリと同じ）
・検算：落ちる前に下画面が出した「何れんさ」と，本物の盤面で ぷよが減った回数．ホールドのあと，落ちている組の色が しまってあった色になっているか
--late：着地の手前でタッチする"""
import json, os, pickle, random, subprocess, sys
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."); sys.path.insert(0, os.path.join(R, "tools"))
import gamelib
from nesrun import Nes
flags = [a for a in sys.argv[1:] if a.startswith("--")]; a = [x for x in sys.argv[1:] if not x.startswith("--")]; N = int(a[0]) if a else 60; SEED = int(a[1]) if len(a) > 1 else 1; PH = float(a[2]) if len(a) > 2 else 0.6; LATE = "--late" in flags; rnd = random.Random(SEED)
g = gamelib.game("puyo2"); pts = gamelib.points(g)
node = subprocess.Popen(["node", os.path.join(R, "tools", "harness.js"), g["theme_dist"], "", str(SEED)], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True); assert node.stdout.readline().strip() == "ready"
def ask(m):
    node.stdin.write(json.dumps(m) + "\n"); node.stdin.flush(); r = json.loads(node.stdout.readline()); assert not r["err"], r["err"]; return r
n = Nes(game="puyo2"); b = lambda x: int(n.peek(0x7E0000 + x)[0]); w = lambda x: b(x) | b(x + 1) << 8
def load(): n.load_state(pickle.load(open(os.path.join(R, ".cache", "puyo2", "p0.st"), "rb"))); n.run(1 + rnd.randint(0, 9))
load(); q = []; dbg = None; st = dict(pairs=0, taps=0, holds=0, holdbad=0, ok=0, bad=0, stray=0, long=0)
def slot():
    for s in range(0x700, 0xF00, 0x40):
        if w(s) == 0x80F1 and w(s + 2) == 0x90D7: return s
def step(*pad):
    global dbg
    for t in [t for t in q if t[0] <= n.frames]:
        s = slot(); st["stray"] += any(x == 0x7E0708 + 0 and False for x, _ in t[1]) or s is None or (0x7E0008 + s) not in [x for x, _ in t[1]]
        for x, v in t[1]: n.poke(x, v)
        q.remove(t)
    n.hold(*pad); n.run(1)
    if n.frames % 6 == 0: r = ask({"v": gamelib.read_all(n, pts)}); dbg = r["dbg"]; r["w"] and q.append((n.frames + rnd.randint(0, 4), r["w"]))
while st["pairs"] < N:
    if w(0x320) or w(0x20) != 0x208: load(); q.clear(); [step() for _ in range(12)]
    if slot() is None: step(); continue
    k = b(0x264); col = rnd.randint(0, 5); rot = rnd.choice([0, 0, 1, 3]); want = rnd.random() < PH; at = rnd.randint(4, 40); t0 = n.frames; pred = None; exp = None; cells = lambda: sum(w(0x1718 + i * 2) & 255 > 0 for i in range(72)); pc = cells(); pops = 0; pt = -99; tapped = False
    if rnd.random() < 0.6 and dbg and dbg["on"]:
        r = ask({"tap": [218, 192]}); f = r["dbg"]["find"]
        if f: _, col, rot = f
        ask({"tap": [218, 192]}) if f else None
    for _ in range(2500):
        s = slot()
        if b(0x264) != k or w(0x320) or w(0x20) != 0x208: break
        if s is None: step(); z = cells(); d = z < pc; pops += d and n.frames - pt > 20; pt = n.frames if d else pt; pc = z; continue
        if dbg and dbg["pair"] and dbg["out"] is not None and not q: pred = dbg["out"]
        if exp and not q: st["holdbad"] += [b(s + 8)] != [exp[0]]; exp = None
        if want and not tapped and (LATE and dbg and dbg["pair"] and dbg["pair"]["y"] > rnd.randint(4, 10) or not LATE and n.frames - t0 > at):
            tapped = True; st["taps"] += 1; h = dbg["hold"]; r = ask({"tap": [149, 50]})
            if r["w"]: q.append((n.frames + rnd.randint(0, 4), r["w"])); st["holds"] += 1; exp = h
        c, ro = b(s + 0x1A), b(s + 0x29)
        if n.frames % 6 < 3: step(*(["a"] if ro != rot and n.frames % 12 < 3 else ["left"] if c > col else ["right"] if c < col else ["down"]))
        else: step(*(["down"] if ro == rot and c == col else []))
    if w(0x320) or w(0x20) != 0x208: continue
    st["pairs"] += 1
    if pred is not None:
        got = pops
        if pred == got: st["ok"] += 1; st["long"] = max(st["long"], pred); st["chains"] = st.get("chains", 0) + (pred > 0)
        else: st["bad"] += 1; print("見通しちがい", pred, "ゲーム", got)
print(st); print(dbg["save"]); node.kill()
