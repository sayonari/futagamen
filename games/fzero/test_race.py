"""下画面の計算（周の時間・記録・ゴースト・秒差・予備タンク・ここからスタート）を，本物のレースで確かめる： python3 games/fzero/test_race.py [コースの番号]
道すじの表を目標にする運転手（driver.py）がボタン操作だけで走り，値を画面なしの下画面（tools/harness.js）へ流す．前もって tools/build.py fzero"""
import json, subprocess, sys, base64
from driver import *
import gamelib
g = gamelib.game("fzero"); p = subprocess.Popen(["node", os.path.join(ROOT, "tools", "harness.js"), g["theme_dist"]], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True); p.stdout.readline(); pts = gamelib.points(g, ext=True)
def send(m):
    p.stdin.write(json.dumps(m) + "\n"); p.stdin.flush(); o = json.loads(p.stdout.readline())
    if o["err"]: print("エラー", o["err"]); sys.exit(1)
    for a, v in o["w"]: n.poke(a, v)
    return o
def tick(): return send({"v": dict(gamelib.read_all(n, pts), _ext=True)})
def mem():
    m = {}
    for a, l in ((0x7F0000, 0x10000), (0x1000000, 0x10000), (0x2000000, 0x200), (0x7E1200, 0x400)): m[str(a)] = base64.b64encode(n.peek(a, l).tobytes()).decode()
    send({"mem": m})
bcd = lambda v: (int(v) >> 4) * 10 + (int(v) & 15)
def race(course, menu_pick=False, cheat=False):
    """1レース走って下画面の答えを返す．menu_pick＝番号を書くのを下画面に任せる"""
    load("league") if os.path.exists(os.path.join(C, "league.st")) else (menu(), save("league")); n.press("b", 5, 5); t = 0
    if not menu_pick: n.run(15); n.poke(0x7E0053, course)
    while not (u(0x7E0054) == 2 and u(0x7E0055) == 3 and u(0x7E00C2)):
        n.run(6); t += 6; o = tick()
        if t > 1500: print("始まらない", o["dbg"]); return o
    print("はじまった コース", u(0x7E0053)); mem(); d = Driver(); deltas = []; gaps = []; tank = 0
    for f in range(6000):
        d.step(420)
        if cheat: n.poke(0x7E00CA, 7)
        if f % 3 == 0:
            o = tick(); q = o["dbg"]
            if q["delta"] is not None: deltas.append(round(q["delta"], 2))
            if f % 600 == 0: gaps.append([round(x, 1) for x in q["gaps"] if x is not None] + [q["pow"]])
        if u(0x7E0055) != 3 or u(0x7E0D40) == 5: break
    for i in range(20): n.run(6); o = tick()
    return o, deltas, gaps
if __name__ == "__main__":
    c = int(sys.argv[1]) if len(sys.argv) > 1 else 0
    for look in range(2):
        o, deltas, gaps = race(c); q = o["dbg"]; e = n.peek(0x7E0E90, 15).reshape(5, 3); real = [round(bcd(a) * 60 + bcd(b) + bcd(h) / 100, 2) for a, b, h in e]; real = [round(x - y, 2) for x, y in zip(real, [0] + real)]
        print("下画面の周", [round(x or 0, 2) for x in q["laps"]], "ゲームの表", real, "一致" if [round(x or 0, 2) for x in q["laps"]] == real else "不一致"); print("  記録", q["rec"], "ゴースト", q["ghost"], "通算", q["sum"], "ゲームの時計", q["t"]); print("  差", deltas[::40][:30]); print("  前後の秒差とパワー", gaps, "1周の減り", q["use"])
    p.kill()
