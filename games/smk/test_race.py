"""下画面の計算（周回の時間・記録・秒差・ベストラップとの差・ポケット）を，本物のレースで確かめる： python3 games/smk/test_race.py
はじめに先頭の車の道すじを書きとめ，それを目標にハンドルを切って（本物のボタン操作だけで）走り，5 周・2 レースぶんを画面なしの下画面（tools/harness.js）へ流す．前もって tools/build.py smk と .cache/smk/s1.st（スタート前）が要る：
  はじめから： w:700 のあと b を 110 コマごとに9回，w:500（states.py の first）"""
import json, math, os, pickle, subprocess, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT
import gamelib
g = gamelib.game("smk"); n = Nes(game="smk"); C = os.path.join(ROOT, ".cache", "smk"); st = os.path.join(C, "s1.st")
if not os.path.exists(st):
    n.run(700)
    for _ in range(9): n.press("b", 6, 110)
    n.run(500); os.makedirs(C, exist_ok=True); pickle.dump(n.save_state(), open(st, "wb"))
p = subprocess.Popen(["node", os.path.join(ROOT, "tools", "harness.js"), g["theme_dist"]], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True); p.stdout.readline(); pts = gamelib.points(g, ext=True)
def send(m): p.stdin.write(json.dumps(m) + "\n"); p.stdin.flush(); return json.loads(p.stdout.readline())
def w(a): b = n.peek(a, 2); return int(b[0]) | int(b[1]) << 8
load = lambda: n.load_state(pickle.load(open(st, "rb")))
load(); PATH = []
for f in range(7000):
    n.run(1)
    if f % 4 == 0: PATH.append((w(0x7E1718), w(0x7E171C)))
class Driver:
    i = 0
    def step(s, ahead):
        x, y = w(0x7E1018), w(0x7E101C); k = s.i = min(range(s.i, min(len(PATH), s.i + 60)), key=lambda j: (PATH[j][0] - x) ** 2 + (PATH[j][1] - y) ** 2)
        while k < len(PATH) - 1 and math.hypot(PATH[k][0] - x, PATH[k][1] - y) < ahead: k += 1
        e = (math.atan2(PATH[k][0] - x, y - PATH[k][1]) - w(0x7E102A) / 65536 * 2 * math.pi + math.pi) % (2 * math.pi) - math.pi; b = ["b"] if abs(e) < 1 or w(0x7E10EA) < 350 else []
        n.hold(*(b + (["right"] if e > 0.06 else ["left"] if e < -0.06 else []))); n.run(1)
def race(ahead):
    load(); d = Driver(); out = None; gaps = []; deltas = []
    for f in range(9000):
        d.step(ahead)
        if f % 6 == 0:
            out = send({"v": dict(gamelib.read_all(n, pts), _ext=True)}); g = out["dbg"]
            if out["err"]: print("エラー", out["err"]); sys.exit(1)
            for a, v in out["w"]: n.poke(a, v)
            if f % 300 == 0: gaps.append(g["gaps"])
            if g["delta"] is not None: deltas.append(round(g["delta"], 2))
            if g["lap"] == 6 and g["laps"] and len(g["laps"]) == 5: break
    return g, gaps, deltas
for ahead in (95, 120):
    d, gaps, deltas = race(ahead); laps = [round(x or 0, 2) for x in d["laps"] or []]; t = lambda a: [(int(x) >> 4) * 10 + (int(x) & 15) for x in n.peek(a, 4)]; real = []; prev = 0
    for i in range(5): h, s, _, m = t(0x7E0F33 + i * 6); c = m * 60 + s + h / 100; real.append(round(c - prev, 2)); prev = c
    print("下画面のラップ", laps, "ゲームの表", real, "一致" if laps == real else "不一致"); print("  記録", d["rec"], "順位", int(n.peek(0x7E1040)[0]) // 2 + 1); print("  秒差の例", [[None if x is None else round(x, 2) for x in q] for q in gaps[-3:]]); print("  ベストとの差", deltas[::12][:24])
p.kill()
