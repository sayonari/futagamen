"""下画面の答えが本物のとおりかを，本物のゲームと本物の下画面（node）をつないで確かめる．先に build.py と states.py を実行しておく
  python3 games/panepon/test_play.py puzzle [1-120]   パズル：「さいごまで」が示す手だけを入力して，全部の問題を解く．しるしとパスワードの控えも見る
  python3 games/panepon/test_play.py hint [回数=150] [種=1]   てがかり：ばらばらな盤面で，示された 1 手を入力し，本物の れんさの数・残りの盤面と比べる
  python3 games/panepon/test_play.py live [コマ=9000] [種=1]  エンドレスを遊び，示された手どおりに動かす．れんさ・同時消し・せり上がる列・スコアの記録を本物と比べる
  python3 games/panepon/test_play.py vs [コマ=9000] [種=1]    VS：とどく おじゃまの予告と，実際に落ちた大きさ．勝ち負けの記録
  python3 games/panepon/test_play.py lesson     けいこ帳の見本を本物の盤面に置き，同じ入力で同じ れんさになるか
  python3 games/panepon/test_play.py demo       じまん・説明の画面を記録に数えないか"""
import base64, json, os, random, subprocess, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from states import *
from states import n
import gamelib
R = ROOT; what = sys.argv[1]; A = sys.argv[2:]; g = gamelib.game("panepon"); pts = gamelib.points(g)
node = subprocess.Popen(["node", os.path.join(R, "tools", "harness.js"), g["theme_dist"], "", "1"], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True); assert node.stdout.readline().strip() == "ready"
dbg = {}; slow = [0, 0.0]; miss = []
def ask(m):
    node.stdin.write(json.dumps(m) + "\n"); node.stdin.flush(); r = json.loads(node.stdout.readline()); assert not r["err"], r["err"]; assert not r["w"], "書き込みが出た"; dbg.clear(); dbg.update(r["dbg"]); return r
def feed(oam=False):
    m = {"v": gamelib.read_all(n, pts)}
    if oam: m["mem"] = {str(3 << 24): base64.b64encode(n.oam.tobytes()).decode()}
    t = time.time(); ask(m); t = time.time() - t; slow[0] = max(slow[0], t); slow[1] += t
def tick():
    if n.frames % 6 == 0: feed()
tap = lambda x, y: ask({"tap": [x, y]})
def still(limit=2500, oam=False):      # 動きが止まるまで
    last = None; c = 0
    for _ in range(limit):
        step(tick); q = bd().tobytes(); c = c + 1 if q == last and bd().max() < 256 and not w(0x3E4) else 0; last = q
        if c > 30 or w(0x2A2) != 4: return
