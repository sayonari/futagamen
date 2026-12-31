"""ホールド・見通し・しょほうせんの通し試験：本物のゲームと，本物の下画面プログラム（node）をつないで自動で遊ばせる．
  python3 games/drmariosfc/test_hold.py [カプセル数=60] [乱数の種=1] [ホールドの確率=0.5] [--late] [--rx]
・6 コマごとに値を渡し，書き込みは 0〜4 コマ遅らせる
・検算：カプセルを置いて全部おさまった後のビンが，下画面の見通しと 128 マスとも同じか．ホールドのあとの色
--late：着地の手前でタッチする／--rx：しょほうせんの場所へ置く"""
import json, os, pickle, random, subprocess, sys
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."); sys.path.insert(0, os.path.join(R, "tools"))
import gamelib
from nesrun import Nes
flags = [a for a in sys.argv[1:] if a.startswith("--")]; a = [x for x in sys.argv[1:] if not x.startswith("--")]; N = int(a[0]) if a else 60; SEED = int(a[1]) if len(a) > 1 else 1; PH = float(a[2]) if len(a) > 2 else 0.5; LATE = "--late" in flags; RX = "--rx" in flags; rnd = random.Random(SEED)
g = gamelib.game("drmariosfc"); pts = gamelib.points(g)
node = subprocess.Popen(["node", os.path.join(R, "tools", "harness.js"), g["theme_dist"], "", str(SEED)], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True); assert node.stdout.readline().strip() == "ready"
def ask(m):
    node.stdin.write(json.dumps(m) + "\n"); node.stdin.flush(); r = json.loads(node.stdout.readline()); assert not r["err"], r["err"]; return r
n = Nes(game="drmariosfc"); b = lambda x: int(n.peek(0x7E0000 + x)[0])
def load(): n.load_state(pickle.load(open(os.path.join(R, ".cache", "drmariosfc", "p0.st"), "rb"))); n.run(1 + rnd.randint(0, 9))
load(); q = []; dbg = None; st = dict(caps=0, taps=0, holds=0, holdbad=0, ok=0, bad=0, stray=0, over=0, clear=0, virus=0)
def grid(): x = n.peek(0x7E0110, 0x100); return [0 if 0x40 <= x[r * 16 + 1 + c] < 0x80 else int(x[r * 16 + 1 + c]) for r in range(16) for c in range(8)]
def step(*pad):
    global dbg
    for t in [t for t in q if t[0] <= n.frames]:
        st["stray"] += b(0x305) != 5
        for x, v in t[1]: n.poke(x, v)
        q.remove(t)
    n.hold(*pad); n.run(1)
    if n.frames % 6 == 0: r = ask({"v": gamelib.read_all(n, pts)}); dbg = r["dbg"]; r["w"] and q.append((n.frames + rnd.randint(0, 4), r["w"]))
while st["caps"] < N:
    p = b(0x305)
    if p == 9: st["over"] += 1; load(); q.clear(); ask({"v": dict(ph=1)}); [step() for _ in range(6)]; continue
    if p == 11: st["clear"] += 1; [step() for _ in range(12)]; n.run(40); n.press("start", 5, 200); continue
    if p != 5 or not dbg or not dbg["p"]: step(); continue
    code = b(0x317); col = rnd.randint(0, 7); rot = rnd.randint(0, 1); want = rnd.random() < PH; at = rnd.randint(4, 40); t0 = n.frames; pred = None; exp = None; tapped = False; tcode = None; vir0 = b(0x3CE); last = None; stuck = 0
    if RX and not (want and not LATE):
        r = ask({"tap": [170, 195]}); pl = r["dbg"]["plan"]
        if pl: col = min(x % 8 for x in pl["at"]); rot = int(pl["at"][1] == pl["at"][0] - 8); tcode = (pl["a"], pl["b"])
    if rot == 0: col = min(col, 6)
    C = {(1, 1): 0, (1, 2): 2, (1, 3): 3, (2, 1): 4, (2, 2): 5, (2, 3): 7, (3, 1): 8, (3, 2): 9, (3, 3): 10}
    while b(0x305) == 5:
        cc, ro, y = round((b(0x326) - 124) / 8) + 3, b(0x317) >> 4 & 1, (b(0x327) - 84) // 8
        if dbg["p"] and dbg["out"] and not q and n.frames % 6 == 0 and (cc, b(0x317)) == (dbg["p"]["c"], dbg["p"]["code"] | dbg["p"]["rot"] << 4): pred = (cc, b(0x317), dbg["out"]["f"], y)
        if exp is not None and not q: st["holdbad"] += b(0x317) & 15 != exp; exp = None
        if want and not tapped and (y > rnd.randint(2, 9) if LATE else n.frames - t0 > at):
            tapped = True; st["taps"] += 1; h = dbg["hold"]; r = ask({"tap": [160, 40]})
            if r["w"]: q.append((n.frames + rnd.randint(0, 4), r["w"])); st["holds"] += 1; exp = h; tcode = None
        good = ro == rot and (tcode is None or b(0x317) & 15 == C[tuple(tcode)])
        if n.frames % 6 < 3: step(*(["a"] if not good and n.frames % 12 < 3 else [] if not good else ["left"] if cc > col else ["right"] if cc < col else ["down"]))
        else: step(*(["down"] if good and cc == col else []))
        last = (cc, b(0x317))
    end = 0
    while b(0x305) in (6, 7, 8) or b(0x305) == 5 and end == 0 and False: step()
    st["caps"] += 1; st["virus"] += max(0, vir0 - b(0x3CE))
    if pred and b(0x305) in (4, 11):
        if pred[2] == ",".join(map(str, grid())): st["ok"] += 1
        else: st["bad"] += 1; st.setdefault("moved", 0); st["moved"] += pred[:2] != last
print(st); print({k: dbg[k] for k in ("rec", "kill", "holds")}); node.kill()
