"""本物の ROM と本物の下画面（node の試験台）をつなぎ，役者と裏方の両方を自動で遊ぶ．状態は書きかえない"""
from bot import *
import desk, gamelib


class Crew:
    """裏方：下画面の絵と同じ値だけを見て，さわる所を決める"""
    def __init__(s, n, seed=1, delay=10):
        s.n = n; s.r = random.Random(seed); s.pts = gamelib.points({"dir": R}); s.p = subprocess.Popen(["node", os.path.join(ROOT, "tools", "harness.js"), desk.theme_dir()], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True); assert s.p.stdout.readline().strip() == "ready"; s.wait = 0; s.delay = delay; s.cs = -1; s.taps = 0; s.mie = 0; s.f = 0; s.dbg = {}
    def send(s, o):
        s.p.stdin.write(json.dumps(o) + "\n"); s.p.stdin.flush(); r = json.loads(s.p.stdout.readline()); assert not r["err"], r["err"]; s.dbg = r["dbg"]
        for a, v in r["w"]:
            if isinstance(a, int): s.n.poke(a, v)
    def tap(s, x, y): s.send({"tap": [x, y]}); s.taps += 1
    def step(s):
        """3 コマに 1 回（theme.json の interval）"""
        v = gamelib.read_all(s.n, s.pts); s.send({"v": v}); s.f += 1; s.wait = max(0, s.wait - 1); s.v = v
        if v["mode"] != 2 or v["pause"]: return v
        if v["hst"] == 3 and not s.mie: s.mie = 1; s.tap(160, 120); return v
        if v["hst"] not in (2, 3): s.mie = 0
        q = v["cq"]
        if q and v["cs"] != s.cs: s.cs = v["cs"]; s.wait = s.delay
        if s.wait or not q: return v
        if q == 1:
            i = v["cp"] & 3; i = 1 if i == 3 else i; dn = v["cp"] & 128; h = v["h%d" % i]
            if (h < 36 and not dn) or (h > 4 and dn): s.tap([70, 160, 250][i], 100); s.wait = 14
        elif q == 2: s.tap(160, 200); s.wait = 2
        elif q == 3: s.tap(v["cp"] * 1.25, 20); s.wait = 5
        elif q == 4: s.tap(*((160, 200) if v["tools"] & 64 else (300, 90))); s.wait = 2
        elif q == 5: s.tap(280, 200); s.wait = 5
        elif q == 6: s.tap(40, 200); s.wait = 4
        elif q == 7: s.tap(285, 70 + max(0, min(100, v["cp"] - 60)) * .68); s.wait = 5
        return v


def play(act, use=1, seed=1, mx=30000, iv=0, st=0, log=1, until=None):
    n = boot(); c = Crew(n, seed) if use else None; to_act(n, act); n.run(seed * 5); a = Actor(n, seed); f = 0; sh = []; over = 0; last = 2; first = None
    while f < mx and not os.path.exists(os.path.join(CACHE, 'stop_duo')):
        m = rd(n, "io_mode")
        if m == 2 and not rd(n, "trans"): a.step()
        else: n.pad = 0; (f // 3) % 40 == 0 and m in (4,) and n.hold("a")
        n.run(3); f += 3; c and c.step()
        if iv and f >= st and (f // 3) % (iv // 3) == 0 and len(sh) < 50: sh.append(n.frame.copy())
        if m == 4 and last != 4: over += 1; log and print("  倒れた", f, "ボス", rd(n, "io_bhp"))
        if m == 3: break
        if until and until(n): break
        last = m
    n.run(260); r = dict(幕=act + 1, 下画面=use, 種=seed, おわり=m == 3, 秒=f // 60, やり直し=over, 点=rd(n, "io_sc") * 10 + rd(n, "io_sc", 1) * 2560, 提灯=rd(n, "hp"), 盛り上がり=rd(n, "heat"), ぴったり=rd(n, "io_best"), きっかけ=rd(n, "io_cues"), ツケ入り=rd(n, "io_hits"), 笑い=rd(n, "io_laf"), 評判=rd(n, "io_rank"), 処理落ち=rd(n, "io_lag")); return n, r, sh
if __name__ == "__main__":
    a = [int(x) for x in sys.argv[1:4]] + [1, 1, 1][len(sys.argv) - 1:]; n, r, sh = play(a[0], a[1], a[2], iv=int(sys.argv[5]) if len(sys.argv) > 5 else 0, st=int(sys.argv[6]) if len(sys.argv) > 6 else 0); print(json.dumps(r, ensure_ascii=False))
    if len(sys.argv) > 4: sheet(sh or [n.frame], sys.argv[4], 5 if sh else 1, 1 if sh else 3)
