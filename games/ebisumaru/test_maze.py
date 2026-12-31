"""「このまま 歩くと？」と「ゴールへの 道」の通し試験：本物のゲームと下画面プログラム（node）をつなぐ（先に states.py）．
  python3 games/ebisumaru/test_maze.py walk [世界 …]   … 7 世界×7 面で，何もせずに歩かせ，予想したますの並びと，本物が通ったますをくらべる
  python3 games/ebisumaru/test_maze.py route [世界 …]  … 出た道のとおりにパネルを回し，ゴールするかを見る"""
import json, os, subprocess, sys
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."); sys.path.insert(0, os.path.join(R, "tools")); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gamelib, states
from nesrun import Nes
g = gamelib.game("ebisumaru"); pts = gamelib.points(g); n = Nes(game="ebisumaru"); b = lambda x: states.b(n, x); dbg = None; what = sys.argv[1]; WS = [int(a) for a in sys.argv[2:]] or range(1, 8)
node = subprocess.Popen(["node", os.path.join(R, "tools", "harness.js"), g["theme_dist"], "", "3"], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True); assert node.stdout.readline().strip() == "ready"
def ask(m):
    node.stdin.write(json.dumps(m) + "\n"); node.stdin.flush(); r = json.loads(node.stdout.readline()); assert not r["err"], r["err"]; return r
def feed():
    global dbg
    dbg = ask({"v": gamelib.read_all(n, pts)})["dbg"]
def run(k):
    for _ in range(k):
        n.run(1)
        if n.frames % 4 == 0: feed()
cell = lambda: b(0x432) * 16 + b(0x433)
def tile(q): x, y = q & 15, q >> 4; return b(0x6000 + ((x >> 3) + (y >> 3) * 2) * 256 + ((y & 7) * 8 + (x & 7)) * 4)
AR = {0x8C: "R", 0x8D: "D", 0x8E: "L", 0x8F: "U"}; tot = dict(good=0, bad=0, cells=0); shapes = set()
for wd in WS:
    for st in range(1, 8):
        states.stage(n, wd, st); shapes.add(states.shape(n)); ask({"v": {"scene": 0, "stage": 99}}); feed(); nm = "%d-%d" % (wd, st)
        if not dbg["on"]: print(nm, "始まらない"); continue
        n.press("a", 5, 0); c0 = cell()
        for _ in range(400):
            run(1)
            if cell() != c0 and cell(): break
        run(4)
        if what == "walk":
            ask({"tap": [80, 196]}); feed(); pre = (dbg["calc"] or {}).get("path") or []; end = (dbg["calc"] or {}).get("end"); real = [cell()]; hol = {int(k): v for k, v in (dbg["holes"] or {}).items()}
            for _ in range(2400):
                n.run(1); c = cell()
                if not states.board(n) or b(0x5A) != 1: break
                if c != real[-1] and c: real.append(c)
            m = 0
            for x, y in zip(pre, real):
                if x != y: break
                m += 1
            ok = m == min(len(pre), len(real)); tot["good" if ok else "bad"] += 1; tot["cells"] += m; print(nm, "一致" if ok else "ちがう", "%d／予想 %d 本物 %d" % (m, len(pre), len(real)), end, "" if ok else "%s 予想 %s 本物 %s" % (hex(tile(real[m - 1])), divmod(pre[m], 16)[::-1], divmod(real[m], 16)[::-1])); ask({"tap": [80, 196]})
        else:
            ask({"tap": [240, 196]}); feed(); c = dbg["calc"]
            if not c or c.get("gap"): print(nm, "道なし" if not c else "橋が要る" if c["gap"] is True else "近くの " + c["gap"] + "まで"); continue
            t0 = n.frames; res = "時間切れ"; goal = dbg["goal"]; lv = b(0x80)
            while n.frames - t0 < 5600:
                feed(); c = dbg["calc"]
                if cell() == goal: res = "ゴール"; break
                if b(0x80) != lv or not dbg["on"]: res = "やられた"; break
                todo = [(c["path"].index(int(q)), int(q), d) for q, d in c["set"].items() if AR.get(tile(int(q))) != d and int(q) != cell()] if c else []
                if not todo: run(4); continue
                _, q, d = min(todo); cur = b(0x53C), b(0x53E); x, y = q & 15, q >> 4
                if cur == (x, y): n.press("y", 4, 8)
                else: n.press("right" if cur[0] < x else "left" if cur[0] > x else "down" if cur[1] < y else "up", 4, 6)
            tot["good" if res == "ゴール" else "bad"] += 1; run(8) if res == "ゴール" else None; print(nm, res, (n.frames - t0) // 60, "秒"); ask({"tap": [240, 196]})
print(tot, "盤面の種類", len(shapes)); print(dbg["save"]); node.kill()
