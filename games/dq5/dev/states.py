"""確認用の途中保存を作る（.cache/dq5/）： python3 games/dq5/dev/states.py
はじめから船の部屋まで進めた s1 を作り，そのあとは，移動の表の控え（$7E183A）を書きかえて各地へ移り，仲間・持ち物・時代をメモリに書いて用意する（作った状態．通しではない）"""
import os, pickle, random, sys
H = os.path.dirname(os.path.realpath(__file__)); R = os.path.dirname(os.path.dirname(os.path.dirname(H))); sys.path[:0] = [os.path.join(R, "tools"), os.path.dirname(H)]
from nesrun import Nes
import dq5, gamelib
C = os.path.join(R, ".cache", "dq5"); os.makedirs(C, exist_ok=True); n = Nes(game="dq5"); G = gamelib.game("dq5"); ROM = dq5.Rom(gamelib.rom_bytes(G)); REC = 0x7E5F00
def go(t):
    for op in t.split():
        k = 1
        if "*" in op: k, op = op.split("*")
        f = op.split(":")
        for _ in range(int(k)):
            if f[0] == "w": n.run(int(f[1]))
            else: n.hold(*f[0].split("+")); n.run(int(f[1])); n.pad = 0; n.run(int(f[2]) if len(f) > 2 else 1)
def save(k): pickle.dump(n.save_state(), open(os.path.join(C, k + ".st"), "wb"))
def load(k): n.load_state(pickle.load(open(os.path.join(C, k + ".st"), "rb"))); n.run(1)
def wr(a, *v):
    for i, x in enumerate(v): n.poke(a + i, x)
def era(k): wr(0x7E21A5, int(n.peek(0x7E21A5)[0]) & 0x7F); a = int(n.peek(0x7E2198)[0]); b = int(n.peek(0x7E2190)[0]); wr(0x7E2198, a | 0x40 if k else a & ~0x40); wr(0x7E2190, (b & ~0x73) | (0x41 | 0x20 * (k == 2) if k else 2)); wr(0x7E1948, k)
def mem(k, ident, lv, hp, mp, st, ex, items, eq, name=0, nx=None, bad=0):
    L = ROM_LEARN(ident); bits = 0
    for q in L[0]:
        if q[0] <= lv: bits |= q[1] | (q[2] | q[3] << 8) << 8
    nx = nx or ex + 3000; w = lambda v: [v & 255, v >> 8]
    b = [ident, 0x80 | name | bad] + w(hp[0]) + w(mp[0]) + list(st) + [ex & 255, ex >> 8 & 255, ex >> 16] + w(hp[1]) + w(mp[1]) + [lv, 99] + w(eq) + (items + [255] * 12)[:12] + [0] + [bits >> 8 * i & 255 for i in range(3)] + [nx & 255, nx >> 8 & 255, nx >> 16, 0]; assert len(b) == 42; wr(0x7E2040 + 42 * k, *b)
def ROM_LEARN(ident):
    d = ROM.d; p = dq5.off(0x23B819); E = []
    for i in range(54): c = d[p]; E.append([d[p + 1 + 4 * j:p + 5 + 4 * j] for j in range(c)]); p += 1 + 4 * c
    i = (ident & 63) + 12 if ident & 128 else ident & 63; return [E[i]]
def party(L, order=None):
    for k, m in enumerate(L): mem(k, *m)
    c = len(L); wr(0x7E201D, c, min(c, 3), min(c, 3)); wr(0x7E2020, *[(order or list(range(c)))[i] if i < c else 0 for i in range(8)])
def warp(a, f, x, y, dx=1, dy=1, w=200):
    for k in ("up", "left", "right", "down"):
        wr(REC, 0, 0, 254, 254, 1, 0x80, a, f, x, y, dx, dy); wr(0x7E183D, 1); wr(0x7E183A, REC & 255, REC >> 8 & 255, REC >> 16); n.hold(k); n.run(14); n.pad = 0; n.run(w); q = n.peek(0x7E00BC, 2)
        if (int(q[0]), int(q[1])) == (a, f): return True
def out(a, f, x, y, k="down"):
    warp(a, f, x, y)
    for _ in range(6):
        go(k + ":40:60")
        if not n.peek(0x7E00BE)[0] & 0x80: go("w:200"); return True
def fight(seed=1, steps=400):
    random.seed(seed)
    for _ in range(steps):
        go(random.choice(("left", "right", "up", "down")) + ":16:2")
        if n.peek(0x7E1944)[0] == 82: go("w:260"); return True
