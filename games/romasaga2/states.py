"""ロマサガ2の確認用の状態を作る（作った状態．話を通した物ではない）： python3 games/romasaga2/states.py [名前:場所の番号 …]
  何も付けなければ，はじめから自動で封印の地まで進めて start.st を置き，そこから title・name・op・b_early（戦い）・region（地方の地図）・mid_*・late_*・lost（全滅）を作る．
  名前:番号（16進）を付けると，中盤の記録でその場所へ飛んだ <名前>.st．番号は $10xx〜$13xx が場所，$1Axx が地方の地図，$18xx が戦い（$18 の次の下4ビットが種族）
仕組み：出来事の予約（$7E139D〜9F）へ番号を書くと，ゲームがその場所や戦いへ移る．下画面の中では使わない"""
import os, pickle, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT
C = os.path.join(ROOT, ".cache", "romasaga2"); os.makedirs(C, exist_ok=True); n = Nes(game="romasaga2")


def save(k): pickle.dump(n.save_state(), open(os.path.join(C, k + ".st"), "wb"))
def load(k): n.load_state(pickle.load(open(os.path.join(C, k + ".st"), "rb"))); n.run(1)
def pk(a, l=1): return n.peek(a, l).tobytes()
def w16(a, v): n.poke(a, v & 255); n.poke(a + 1, v >> 8)
def pokes(a, b): [n.poke(a + i, x) for i, x in enumerate(b)]


def var(v, x):
    a = 0x7EF661 + v // 2; b = int(n.peek(a)[0]); n.poke(a, b & 0xF0 | x if v & 1 else b & 15 | x << 4)


def go(code, wait=200): n.poke(0x7E139F, code & 255); n.poke(0x7E139E, code >> 8); n.poke(0x7E139D, 1); n.run(wait)


def first():
    n.run(900); save("title"); n.press("start", 5, 150); n.press("a", 5, 150); n.press("a", 5, 150); save("name")
    for b, w in (("a", 30), ("a", 30), ("up", 20), ("right", 20), ("right", 20), ("a", 400)): n.press(b, 5, w)
    save("op")
    for i in range(400):
        n.press("a", 4, 26)
        if pk(0x7E0222)[0] == 0xC2: break
    n.run(160); save("b_first")
    for i in range(300):
        n.press("a", 4, 26)
        if pk(0x7E0222)[0] == 0xC0 and pk(0x7E13B0)[0] == 15: break
    for i in range(7): n.poke(0x7FB000 + i * 64, 0xFF)      # すぐそばの敵だけ消す
    n.run(120); n.hold("up"); n.run(40); n.pad = 0; n.run(20); save("start")


def man(s, id, g, type, hp, lv, arms, tech, arts=()):
    a = 0x7EF000 + s * 256; w16(a, id); n.poke(a + 2, g); w16(a + 14, hp); w16(a + 16, hp); pokes(a + 18, (12, 12, 60, 60, 80, 80)); pokes(a + 24, lv); pokes(a + 29, (4, 4, 4, 4, 4, 0)); n.poke(a + 0x3C, 0)
    for i in range(8): n.poke(a + 0x3D + i, tech[i] if i < len(tech) else 255); n.poke(a + 0x45 + i, arts[i] if i < len(arts) else 255)
    for i in range(4): n.poke(a + 0x4D + i, arms[i] if i < len(arms) else 255)
    n.poke(a + 0x67, type)


