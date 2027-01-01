"""紋章の謎の確認用の状態を作る： python3 games/femonsho/states.py [章（16進）…]
  何も付けなければ：はじめから自動で第1部1章へ進め（turn2），そこから adj（敵がとなり）・shop（店の中）・dead0（次の敵の番でマルスが倒れる）・
  seize（制圧の直後）と，全部の章（1〜14＝第1部，15〜2c＝第2部）の p章（出撃の前）・c章（1ターン目）・n章（敵の近くに味方を寄せた所）を作る（15 分ほど）
  章を付けると，その章だけを作り直す（seize が要る）
仕組み：制圧の直後に章の番号（$7E07DF）を書きかえて，次の章へ進む．味方は，能力の表どおりに作った人を名簿（$7F5330）へ入れる．話を通した物ではない．下画面の中では使わない"""
import os, pickle, random, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT
C = os.path.join(ROOT, ".cache", "femonsho"); os.makedirs(C, exist_ok=True); n = Nes(game="femonsho"); rom = None
UB, IB, MP = 0x7F4430, 0x7F4C30, 0x7F2800


def save(k): pickle.dump(n.save_state(), open(os.path.join(C, k + ".st"), "wb"))
def load(k): n.load_state(pickle.load(open(os.path.join(C, k + ".st"), "rb"))); n.run(1)
def b(a): return int(n.peek(a)[0])
def w(a): return b(a) | b(a + 1) << 8
def put(a, l):
    for i, v in enumerate(l): n.poke(a + i, int(v))
def unit(i): return [int(v) for v in n.peek(UB + 32 * i, 32)]
def turn(): return w(0x7E0856)
def go(s):
    for t in s.split():
        k, v = t.split(":"); v = int(v)
        if k == "w": n.run(v)
        else: n.hold(*k.split("+")); n.run(v); n.pad = 0; n.run(12)
def remove(i):
    u = unit(i)
    if u[1] == 255: return
    a = MP + (u[16] * 32 + u[17]) * 2
    if w(a) == 0x400 + i: put(a, u[6:8])
    put(UB + 32 * i, [255] * 32); put(IB + 16 * i, [255] * 16)
def move(i, x, y):
    u = unit(i); a, c = MP + (u[16] * 32 + u[17]) * 2, MP + (y * 32 + x) * 2; v = [b(a), b(a + 1)]; put(a, u[6:8]); t = [b(c), b(c + 1)]; put(c, v); put(UB + 32 * i + 6, t); put(UB + 32 * i + 16, [y, x])
F = dict(cls=1, lv=2, hp=3, mhp=4, exp=5, mv=8, st=9, sk=10, sp=11, df=12, rs=13, lk=14, wl=15, nm=22, a18=24, a1a=26, a1c=28)
def setu(i, **k):
    for q, v in k.items(): n.poke(UB + 32 * i + F[q], v)
def items(i, arms=(), tools=()):
    l = [255] * 16
    for j, (p, q) in enumerate(arms): l[j] = p; l[4 + j] = q
    for j, (p, q) in enumerate(tools): l[8 + j] = p; l[12 + j] = q
    put(IB + 16 * i, l)
def cur(): return b(0x7E085E), b(0x7E085F)
def goto(x, y):
    for _ in range(90):
        p, q = cur()
        if (p, q) == (x, y): return True
        n.hold("left" if p > x else "right" if p < x else "up" if q > y else "down"); n.run(3); n.pad = 0; n.run(12)
    return False
def endturn(x=None, y=None):
    if x is not None: goto(x, y)
    go("a:5 w:30" + " down:3 w:10" * 5 + " a:5 w:10")


