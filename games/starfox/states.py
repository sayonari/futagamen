"""スターフォックスを自動で飛ばして，下画面の確認用の状態と，面の道のりを集める（素材づくりや下画面の中では使わない）：
  python3 games/starfox/states.py ルート（1〜3） [歩数（1歩＝6 コマ）]   → .cache/starfox/A<ルート>_b<何回目>.st（ボスの登場）・_e…（ボスを倒した直後），道のりは画面に
機体は毎コマ直し，ボスは少し戦ってから部品の体力を 2 まで下げて先へ進む．"""
import os, pickle, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT
C = os.path.join(ROOT, ".cache", "starfox"); os.makedirs(C, exist_ok=True); n = Nes(game="starfox")
def w(a): b = n.peek(a, 2); return int(b[0]) | int(b[1]) << 8
def u(a): return int(n.peek(a)[0])
def s16(v): return v - 65536 if v > 32767 else v
def save(s): pickle.dump(n.save_state(), open(os.path.join(C, s + ".st"), "wb"))
MINE = (0xACA1, 0xD33C, 0xD320); PRI = {0xBE58, 0xC248, 0xC280}      # 自分の部品と仲間の形，先にねらう形
def objs():
    r = n.peek(0x7E0000, 0x1900); out = []; W = lambda a: int(r[a]) | int(r[a + 1]) << 8; a = 0x336; seen = set()
    while a not in seen and 0x336 <= a < 0x1200 and (a - 0x336) % 54 == 0:
        seen.add(a); out.append(dict(a=a, shape=W(a + 4), fl=W(a + 8), x=s16(W(a + 12)), y=s16(W(a + 14)), z=s16(W(a + 16)), st=W(a + 22), hp=int(r[a + 42]))); a = W(a)
    for o in out[1:]: o["z"] = (o["z"] - out[0]["z"] + 32768) % 65536 - 32768
    return out
def step():
    O = objs(); p = O[0]; b = []; tx, ty = 0, -60; T = [o for o in O[1:] if 0 < o["hp"] < 255 and not o["fl"] & 0x200 and o["shape"] not in MINE and 100 < o["z"] < 6000]
    if any(o["shape"] in PRI for o in T): T = [o for o in T if o["shape"] in PRI]
    if T: t = min(T, key=lambda o: abs(o["x"] - p["x"]) + abs(o["y"] - p["y"]) + o["z"] * .1); tx, ty = t["x"], t["y"]
    B = [o for o in O[1:] if o["hp"] == 255 and 0 < o["z"] < 900 and abs(o["x"] - p["x"]) < 160]
    if B and not w(0x0400019A): tx = p["x"] + (400 if B[0]["x"] <= p["x"] else -400)
    dx, dy = tx - p["x"], ty - p["y"]; b += ["right"] if dx > 24 else ["left"] if dx < -24 else []; b += ["up"] if dy > 28 else ["down"] if dy < -(75 if p["y"] < -200 else 28) else []
    n.hold(*(b + (["y", "b"] if n.frames // 6 & 1 else [])))
    for i in range(3):
        for o in O:
            if o["shape"] == 0xACA1 and o["st"] in (0xB039, 0xB2DA, 0xAE00): n.poke(0x7E002A + o["a"], 40 if o["st"] == 0xAE00 else 5)
        n.run(2)
    return O
if __name__ == "__main__":
    route, steps = int(sys.argv[1]), int(sys.argv[2]) if len(sys.argv) > 2 else 12000; n.run(1200); n.press("start", 5, 300); n.press("start", 5, 200); n.press("start", 5, 150); n.press("select", 5, 60); n.press("start", 5, 250); n.press("down", 5, 60); n.press("start", 5, 500)
    for i in range(60):
        if u(0x7E1FFF) == route - 1: break
        n.press("right", 8, 40 + i % 3 * 30)
    far = 0; z = None; idle = boss = k = last = 0
    for i in range(steps):
        O = objs(); z0 = z; z = w(0x7E0346); d = 0 if z0 is None else (z - z0 + 32768) % 65536 - 32768
        if 0 < d < 900: far += d; idle = 0
        else: idle += 1; far = z if abs(d) > 3000 and z < 2600 else far
        if idle > 50: n.pad = 0; n.press("start" if i // 10 & 1 else "b", 4, 12)
        else: step()
        b = w(0x0400019A)
        if b and not last: k += 1; boss = i; save("A%d_b%d" % (route, k)); print("ボス %d：ルート %d，%d 面，道のり %d，体力 %d，撃った数 %d" % (k, u(0x7E1FFF) + 1, u(0x7E16D8) + 1, far, b, u(0x7E14DB)), flush=True)
        if b and i - boss > 60: [n.poke(0x7E002A + o["a"], 2) for o in O if 2 < o["hp"] < 255 and o["shape"] not in MINE]
        if last and not b: save("A%d_e%d" % (route, k))
        last = b