def empire(year, total, era, own, heroes, places, joins, forms, extra, tech=(), mlv=10):
    w16(0x7EF8AC, year); w16(0x7EF8AE, total); var(0x66, era >> 4); var(0x67, era & 15)
    for r in range(13): a = 4 + (r >> 2); b = pk(0x7EF661 + a // 2)[0]; b = b & 15 if a & 1 else b >> 4; var(a, b | 1 << (r & 3) if r in own else b & ~(1 << (r & 3)) & 15)
    var(0x58, heroes & 15); var(0x59, heroes >> 4)
    for v, m in places.items(): var(v, m)
    for c in joins: var(0xE0 + c, 2)
    w16(0x7EF687, sum(1 << b for b in forms))
    for v, x in extra.items(): var(v, x)
    for t in tech: a = 0x7EF701 + (t >> 3); n.poke(a, int(n.peek(a)[0]) | 0x80 >> (t & 7))
    for i in range(11): n.poke(0x7EF781 + i, mlv + i % 4)
    n.poke(0x7EF698, 40)


MIDP = {8: 15, 9: 3, 0x0A: 15, 0x0B: 7, 0x10: 15, 0x11: 1, 0x12: 7, 0x0C: 3, 0x14: 3, 0x15: 0, 0x1A: 6, 0x0E: 3}
LATEP = {**MIDP, 0x0C: 7, 0x0D: 7, 0x12: 15, 0x13: 7, 0x14: 15, 0x15: 3, 0x16: 15, 0x17: 15, 0x18: 15, 0x19: 7, 0x1A: 15, 0x1B: 7, 0x1C: 15, 0x1D: 7, 0x1E: 15, 0x1F: 7, 0x20: 15, 0x21: 0, 0x22: 1, 0x24: 15, 0x26: 15, 0x0E: 15, 0x0F: 7}


def mid():
    load("start"); empire(1210, 300, 37, (0, 1, 2), 1, MIDP, list(range(0, 11)) + [25, 26, 27], (15, 13, 12), {0x65: 6, 0x7C: 15, 0x8A: 0, 0x9C: 2, 0x95: 0, 0x81: 11, 0x8B: 11, 0x84: 15, 0xC0: 4, 0xC1: 3, 0xC3: 2, 0x73: 4, 0x64: 3, 0xA1: 0}, (0x0F, 0x11, 0x29, 0x2A, 0x3F, 0x4E, 0x5E, 0x5F, 0x70, 0xC9, 0xCA, 0xCE, 0xCF, 0xDD, 0xDE, 0xD8), 9)
    man(0, 56, 7, 11, 320, (16, 14, 6, 2, 8), (0x0F, 0x26), (0x29, 0x2B, 0x4E)); man(1, 8, 1, 11, 260, (15, 4, 5, 6, 3), (2, 0x0E), (0x0F, 0x11)); man(2, 32, 4, 2, 210, (5, 2, 9, 17, 4), (0x4B, 0x41), (0x86, 0x8A, 0x70)); man(3, 72, 9, 1, 190, (2, 9, 2, 2, 4), (0x28,), (0x4E,), (0xCE, 0xD3)); man(4, 200, 25, 1, 380, (1, 1, 1, 1, 18), (), (0x95, 0x98, 0x96)); n.poke(0x7EF61B, 15)


def late():
    load("start"); empire(1890, 1100, 120, (0, 1, 2, 3, 4, 6, 7, 8, 9, 10), 0x1F, LATEP, range(0, 29), range(0, 14), {0x65: 11, 0x7C: 15, 0x8A: 0, 0x9C: 10, 0x95: 3, 0x81: 11, 0x8B: 11, 0x84: 15, 0x86: 15, 0x8E: 15, 0xA1: 15, 0xA4: 7, 0xAC: 5, 0xC0: 6, 0xC1: 6, 0xC2: 3, 0xC3: 5, 0xC4: 4, 0xC9: 3, 0xD0: 4, 0xD9: 4, 0x73: 0},
         [t for t in range(0x0F, 0xA3) if t % 3] + list(range(0xC9, 0xE7, 2)), 31)
    man(0, 112, 14, 8, 812, (38, 20, 18, 14, 12), (0x1B, 0x13), (0x2B, 0x32, 0x34, 0x2E)); man(1, 160, 20, 9, 770, (22, 18, 36, 10, 9), (0x39, 0x26), (0x62, 0x60, 0x53)); man(2, 136, 17, 2, 640, (10, 8, 12, 39, 8), (0x4D,), (0x87, 0x89, 0x85)); man(3, 104, 13, 15, 520, (4, 4, 4, 4, 4), (0x46,), (), (0xD0, 0xD2, 0xE7)); man(4, 224, 28, 9, 905, (12, 34, 12, 8, 30), (0x21, 0x28), (0x3F, 0x40, 0x53, 0x95, 0x9A, 0x9E, 0x96, 0x4F)); n.poke(0x7EF61B, 10)


def fight(name, code, who):
    who(); go(code, 420); save(name)


if __name__ == "__main__":
    if len(sys.argv) > 1:
        for a in sys.argv[1:]: k, c = a.split(":"); (late if k.startswith("l") else mid)(); go(int(c, 16), 420 if c[:2] == "18" else 200); save(k)
    else:
        first(); load("start"); go(0x1A00); save("region"); load("start"); go(0x1886, 420); save("b_early")
        for k, c in (("mid_town", 0x100A), ("mid_cave", 0x100B), ("mid_region", 0x1A40)): mid(); go(c); save(k)
        for k, c in (("late_town", 0x1017), ("late_dungeon", 0x1034), ("late_region", 0x1AB0)): late(); go(c); save(k)
        fight("b_mid", 0x188B, mid); fight("b_mid2", 0x1882, mid); fight("b_late", 0x188F, late); fight("b_late2", 0x1884, late)
