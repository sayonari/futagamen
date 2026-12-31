"""「ひらめき」と「ひとつ もどす」の通し試験：本物のゲームと，本物の下画面プログラム（node）をつなぐ（先に states.py）．
  python3 games/ycookie/test_puzzle.py [面の番号 1-1 … 無ければ全部]
面ごとに：でたらめに 1〜2 手動かす → 「ひとつ もどす」で戻して，盤面と手数を検算 → 「ひらめき」のとおりに最後まで動かして，全部消えるか．書き込みは 0〜4 コマ遅らせる"""
import json, os, random, subprocess, sys
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."); sys.path.insert(0, os.path.join(R, "tools")); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gamelib, states
from nesrun import Nes
rnd = random.Random(3); g = gamelib.game("ycookie"); pts = gamelib.points(g); n = Nes(game="ycookie"); b = lambda x: int(n.peek(0x7E0000 + x)[0]); q = []; dbg = None
rest = lambda: b(0x93B) + 10 * b(0x93D)
node = subprocess.Popen(["node", os.path.join(R, "tools", "harness.js"), g["theme_dist"], "", "3"], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True); assert node.stdout.readline().strip() == "ready"
def ask(m):
    node.stdin.write(json.dumps(m) + "\n"); node.stdin.flush(); r = json.loads(node.stdout.readline()); assert not r["err"], r["err"]; return r
def run(k):
    global dbg
    for _ in range(k):
        for t in [t for t in q if t[0] <= n.frames]:
            for x, v in t[1]: n.poke(x, v)
            q.remove(t)
        n.run(1)
        if n.frames % 4 == 0: dbg = ask({"v": gamelib.read_all(n, pts)})["dbg"]
def tap(x, y):
    global dbg
    r = ask({"tap": [x, y]}); dbg = r["dbg"]
    if r["w"]: q.append((n.frames + rnd.randint(0, 4), r["w"]))
    return bool(r["w"])
def grid(): return [[b(0x300 + y * 8 + x) for x in range(b(0x364))] for y in range(b(0x366))]
def calm():
    k = 0
    while k < 30 and b(0x366):
        g0 = grid(); run(4); k = k + 4 if grid() == g0 and b(0x37A) == 1 else 0
        if b(0x37A) == 2 and not rest(): return
L = [a for a in sys.argv[1:]] or ["%d-%d" % (r, s) for r in range(1, 11) for s in range(1, 11)]; st = dict(stages=0, undo=0, undobad=0, clear=0, nohint=[], fail=[])
for k in L:
    r, s = map(int, k.split("-")); states.stage(n, r, s); q.clear(); ask({"v": {"scene": 0}}); run(40); st["stages"] += 1; m0 = rest(); log = []
    for _ in range(min(m0 - 1, rnd.randint(1, 2))):
        log.append((grid(), rest())); o = rnd.choice("rc"); turnok = b(0x364) > 1 and b(0x366) > 1
        if not turnok: log.pop(); break
        states.turn(n, o, rnd.randrange(b(0x366) if o == "r" else b(0x364)), rnd.choice((1, -1)), run); calm()
        if not b(0x366): break
    if not b(0x366): st["clear"] += 1; continue      # でたらめで消えてしまった
    while log:
        want = log.pop(); st["undo"] += 1; ok = tap(262, 162); run(24)
        if not ok or (grid(), rest()) != want: st["undobad"] += 1; print("もどす失敗", k, ok, dbg["msg"], want, grid(), rest())
    for _ in range(m0):
        calm()
        if not b(0x366) or not rest(): break
        tap(262, 126); h = dbg["hint"]
        if not h: st["nohint"].append(k); break
        states.turn(n, *h["path"][0], run)
    for _ in range(150):
        if not b(0x366): break
        run(8)
    run(300)
    if not b(0x366) or (b(0x13E), b(0x13C)) != (s - 1, r - 1): st["clear"] += 1
    elif k not in st["nohint"]: st["fail"].append(k); print("消えない", k, grid())
print(st); print({x: dbg["save"][x] for x in ("done", "pw", "undo", "hint")}); node.kill()