KID = [(0, 6, (31, 44), (12, 15), (14, 18, 12, 16, 14), 420, [9, 70, 117, 161, 161, 168], 0b111), (4, 5, (22, 28), (17, 20), (20, 12, 9, 22, 20), 300, [28, 72, 134, 161], 0b111)]
MID = [(0, 21, (138, 171), (52, 88), (52, 88, 60, 61, 45), 30200, [24, 81, 117, 138, 161, 161, 163, 168, 200, 27], 0b1111), (0x81, 19, (160, 184), (0, 0), (60, 92, 50, 20, 30), 21000, [50, 75], 0b11, 0), (0x87, 18, (61, 142), (40, 71), (48, 74, 70, 44, 31), 19000, [12, 80, 120, 138, 161], 0b1111, 0), (3, 16, (98, 104), (70, 92), (66, 40, 36, 80, 77), 15000, [29, 73, 140, 162], 0b111),
       (0x82, 17, (70, 88), (44, 50), (70, 38, 44, 40, 66), 16000, [48, 134], 0b11, 1), (0x85, 16, (52, 76), (60, 84), (60, 20, 22, 50, 40), 14000, [115], 0), (0x9C, 9, (188, 210), (0, 0), (20, 110, 90, 10, 20), 12000, [55], 1), (0x88, 12, (0, 72), (12, 20), (30, 44, 30, 18, 25), 9000, [2, 72], 0b11)]
LATE = [(0, 38, (366, 402), (210, 244), (112, 171, 120, 140, 90), 420000, [21, 97, 134, 151, 172, 172, 203, 204], 0b1111), (1, 34, (244, 312), (150, 188), (90, 130, 92, 92, 100), 260000, [27, 95, 130, 149, 166], 0b1111), (2, 34, (101, 208), (188, 262), (140, 60, 60, 150, 180), 260000, [38, 110, 153, 169], 0b111), (0xA4, 24, (330, 380), (120, 160), (66, 160, 130, 80, 60), 300000, [161, 167], 0, 0),
        (0x94, 26, (210, 288), (300, 340), (50, 90, 88, 99, 50), 310000, [], 0), (7, 30, (160, 201), (200, 230), (90, 44, 50, 130, 120), 210000, [108], 1), (0xA5, 12, (400, 400), (0, 0), (90, 150, 180, 5, 10), 90000, [58], 1, 1), (0x8F, 6, (7, 7), (90, 90), (240, 20, 255, 50, 90), 80000, [], 0)]
FLAGS = bytes.fromhex("0930080280000000400000000000a4000000000100008000")
def base(e, P, rura=0, bag=()):
    load("s1"); wr(0x7E2190, *FLAGS); era(e); party(P); wr(0x7E2030, rura & 255, rura >> 8, 0); wr(0x7E2019, *[(0, 612, 14250, 83000)[e + 1] >> 8 * i & 255 for i in range(3)]); wr(0x7E075E, 40, 0)
    for i, v in bag: wr(0x7E2250 + i, v)
def chests(*L):
    for i in L: a = 0x7E2210 + (i >> 3); wr(a, int(n.peek(a)[0]) | 0x80 >> (i & 7))
if __name__ == "__main__":
    if not os.path.exists(os.path.join(C, "s1.st")) or "all" in sys.argv:
        go("w:300 w:300 start:5:100 4*a:5:120 a:5:200 2*a:5:30 start:5:40 a:5:60 12*a:5:120 320*a:5:55 w:30 2*down:16:20 3*left:16:20 4*down:16:20 2*down:16:20 2*down:16:60"); save("s1")
    BM = ((161, 12), (162, 5), (163, 3), (181, 7), (186, 1), (184, 1), (12, 1), (81, 2), (179, 1))
    base(0, KID); print(warp(4, 5, 22, 12)); save("k_cave"); base(0, KID); print(out(4, 0, 0x1B, 0x48)); save("k_world")
    base(1, MID, 0b0001111011110111, BM); print(warp(25, 0, 0x1C, 0x3C)); save("m_town"); base(1, MID, 0b0001111011110111, BM); print(warp(12, 1, 22, 58)); chests(38, 39); save("m_cave"); print(fight(3)); save("m_fight")
    base(1, MID, 0b0001111011110111, BM); print(out(2, 0, 0x1D, 0x50)); save("m_world"); wr(0x7E075E, 0x40, 1); go("w:10"); save("m_night")
    BL = BM + ((158, 1), (159, 1), (160, 1), (207, 1), (206, 1), (42, 1), (185, 1), (205, 1)); base(2, LATE, 0xFFFE, BL); print(warp(50, 4, 40, 60)); save("l_tower"); print(fight(5)); save("l_fight"); base(2, LATE, 0xFFFE, BL); print(warp(28, 0, 0x20, 0x48)); save("l_town"); base(2, LATE, 0xFFFE, BL); print(out(24, 0, 0x1E, 0x5A)); save("l_world")
