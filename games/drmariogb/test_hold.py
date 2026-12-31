"""ホールド・さきよみ・見通し・しょほうせんの通し試験：本物のゲームと，本物の下画面プログラム（node）を 0.1 秒ごとにつなぐ．書き込みは 0〜4 コマ遅らせる
  python3 games/drmariogb/test_hold.py [カプセルの数=100] [乱数の種=1] [状態=lv8] [--rx しょほうせんどおりに置く] [--look さきよみ] [--rand 始めのビンを，ばらばらの物にする]
検算：着地の直前の見通し（消えた後の 128 マス）＝本物／ホールドの後の色／さきよみの並び＝実際に出た並び"""
import json, os, pickle, random, subprocess, sys
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."); sys.path.insert(0, os.path.join(R, "tools"))
import gamelib
from nesrun import Nes
F = [x for x in sys.argv[1:] if x[0] == "-"]; a = [x for x in sys.argv[1:] if x[0] != "-"]; N = int(a[0]) if a else 100; SEED = int(a[1]) if len(a) > 1 else 1; ST = a[2] if len(a) > 2 else "lv8"; RX, LOOK, RAND = "--rx" in F, "--look" in F, "--rand" in F
rnd = random.Random(SEED); g = gamelib.game("drmariogb"); pts = gamelib.points(g); node = subprocess.Popen(["node", os.path.join(R, "tools", "harness.js"), g["theme_dist"], "", str(SEED)], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True); assert node.stdout.readline().strip() == "ready"
def ask(m):
    node.stdin.write(json.dumps(m) + "\n"); node.stdin.flush(); r = json.loads(node.stdout.readline()); assert not r["err"], r["err"]; return r
n = Nes(game="drmariogb"); b = lambda x: int(n.peek(x)[0]); n.load_state(pickle.load(open(os.path.join(R, ".cache", "drmariogb", ST + ".st"), "rb"))); n.run(1 + SEED); q = []; dbg = None
T = {8: 0x18, 9: 0x1C, 10: 0x10, 11: 0x14, 12: 0, 14: 0x80}
def field(): return [T[v >> 4] | v % 16 % 3 + 1 if v >> 4 in T and v & 15 < 6 else 0 for v in map(int, n.peek(0xC800, 128))]
if RAND:
    for r in range(6, 16):
        for c in range(8):
            v = 0xFF
            if rnd.random() < 0.55: v = (0xE0 if rnd.random() < 0.4 else 0xC0) + rnd.randrange(3)
            n.poke(0xC800 + r * 8 + c, v)
st = dict(put=0, hold=0, deny=0, badcolor=0, late=0, same=0, diff=0, seq=0, seqbad=0); ch = {}; kill = 0
def push(w):
    if w: q.append((n.frames + rnd.randint(0, 4), w))
def step(*pad):
    global dbg
    for t in [t for t in q if t[0] <= n.frames]:
        if b(0xFFE1) != 4: st["late"] += 1
        for x, v in t[1]: n.poke(x, v)
        q.remove(t)
    n.hold(*pad); n.run(1)
    if n.frames % 6 == 0: r = ask({"v": gamelib.read_all(n, pts)}); dbg = r["dbg"]; push(r["w"])
for _ in range(14): step()
if LOOK: push(ask({"tap": [160, 197]})["w"]); [step() for _ in range(12)]
shown = None
while st["put"] < N and b(0xFFE1) in (4, 10):
    while b(0xFFE1) == 10: step()
    if b(0xFFE1) != 4: break
    for _ in range(14): step()
    now = [b(0xC203) >> 2, b(0xC213) >> 2, b(0xFFAF) >> 2] + (dbg["queue"][:4] if LOOK else [])
    if shown: st["seq"] += 1; st["seqbad"] += now[1:len(shown) - 1] != shown[2:]
    0 if not shown or now[1:len(shown) - 1] == shown[2:] else print("並び", shown, now)
    shown = now; want = rnd.random() < 0.5 and not RX; at = rnd.randint(1, 60); t = 0; exp = None; col = rnd.randrange(8); rot = rnd.randrange(4); lastpad = 0
    if RX:
        ask({"tap": [240, 190]}); r = ask({"v": gamelib.read_all(n, pts)}); p = r["dbg"]["plan"]; cur = r["dbg"]["p"]
        if p and cur:
            col = p["c"]; rot = next(k for k in range(4) if (k & 1) == p["rot"] and (lambda q: (q if k in (0, 3) else q[::-1]))([[1, 1], [1, 2], [1, 3], [2, 2], [2, 3], [3, 3]][b(0xC203) >> 2]) == [p["a"], p["b"]])
    before = sum(v >= 0x80 for v in field())
    while b(0xFFE1) == 4 and not b(0xFF9C) and t < 3000:
        t += 1; pad = ()
        if want and t == at:
            r = ask({"tap": [160, 40]}); push(r["w"]); st["hold" if r["w"] else "deny"] += 1
            if r["w"]: exp = r["w"][-1][1] >> 2
        x = (b(0xC202) - 24) // 8; mv = t % 10 < 3
        if mv and b(0xC203) & 3 != rot: pad = ("a",) if t % 10 < 2 else ()
        elif mv and x != min(col, 7 if rot & 1 else 6): pad = ("left" if x > col else "right",)
        elif b(0xC203) & 3 == rot and x == min(col, 7 if rot & 1 else 6) and (not want or t > at + 10): pad = ("down",)
        fc = dbg["out"]; land = (b(0xC201), b(0xC202), b(0xC203)); lastpad = t if pad and pad[0] != 'down' else lastpad; step(*pad)
    if exp is not None and b(0xC203) >> 2 != exp: st["badcolor"] += 1
    st["put"] += 1; k = 0
    while b(0xFFE1) == 4 and k < 1500: step(); k += 1
    f = field()
    if fc and b(0xFFE1) in (10, 4): ok = fc["f"] == f; st["same" if ok else "diff"] += 1; print('ちがう', dbg['L'], 'コマ', t, lastpad, land, [i for i in range(128) if fc['f'][i] != f[i]]) if not ok else 0; ch[fc["n"]] = ch.get(fc["n"], 0) + 1
for _ in range(90 if b(0xFFE1) == 5 else 0): step()
print(st, "れんさ", ch, "段取り", b(0xFFE1), "ウイルス", b(0xFFD5) + b(0xFFD6) + b(0xFFD7)); print(json.dumps(dbg["save"])); node.kill(); sys.exit(bool(st["badcolor"] or st["seqbad"]))
