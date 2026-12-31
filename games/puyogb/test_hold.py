"""ホールドと見通しの通し試験：本物のゲームと，本物の下画面プログラム（node）を 0.1 秒ごとにつなぐ．書き込みは 0〜4 コマ遅らせて，まとめて同じコマに入れる
  python3 games/puyogb/test_hold.py [組の数=100] [乱数の種=1] [状態=st1]     --find＝「れんさ さがし」どおりに置く．状態は states.py が作る（st1＝ステージ 1，lesson，toko2＝とことん，stage10）
検算：ホールドの後に着地した 2 つの色＝下画面が見せた色．着地の直前の見通し（何れんさ・おじゃまの数）＝本物"""
import json, os, pickle, random, subprocess, sys
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."); sys.path.insert(0, os.path.join(R, "tools"))
import gamelib
from nesrun import Nes
FIND = "--find" in sys.argv; a = [x for x in sys.argv[1:] if x[0] != "-"]; N = int(a[0]) if a else 100; SEED = int(a[1]) if len(a) > 1 else 1; ST = a[2] if len(a) > 2 else "st1"; rnd = random.Random(SEED); g = gamelib.game("puyogb"); pts = gamelib.points(g)
node = subprocess.Popen(["node", os.path.join(R, "tools", "harness.js"), g["theme_dist"], "", str(SEED)], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True); assert node.stdout.readline().strip() == "ready"
def ask(m):
    node.stdin.write(json.dumps(m) + "\n"); node.stdin.flush(); r = json.loads(node.stdout.readline()); assert not r["err"], r["err"]; return r
n = Nes(game="puyogb"); b = lambda x: int(n.peek(x)[0]); n.load_state(pickle.load(open(os.path.join(R, ".cache", "puyogb", ST + ".st"), "rb"))); n.run(1); q = []; dbg = None
def field(): m = n.peek(0xC780, 136).reshape(17, 8)[5:17, 1:7].ravel(); return [-1 if v == 0 else 5 if v == 0x51 else (int(v) - 1) >> 4 if v <= 0x50 else -1 for v in m]
stat = dict(put=0, hold=0, deny=0, badcolor=0, late=0, fcok=0, fcbad=0, ojok=0, ojbad=0); H = {}; miss = []
def step(*pad):
    global dbg
    for t in [t for t in q if t[0] <= n.frames]:
        if b(0xCE24) or not b(0xCE25): stat["late"] += 1
        for x, v in t[1]: n.poke(x, v)
        q.remove(t)
    n.hold(*pad); n.run(1)
    if n.frames % 6 == 0: r = ask({"v": gamelib.read_all(n, pts)}); dbg = r["dbg"]; push(r["w"])
def push(w):
    if w: q.append((n.frames + rnd.randint(0, 4), w))
for _ in range(14): step()
while stat["put"] < N and b(0xC8B2):
    z = False; ptr = b(0xCE09); TK = ST == "toko2"; col = rnd.randrange(6); rot = rnd.randrange(4); want = rnd.random() < 0.6 and not FIND; found = False; at = rnd.randint(10, 200); t = 0; exp = None; fc = None; lastmove = -99; land = None
    while (b(0xCE09) == ptr if not TK else not (z and b(0xCE28) > 16 and not b(0xCE24))) and b(0xC8B2) and t < 4000:
        t += 1; z = z or b(0xCE28) < 16; act = b(0xCE25) and not b(0xCE24)
        if want and t == at and act:
            r = ask({"tap": [40, 40]}); push(r["w"])
            if r["w"]: stat["hold"] += 1; exp = sorted(v >> 2 for _, v in r["w"])
            else: stat["deny"] += 1
        if b(0xCE24) and land is None and b(0xCE25):
            land = sorted((b(0xCE29) >> 2, b(0xCE48) >> 2)); fc = dbg["fc"]; oj0 = b(0xCB84); peak = 0; pk = oj0
            if exp and land != exp: stat["badcolor"] += 1; print("NG 色", land, exp)
        if land: peak = max(peak, b(0xC8D9)); pk = max(pk, b(0xCB84))
        pad = ()
        if FIND and act and not found and t > 14:
            found = True; ask({"tap": [50, 186]}); r = ask({"v": gamelib.read_all(n, pts)}); f = r["dbg"]["find"]
            if f: col, rot = f["col"], f["r"]
            else: hs = [sum(v >= 0 for v in field()[c::6]) for c in range(6)]; col = hs.index(min(hs)); rot = 0
        if act:
            x = (b(0xCE27) - 16) // 8
            if t % 12 < 3 and rot: pad = ("a",); rot -= t % 12 == 2
            elif t % 12 < 3 and x != col: pad = ("left" if x > col else "right",)
            elif not rot and x == col and (not want or t > at + 12): pad = ("down",)
            if pad and pad[0] != "down": lastmove = n.frames
        step(*pad)
    stat["put"] += 1
    if land and fc:
        ok = fc["n"] == peak; stat["fcok" if ok else "fcbad"] += 1; H[peak] = H.get(peak, 0) + 1
        if not ok: miss.append((fc["n"], peak))
        if ok and peak and ST != "toko2": stat["ojok" if fc["oj"] == pk - oj0 else "ojbad"] += 1; 0 if fc["oj"] == pk - oj0 else miss.append(("おじゃま", fc["oj"], pk - oj0))
print(stat, "れんさ", H, "ずれ", miss[:12], "勝負が ついた" if not b(0xC8B2) else ""); print(json.dumps(dbg["save"])); node.kill(); sys.exit(bool(stat["badcolor"] or stat["late"]))