def first():
    go("w:900 start:5 w:200 start:5 w:150 a:5 w:60 a:5 w:60 a:5 w:100 a:5 w:300")
    for _ in range(14): go("a:5 w:150")
    go("start:5 w:200")
    for _ in range(9): go("a:5 w:60 a:5 w:60 a:5 w:60 a:5 w:60 a:5 w:60 a:5 w:60 start:5 w:100")
    go("b:5 w:60 b:5 w:60"); save("c01"); endturn(25, 7); go("w:2600"); save("turn2"); assert turn() == 2, "2ターン目になっていません"
    for i in range(34, 64): remove(i)
    move(33, 24, 6); goto(25, 6); save("adj")
    setu(0, hp=1, df=0, sp=0, lk=0, sk=0, st=0); setu(33, hp=52, mhp=52, st=20, sk=20, sp=20, a18=0); save("dead0")
    load("turn2"); move(0, 25, 3); goto(25, 3); go("a:4 w:60"); goto(25, 2); go("a:4 w:60 a:4 w:200 a:4 w:80 a:4 w:80"); save("shop")
    load("turn2")
    for i in range(32, 64): remove(i)
    move(0, 5, 7); goto(5, 7); go("a:5 w:60"); goto(5, 5); go("a:5 w:90 a:5 w:200 a:5 w:200 a:5 w:200 a:5 w:200"); save("seize")


def table(a, k):      # ROM の表（$88 銀行）
    return [int(v) for v in n.peek(0x880000 | a, k)]