def chk(c, s): miss.append(s) if not c else None; return c
if what == "puzzle":
    lo, hi = map(int, (A[0] if A else "1-120").split("-")); steps = 0
    for k in range(lo, hi + 1):
        puzzle(k); [step(tick) for _ in range(30)]; left = b(0x6C8D)
        if k == lo: tap(96, 230)
        if dbg["pz"]["ask"] != 3: tap(270, 30)
        for t in range(left + 1):
            for _ in range(200):
                if dbg["pz"]["done"] or w(0x2A2) != 4: break
                step(tick)
            if w(0x2A2) != 4: break
            a = dbg["pz"]["ans"]
            if not chk(a, "%d 番：答えが出ない %s" % (k, dbg["pz"])): break
            goto(a[0] // 6, a[0] % 6, tick); press("a", 2, 4, tick); steps += 1; still()
        for _ in range(420): step(lambda: n.frames % 6 == 0 and feed(True))
        chk(w(0x2A2) == 5 and not bd().any(), "%d 番：解けていない" % k); chk(dbg["save"]["sol"].get(str(k)) == 1, "%d 番：しるしが無い" % k)
    print("解いた数", len(dbg["save"]["sol"]), "入力した手", steps, "控え", dbg["save"]["pw"])
elif what == "hint":
    N = int(A[0]) if A else 150; rnd = random.Random(int(A[1]) if len(A) > 1 else 1); same = board = 0; hist = {}; tot = 0; tap(270, 30)
    while tot < N:
        f = np.zeros((12, 6), int); H = rnd.choice([5, 7, 9]); K_ = rnd.choice([4, 5, 6])
        for x in range(6):
            for y in range(12 - rnd.randint(max(1, H - 3), H), 12): f[y, x] = rnd.randint(1, K_)
        if match(f).any(): continue
        ld("pz_play"); put(f); n.poke(0x7E6C8D, 9); [step(tick) for _ in range(24)]
        for _ in range(400):
            if dbg["pick"] or not play_on(): break
            step(tick)
        p = dbg["pick"]
        if not p or "".join(map(str, f.ravel())) != dbg["key"]: continue
        tot += 1; two = p[4] is not None; m = 0; c0 = [0]
        def tk(): c0[0] = max(c0[0], w(0x48E)); tick()
        q = f.copy()
        for i in [p[0]] + ([p[4]] if two else []):
            y, x = i // 6, i % 6; q = fall(q); q[y, x], q[y, x + 1] = q[y, x + 1], q[y, x]; goto(y, x, tk); press("a", 2, 4, tk); last = None; c = 0
            for _ in range(2500):
                step(tk); z = bd().tobytes(); c = c + 1 if z == last and bd().max() < 256 and not w(0x3E4) else 0; last = z
                if c > 30 or not play_on(): break
        got = c0[0] + 1; fin = sim(q)[1]; same += got == p[1]; board += np.array_equal(fin, bd() & 15); hist[p[1]] = hist.get(p[1], 0) + 1
        if got != p[1]: print("ちがい：予告 %d れんさ，本物 %d" % (p[1], got), "2手" if two else "")
    print("試した盤面", tot, "れんさの数が一致", same, "残りの盤面が一致", board, "予告の内訳", hist)
elif what == "live":
    F = int(A[0]) if A else 9000; rnd = random.Random(int(A[1]) if len(A) > 1 else 1); ld("endless"); tap(270, 30); T = {"chain": [], "combo": [], "up": [0, 0], "pick": [0, 0]}; S = dict(peak=0, hot=np.zeros(72, bool), nx=None, tm=0)
    def truth():
        c = w(0x48E); S["peak"] = max(S["peak"], c)
        if not c and S["peak"]: T["chain"].append(S["peak"] + 1); S["peak"] = 0
        h = n.peek(0x7E0DB0, 192).reshape(12, 16)[:, :12:2].ravel() == 0x20; k = int((h & ~S["hot"]).sum()); S["hot"] = h
        if k >= 3: T["combo"].append(k)
        r = (n.peek(0x7E17B0 + 192, 12)[::2]).tolist(); bot = (n.peek(0x7E17B0 + 176, 12)[::2]).tolist()
        if S["nx"] and r != S["nx"][0] and n.peek(0x7E17B1 + 192)[0] & 0x20: T["up"][0] += 1; T["up"][1] += bot == S["nx"][0] and S["nx"][1]
        if 0 < r[0] < 8 and n.peek(0x7E17B1 + 192)[0] & 0x20: S["nx"] = (r, dbg.get("next") == r or bool(S["nx"] and S["nx"][0] == r and S["nx"][1]))
        tick()
    t0 = n.frames
    while n.frames - t0 < F and w(0x2A2) == 4:
        p = dbg.get("pick"); k0 = dbg.get("key")
        if p and dbg["busy"] == 0:
            T["pick"][0] += 1; goto(p[0] // 6, p[0] % 6, truth)
            if dbg["key"] == k0: c0 = len(T["combo"]); press("a", 2, 50, truth); T["pick"][1] += p[4] is not None or len(T["combo"]) > c0
        elif not p and dbg.get("done") and dbg.get("busy") == 0 and n.frames - S["tm"] > 90: S["tm"] = n.frames; autoplay(20, rnd, truth)
        else: step(truth)
    up = list(T["up"])
    while w(0x2A2) == 4: n.hold("r"); step(truth)      # 早く終わらせる（押しっぱなしの間の列は数えない）
    n.pad = 0; sc = w(0x2C6) + w(0x2C8) * 65536; [step(tick) for _ in range(120)]; s = dbg["save"]; c = [0] * 7; d = [0] * 5
    for v in T["chain"]: c[min(v, 8) - 2] += 1
    for v in T["combo"]:
        if v > 3: d[min(v, 8) - 4] += 1
    print("れんさ 本物", c, "下画面", s["chain"], "／同時消し 本物", d, "下画面", s["combo"], "／スコア", sc, s["score"][0][0], "／消した枚数", sum(T["combo"]), s["panels"]); print("せり上がる列 予告どおり %d/%d" % (up[1], up[0]), "示した手で すぐ消えた %d/%d" % (T["pick"][1], T["pick"][0]), "アクティブ", s["act"]); chk(c == s["chain"], "れんさの数"); chk(sc == s["score"][0][0], "スコア")
elif what == "vs":
    F = int(A[0]) if A else 9000; rnd = random.Random(int(A[1]) if len(A) > 1 else 1); ld("vs"); feed(); S = dict(g=int(((bd() & 0xF00) == 0x400).sum())); ev = []; low = rows("RGCYP./GCYPRG/CYPRGC")
    def tk():
        tick(); c = int(((bd() & 0xF00) == 0x400).sum())
        if c > S["g"]: ev.append([n.frames, c - S["g"], [list(q) for q in dbg["inc"]], dbg["got"]])
        S["g"] = c
    t0 = n.frames
    while n.frames - t0 < F and w(0x2A2) == 4:
        autoplay(120, rnd, tk)
        if (bd()[:4] > 0).any() and bd().max() < 0x500: put(low)      # 負けないように，ときどき自分の盤面を低くする
    hit = 0
    for e in ev: ok = any(q[0] * q[1] == e[1] or q[0] == e[1] for q in e[2]); hit += ok; print(e, "○" if ok else "×")
    print("おじゃまが落ちた回数", len(ev), "大きさが予告にあった", hit)
    for name, base in (("かち", 0x18B0), ("まけ", 0x17B0)):
        ld("vs"); [step(tick) for _ in range(30)]; f = np.fromfunction(lambda y, x: (x + 2 * y) % 5 + 1, (12, 6)).astype(int)
        for i in range(300):
            if w(0x2A2) == 4 and i % 10 == 0: put(f, base)
            step(tick)
        print(name, "記録", dbg["save"]["win"], dbg["save"]["lose"], "本物", w(0x302), w(0x304))
elif what == "lesson":
    src = open(os.path.join(R, "games", "panepon", "theme", "app.js")).read(); import re
    for nm, bo, mv in re.findall(r'\{ n: "([^"]+)", b: "([^"]+)", m: (\[\[.*?\]\]),', src):
        ld("pz_play"); put(rows(bo)); n.poke(0x7E6C8D, 9); mc = cb = 0
        for _, i in json.loads(mv): goto(i // 6, i % 6); n.press("a", 2, 0)
        for _ in range(700):
            n.run(1); mc = max(mc, w(0x48E)); cb = max(cb, int((n.peek(0x7E0DB0, 192)[::2] == 0x20).sum()))
            if w(0x2A2) != 4: break
        print(nm, "→ 本物で", mc + 1, "れんさ，いちばん多い同時消し", cb, "のこり", int((bd() & 15 > 0).sum()))
elif what == "demo":
    ld("menu"); seq("b:5 w:120 down:5 w:30 down:5 w:30 down:5 w:30 a:5 w:300 down:5 w:20 down:5 w:30 a:5 w:600"); n.press("a", 5, 300); n.press("a", 5, 0); seen = set()
    for _ in range(900): step(tick); seen.add((w(0x2A2), b(0x3FA)))
    print("場面", seen, "記録", dbg["save"]["chain"], dbg["save"]["panels"])
print("下画面の 1 回の計算 いちばん長くて %.0f ミリ秒" % (slow[0] * 1000)); print("問題なし" if not miss else "問題 %d：%s" % (len(miss), miss[:20])); node.kill()
