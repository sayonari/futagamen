"""魔神の戦いの場面を作る．三途の川のはじまる画面だけを変えた写しの ROM を .cache に作り（元の ROM は変えない），岩の剣で岩をこわして奥へ進む → .cache/getsufuuma/bossf0〜2.st と，絵の番号（sprites.json）
  python3 games/getsufuuma/bossrig.py            3つとも     bossrig.py 1 [fight 武器]   1つだけ．fight は自動で戦って，体力の減り方を出す"""
import subprocess
from scene import *
from nesrun import Nes


def rom_path(k):
    f = os.path.join(G["cache"], "t%d.nes" % k)
    if not os.path.exists(f): b = bytearray(gamelib.rom_bytes(G)); b[16 + 0x1EDF3] = 12; open(f, "wb").write(b)      # $EDF2 LDA #$01（はじめの画面）→ 12
    return f


def god(n): put(n, (0x7D3, 64), (0x7EE, 9))


def weapon(n, w):
    """一時停止して B で武器を替える（0 守り太鼓 1 岩の剣 2 コマ 3 手裏剣 4 爆薬 5 衣 6 波動剣 7 刀）"""
    n.press("start", 5, 20)
    for _ in range(9):
        if n.ram[0x7C6] == w: break
        n.press("b", 5, 20)
    n.press("start", 5, 20)


def make(k):
    n = Nes(rom=rom_path(k)); n.run(203); n.press("start", 5, 100); n.press("start", 5, 900); [n.press("start", 5, 60) for _ in range(6)]; n.run(200)
    b, ob = R0.maze(k); x, y = [(o[0], o[1]) for o in ob if o[2] == 7][0]; d, dx, dy = next((i, *v) for i, v in enumerate(((0, -1), (1, 0), (0, 1), (-1, 0))) if b[y - v[1]][x - v[0]] == 0)
    put(n, (0x7D9, 255), (0x7DA, 255), (0x7D2, 64), (0x7EF, k), (0x7F0, k + 1)); maze(n, k, x - dx, y - dy, d, 250); n.hold("up")
    for _ in range(400):
        n.run(1)
        if n.ram[0xF7] != 1: break
    n.pad = 0; n.run(200)
    for i in range(450): god(n); n.hold("right", *(["b"] if i % 20 < 5 else [])); n.run(1)
    n.pad = 0; weapon(n, 1)
    for i in range(2000):
        god(n); c = i // 24 % 3; n.hold(*(["down"] if c == 1 else ["right"]), *(["b"] if i % 24 < 4 else [])); n.run(1)
        if n.ram[0xDA] >= 14: break
    n.hold("right"); [(god(n), n.run(1)) for _ in range(200)]; n.pad = 0; [(god(n), n.run(1)) for _ in range(300 if k == 0 else 60)]
    pickle.dump(n.save_state(), open(os.path.join(G["cache"], "bossf%d.st" % k), "wb")); return n


def fight(n, w, each=None):
    """近づいて打ち続ける → [(コマ, 魔神の体力 $018C:$018B)]"""
    weapon(n, w); L = []; h = None
    for i in range(3600):
        god(n); r = n.ram; bx, by, hx = int(r[0x388]), int(r[0x348]), int(r[0x380]); b = []
        if abs(bx - hx) > 36: b.append("right" if bx > hx else "left")
        if i % 20 < 4: b.append("b")
        if i % 60 < 20 and by < 150: b.append("a")
        n.hold(*b); n.run(1); q = int(n.ram[0x18B]) + 256 * int(n.ram[0x18C])
        if q != h: h = q; L.append((i, h))
        if each: each(n)
        if n.ram[0xEC] != 1: break
    n.pad = 0; return L


if __name__ == "__main__":
    a = sys.argv[1:]
    if not a: [subprocess.run([sys.executable, os.path.abspath(__file__), str(k)], check=True) for k in range(3)]
    elif "fight" in a: k = int(a[0]); n = Nes(rom=rom_path(k)); n.run(3); n.load_state(pickle.load(open(os.path.join(G["cache"], "bossf%d.st" % k), "rb"))); n.run(1); put(n, (0x7EF, 3)); print(k, "攻撃の強さ", n.ram[0x18E], fight(n, int(a[-1]))[:40], "剣", n.ram[0x7EF], "ec", n.ram[0xEC], "強さ", n.ram[0x18E])
    else:
        import json, capture_sprites as cs; k = int(a[0]); n = make(k); hx, hy = int(n.ram[0x380]), int(n.ram[0x340]); print(k, "物", [(hex(n.ram[0x430 + j]), int(n.ram[0x388 + j]), int(n.ram[0x348 + j])) for j in range(8) if n.ram[0x430 + j]], "風魔", hx, hy); n.screenshot(os.path.join(G["cache"], "bf%d.png" % k), 1)
        f = os.path.join(HERE, "sprites.json"); cs.O.clear(); o = n.ram[0x200:0x300].reshape(64, 4); ok = {0: lambda t, x: 120 <= t, 1: lambda t, x: 128 <= t <= 136 or 160 <= t <= 166 or 192 <= t <= 230, 2: lambda t, x: 128 <= t and abs(x - int(n.ram[0x388])) < 20}[k]
        cs.oam(n, "b%d" % k, None, [i for i in range(64) if not ok(int(o[i][1]), int(o[i][3]))]); O = {**json.load(open(f)), **cs.O}; json.dump(O, open(f, "w"), separators=(",", ":"))