def rec(ch, cls, lv, nm, arms=(), tools=()):
    c, h = table(0x906C + cls * 9, 9), table(0x9201 + ch * 17, 17); g = h[9:]; up = lambda v, i: min(20, v + g[i] * (lv - 1) // 100); u = [255] * 32      # 伸び：力 技 速 運 守 魔防 HP 武器
    hp = min(52, (h[6] if h[6] != 255 else c[8]) + g[6] * (lv - 1) // 100); u[:16] = [ch, cls, lv, hp, hp, ch * 7 % 100, 0x20, 0, c[3], up(c[0] + h[0], 0), up(c[1] + h[1], 1), up(c[2] + h[2], 2), up(c[4] + h[4], 4), up(c[5] + h[5], 5), up(h[3], 3), up(h[7], 7)]
    u[16:] = [0, 0, 4, 0, 255, 0, nm, nm, 255, 0, 255, 0, 255, 0, 0, 0]; l = [255] * 16
    for j, a in enumerate(arms): l[j] = a; l[4 + j] = table(0xA6E9 + a * 14 + 8, 1)[0]
    for j, a in enumerate(tools): l[8 + j] = a; l[12 + j] = table(0xA6E9 + a * 14 + 8, 1)[0]
    return u, l
MID = [(0, 0, 8, 0, (3, 1), (0x57, 0x3F)), (1, 9, 7, 1, (0x16, 0x11), (0x57,)), (3, 3, 8, 3, (0x10, 1), ()), (4, 3, 8, 4, (0x10, 0x13), (0x57,)), (5, 7, 7, 5, (0x10,), ()), (13, 1, 9, 13, (0xC, 2), ()), (0x12, 1, 8, 0x12, (4,), (0x57,)), (0x10, 0x16, 5, 0x10, (0x40, 0x44), ()), (0x11, 0x17, 9, 0x11, (0x34, 0x2D), ()), (15, 0x13, 6, 15, (0,), (0x58, 0x5B)), (6, 13, 9, 6, (0x1A, 0x1B), ()), (0xC, 11, 6, 0xC, (0x1A,), ()), (8, 0x14, 5, 8, (0x40,), ())]
LATE = [(0, 0, 20, 0, (0xB, 3), (0x57, 0x3F)), (1, 10, 9, 1, (0x11, 8), (0x57,)), (3, 4, 8, 3, (0x15, 2), (0x6E,)), (4, 4, 8, 4, (0x17, 0xE), ()), (5, 8, 7, 5, (0x11,), ()), (13, 1, 18, 13, (0xA, 2), ()), (0x12, 1, 18, 0x12, (4, 0xD), (0x57,)), (0x10, 0x19, 5, 0x10, (0x41, 0x44), ()), (0x11, 0x1B, 9, 0x11, (0x34, 0x40), ()), (15, 0x13, 16, 15, (1,), (0x58, 0x5B)), (0x20, 12, 9, 0x20, (0x1D, 0x1B), ()), (0x1F, 0x19, 12, 0x1F, (0x35,), ()), (0x1E, 10, 12, 0x1E, (0x21, 0x11), (0x6D,))]
TWO = [(0x81, 0, 12, 0, (3, 1), (0x57, 0x71)), (1, 9, 9, 1, (0x16, 0x11), (0x57,)), (3, 3, 12, 3, (0x10, 1), (0x6E,)), (5, 7, 10, 5, (0x10,), ()), (6, 12, 3, 6, (0x1A, 0x1B), ()), (0x6D, 1, 1, 0x62, (1,), ()), (0x6E, 3, 6, 0x63, (0xF,), ()), (0x40, 9, 8, 0x1C, (0x11,), ()), (13, 1, 12, 13, (0xC, 2), ()), (0x29, 0x1B, 1, 0x29, (0x41, 0x2D), ()), (15, 0x13, 6, 15, (0,), (0x5B,))]


def chapter(t):
    load("seize"); n.poke(0x7E07DF, t - 1)
    for i in range(70):
        go("a:4 w:22")
        if b(0x7E07DF) == t and turn() == 0 and i > 25: break
    go("a:4 w:40 " * 60)
    if b(0x7E08D4) == 1: go("b:4 w:60")
    save("p%02x" % t)
    if t > 2 and t != 0x15:
        l = LATE if 0xE <= t <= 0x14 or t >= 0x22 else MID if t < 0x15 else TWO
        for i in range(45): u, q = rec(*l[i]) if i < len(l) else ([255] * 32, [255] * 16); put(0x7F5330 + 32 * i, u); put(0x7F58D0 + 16 * i, q)
    for _ in range(4):      # 「マップをみる」や敵の窓の中に居たら，B で準備の一覧まで戻る
        if b(0x7E08D4): go("b:4 w:60")
    go("down:3 w:12 down:3 w:12 a:4 w:90")
    for _ in range(5): go("a:4 w:14 right:3 w:14 " * 3 + "down:3 w:14")
    go("start:4 w:40")
    for i in range(90):
        go("a:4 w:40")
        if turn() == 1 and i > 50: break
    go("b:4 w:30 b:4 w:30 b:4 w:30"); save("c%02x" % t); near(t)
    print("%02x 地図 %02x ターン %d 味方 %d 敵 %d" % (t, b(0x7E07CE), turn(), sum(unit(i)[1] != 255 for i in range(32)), sum(unit(i)[1] != 255 for i in range(32, 64))), flush=True)


def near(t):
    al = [i for i in range(32) if unit(i)[1] != 255]; fo = [i for i in range(32, 64) if unit(i)[1] != 255]; U = {i: unit(i) for i in fo}; d = lambda p, q: abs(U[p][17] - U[q][17]) + abs(U[p][16] - U[q][16])
    if not al or not fo: return
    k = max(fo, key=lambda i: sum(d(i, j) < 9 for j in fo)); p = 0x8A81F8 + 3 * b(0x7E07D0); base = b(p) | b(p + 1) << 8 | b(p + 2) << 16; l = []
    for y in range(1, b(0x7E07D2)):
        for x in range(1, b(0x7E07D1)):
            v = w(MP + (y * 32 + x) * 2)
            if v < 0x400 and b(base + v) in (0, 1, 3, 0xB, 0x1F, 0x22, 0x23, 0x24, 0x27, 0x2A, 0x2D, 0x42, 0x44, 0x45, 0x48, 0x92): l.append((abs(x - U[k][17]) + abs(y - U[k][16]), x, y))
    l = [q for q in sorted(l) if q[0] >= 5][::3]
    for i, q in zip(al[:8], l): move(i, q[1], q[2])
    u = unit(al[min(1, len(al) - 1)]); goto(u[17], u[16]); n.run(40); save("n%02x" % t)


if __name__ == "__main__":
    a = [int(v, 16) for v in sys.argv[1:]]
    if not a: first(); a = range(2, 0x2D)
    for t in a: chapter(t)
