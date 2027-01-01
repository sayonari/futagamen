"""持ちかえの書き込みの試験： python3 games/ladx/verify_swap.py [ladx|la]
  でたらめに歩き，道具を使う合間に，本物の下画面（tools/harness.js）の「どうぐ」をさわる．見張る物：道具の顔ぶれ，左下の枠の絵がゲームのメニューを通した後と同じか，記録の変化"""
import json, os, random, subprocess, sys
from states import L
import gamelib
gid = sys.argv[1] if len(sys.argv) > 1 else "ladx"; s = L(gid); g = gamelib.game(gid); P = gamelib.points(g); n = s.n
h = subprocess.Popen(["node", "tools/harness.js", g["theme_dist"], "?tab=2"], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True); h.stdout.readline()
def ask(o): h.stdin.write(json.dumps(o) + "\n"); h.stdin.flush(); return json.loads(h.stdout.readline())
def hud(): v = n.vram; return [bytes(v[b + 0x1C00 + r * 32 + c:][:4]).hex() for b in ((0, 0x2000) if s.p(0xFFFE) and gid == "ladx" else (0,)) for r in range(2) for c in (1, 6)]
tot = ng = bad = 0; ref = 0
for st in ("early", "mid", "late", "d0", "d4", "d6"):
    s.load(st); random.seed(st); inv = sorted(n.peek(0xDB00, 12).tolist()); n.run(30)
    for k in range(260):
        s.wr((0xDB5A, 0x40)); n.hold(*random.choice((("up",), ("down",), ("left",), ("right",), ("a",), ("b",), ("a", "up"), ("b", "left"), ()))); n.run(random.randint(3, 22)); n.pad = 0; n.run(random.randint(0, 30))
        for _ in range(8):
            if not s.p(0xC19F): break
            n.press("b", 4, 30)
        hand, sub = random.randrange(2), random.randrange(10); a = n.peek(0xDB00, 12).tolist()
        if not a[sub + 2]: continue
        ask({"v": gamelib.read_all(n, P)}); ask({"tap": [46 + 84 * hand, 40]}); r = ask({"tap": [35 + sub % 5 * 62, 112 + sub // 5 * 64]}); w = r["w"]
        if r.get("err"): print(r["err"]); sys.exit(1)
        if not any(x[0] == 0x5001B00 + hand for x in w): ng += 1; continue
        gamelib.write_all(n, w); n.run(3); tot += 1; b = n.peek(0xDB00, 12).tolist(); a[hand], a[sub + 2] = a[sub + 2], a[hand]
        if a != b: bad += 1; print("道具がちがう", st, k, a, b)
        if k % 8 == 0 and not s.p(0xC19F) and s.p(0xDB95) == 0xB and s.p(0xDB96) == 7:
            n.run(20); q = hud(); n.press("start", 5, 60)
            if s.p(0xDB95) == 0xC or gid == "la" and s.p(0xDB9A) == 0: n.press("start", 5, 80); q2 = hud(); ref += 1; bad += q != q2; q != q2 and print("枠がちがう", st, k, b[:2], q, q2)
    print(st, "顔ぶれ", inv == sorted(n.peek(0xDB00, 12).tolist()), "場面", hex(s.p(0xDB95)), s.where())
h.kill(); print("持ちかえ", tot, "回　断った", ng, "　枠の照合", ref, "回　おかしい", bad)
