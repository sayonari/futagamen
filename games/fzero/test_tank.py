"""予備タンク：本物のゲームと下画面をつなぎ，「うつす」「つかう」を押したとき，上の画面の POWER の帯がパワーの数と合うかを確かめる（前もって tools/build.py fzero）． python3 games/fzero/test_tank.py
写真は .cache/fzero/tank.png（左から：はじめ，うつした，2秒後，つかった，2秒後，ゲーム自身が描き直した後）"""
import base64, json, os, subprocess, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from driver import *
from PIL import Image
import gamelib
g = gamelib.game("fzero"); p = subprocess.Popen(["node", os.path.join(ROOT, "tools", "harness.js"), g["theme_dist"]], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True); p.stdout.readline(); pts = gamelib.points(g, ext=True); P = 0x7E00C9; fr = []; OK = []
def ask(m): p.stdin.write(json.dumps(m) + "\n"); p.stdin.flush(); o = json.loads(p.stdout.readline()); assert not o["err"], o["err"]; return o
def feed(): o = ask({"v": dict(gamelib.read_all(n, pts), _ext=1)}); gamelib.write_all(n, o["w"]) if o["w"] else None
def mem(): ask({"mem": {str(a): base64.b64encode(n.peek(a, l).tobytes()).decode() for a, l in ((0x7F0000, 0x10000), (0x1000000, 0x10000), (0x2000000, 0x200), (0x7E1200, 0x400))}})
def tap(): o = ask({"tap": [285, 195]}); gamelib.write_all(n, o["w"]); return len(o["w"])
def want(v): px = v >> 5; q = [max(0, min(8, px - k * 8)) for k in range(8)]; return [24 - f if f else 25 for f in q]
def check(nm, strict=True):
    v = w(P); a, b = [int(x) for x in n.peek(0x7E0A16, 8)], [int(x) for x in n.peek(0x7E0A36, 8)]; q = want(v)
    same = all(abs((8 - (x - 16) if x < 25 else 0) - (8 - (y - 16) if y < 25 else 0)) <= 1 for x, y in zip(a, q)) and a == b; OK.append(same); print("%-16s" % nm, "パワー", v, "帯", a, "OK" if same else "NG 答え %s" % q); fr.append(n.frame[8:44, 130:256].copy())
def go(k):
    for i in range(k): d.step(); feed() if i % 3 == 0 else None
menu(); assert enter(0); d = Driver(); mem(); go(30)
while u(0x7E0D40) > 200: go(6)          # スタートの線をこえるまで
go(90); check("はじめ"); print("うつす：書き込み", tap(), "バイト"); n.run(3); check("うつした"); go(60); check("2秒後"); print("つかう：書き込み", tap(), "バイト"); n.run(3); check("つかった"); go(60); check("2秒後")
v = w(P)
for _ in range(400):
    n.hold("b", "right"); n.run(2); feed()
    if w(P) < v - 150: break
n.pad = 0; n.run(4); check("こすったあと"); Image.fromarray(np.hstack(fr)).resize((126 * 3 * len(fr), 108), 0).save(os.path.join(C, "tank.png")); p.stdin.close(); print("すべて OK" if all(OK) else "NG あり"); sys.exit(not all(OK))
