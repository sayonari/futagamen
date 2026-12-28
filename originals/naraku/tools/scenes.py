"""舞台の書き割り．画布は 256x152（上 104＝遠見，下 48＝せりのある前場）．色は NES の色番号"""
from gfx import *
LIFT = (32, 104, 176)            # せりの左端（幅 48）
RD, CR = 0x16, 0x37


def clouds(A, c, o, items):
    """すやり霞：丸い端の横長の雲"""
    m = np.zeros((A.h, A.w), bool)
    for x, y, w, h in items: m |= A.R(x + h / 2, y, w - h, h) | A.E(x + h / 2, y + h / 2 - .5, h / 2) | A.E(x + w - h / 2, y + h / 2 - .5, h / 2)
    A.f(m, c, o); return m


def pine(A, x, y, pads, trunk, leaf, top, o=K, tk=0x07):
    """芝居の松：段になった葉のかたまり．pads=[(dx,dy,rx)]，trunk=幹の点"""
    m = A.L(bez([(x + a, y + b) for a, b in trunk], 8), 8, 4); A.f(m, tk, o)
    for dx, dy, rx in pads:
        ry = rx * .42; cx, cy = x + dx, y + dy; m = np.zeros((A.h, A.w), bool); n = max(3, int(rx / 5))
        for k in range(n): a = -rx + rx * 2 * (k + .5) / n; m |= A.E(cx + a, cy - ry * .35 * (1 - (a / rx) ** 2) * 2, rx / n * 1.35, ry * .9)
        m &= A.Y <= cy + 1; A.f(m, leaf, o)
        for k in range(int(rx * 2 / 5)): px = cx - rx + 4 + k * 5; A.a[m & A.L([(px, cy - 1), (px + 1.5, cy - 5)], 1)] = o
        if top is not None: up = m & ~np.roll(m, 4, 0); A.a[up] = top; e = m & np.roll(up, 1, 0) & ~up; A.a[e & (A.X % 3 > 0)] = top


def roof(A, x, y, w, h, c, o, top=None, over=5):
    m = A.P([(x - over, y + h), (x + 3, y), (x + w - 3, y), (x + w + over, y + h)]); A.f(m, c, o)
    for k in range(int(x) - over, int(x + w) + over, 4): A.a[m & (A.X == k) & (A.Y > y + 1)] = o
    if top is not None: n = m & (A.Y < y + h * .55 + ((A.X // 3) % 2)); A.f(n, top)
    A.a[A.R(x - over, y + h, w + 2 * over, 1)] = o


def lattice(A, x, y, w, h, c, bar, u=4): m = A.R(x, y, w, h); A.f(m, c, bar); A.shima(m, bar, u); A.shima(m, bar, u * 2, vert=False)


def lantern(A, x, y, c1, c2, o=K, h=14, w=10):
    A.f(A.E(x, y + h / 2, w / 2, h / 2), c1, o); m = A.E(x, y + h / 2, w / 2, h / 2)
    A.shima(m, o, 4, vert=False); A.a[m & (np.abs(A.X - x) < 1.6) & (np.abs(A.Y - y - h / 2) < h * .28)] = c2; A.f(A.R(x - 2, y - 2, 5, 2) | A.R(x - 2, y + h - 1, 5, 2), o)


def stonelan(A, x, y, st, li, o=K, top=None):
    """石灯籠（底が y）"""
    A.f(A.R(x - 3, y - 18, 7, 18) | A.R(x - 7, y - 4, 15, 4), st, o); A.f(A.R(x - 6, y - 22, 13, 4), st, o); A.f(A.R(x - 5, y - 31, 11, 9), st, o); A.f(A.R(x - 2, y - 30, 5, 7), li, o)
    A.f(A.P([(x - 10, y - 31), (x - 4, y - 38), (x + 5, y - 38), (x + 11, y - 31)]), top or st, o); A.f(A.E(x, y - 40, 2.5, 3), st, o)


def snowdots(A, m, c, seed, n):
    """ちらちら：8 画素の升にそろえて，何もない所にだけ"""
    r = np.random.default_rng(seed); k = 0
    while k < n:
        x, y = int(r.integers(0, 32)) * 8, int(r.integers(0, 13)) * 8; q = r.random(); v = A.a[y:y + 8, x:x + 8]
        k += 1
        if not (v == v[0, 0]).all() or not m[y, x]: continue
        x += 3 if q < .3 else 5; y += 4 if q < .3 else 2
        if q < .3: A.a[A.L([(x - 1, y), (x + 1, y)], 1) & m] = c; A.a[A.L([(x, y - 1), (x, y + 1)], 1) & m] = c
        else: A.a[m & (A.X == x) & (A.Y == y)] = c


def zone(A, rows, cmap):
    """せりの後ろ：8 画素ごとに同じ絵をくり返す決まり"""
    z = np.array([[cmap[c] for c in r] for r in rows], np.uint8); assert z.shape == (48, 8), z.shape
    for x in LIFT: A.a[104:152, x:x + 48] = np.tile(z, (1, 6))


# ---------------------------------------------------------------- 一「雪の辻」
S1P = [[0x01, K, RD, CR], [0x01, K, 0x21, 0x20], [0x01, 0x0C, 0x11, 0x31], [0x01, K, 0x17, 0x31]]
def sky1(A):
    A.bokashi(A.R(0, 0, 256, 40), K, 0, 34); m = A.a == 0x01; return m
def snowzone():
    z = ["LLLLLLLL"] * 48
    for y, r in ((8, "KKLLLLLL"), (9, "LLKKLLKK"), (10, "LLLLKKLL"), (12, "LLNLLLNL"), (14, "NLLLNLLL"), (16, "LLNLLLLL"), (28, "LLKKLLLL"), (29, "KKLLKKKK"), (31, "LNLLLNLL"), (33, "LLLNLLLL"), (40, "NLNLNLNL"), (42, "LNLNLNLN"), (43, "NLNLNLNL"), (45, "LNLNLNLN"), (46, "NNNLNNNL"), (47, "NLNNNLNN")): z[y] = r
    return z
def drift(A, no):
    """雪の起伏：墨の線と藍の影"""
    for p in ([(-4, 114), (14, 108), (30, 113)], [(150, 110), (164, 106), (176, 111)], [(224, 116), (240, 109), (258, 114)], [(78, 112), (92, 107), (104, 112)], [(-4, 136), (12, 130), (30, 137)], [(222, 138), (244, 131), (258, 136)]):
        b = bez(p, 8); A.a[A.L(b, 1.2) & ~no] = K; m = np.zeros((A.h, A.w), bool)
        for d in range(1, 5): m |= A.L([(x, y + d) for x, y in b], 1)
        A.dith(m & ~no & (A.a == 0x31), 0x01, .3)
def house(A, x, y, hi=0):
    """町家 40x40（下端 y）．同じ物を 8 の倍数の位置に"""
    A.f(A.R(x, y - 24, 40, 24), K); A.f(A.R(x, y - 17, 40, 17), CR); A.a[A.R(x, y - 24, 40, 5)] = RD; A.a[A.R(x, y - 19, 40, 2)] = K
    A.shima(A.R(x, y - 17, 40, 17), K, 4); A.a[A.R(x, y - 9, 40, 1)] = K
    if hi: A.a[A.R(x + 16, y - 16, 8, 16)] = RD; A.a[A.R(x + 16, y - 16, 8, 1)] = K; A.a[A.R(x + 16, y - 16, 1, 16)] = K; A.a[A.R(x + 19, y - 12, 3, 5)] = CR
    A.a[A.R(x, y - 24, 1, 24) | A.R(x + 39, y - 24, 1, 24)] = K
    m = A.P([(x - 5, y - 25), (x + 4, y - 40), (x + 36, y - 40), (x + 45, y - 25)]); A.f(m, 0x21, K); A.a[m & (A.X % 4 == 0)] = K; A.f(m & (A.Y < y - 32 + (A.X // 4 % 2)), 0x20); A.a[A.R(x - 5, y - 25, 50, 1)] = K
def s1a():
    A = Art(256, 152, 0x01); sky1(A)
    A.f(A.E(183.5, 23.5, 15.5), 0x31)
    for x, y, w in ((112, 32, 56), (88, 40, 48), (128, 48, 72)): A.a[A.R(x + 2, y + 1, w - 4, 6) | A.R(x, y + 3, w, 2)] = 0x11
    A.f(A.P([(56, 80), (104, 48), (120, 56), (144, 46), (200, 80)]), 0x0C); A.f(A.P([(84, 62), (104, 48), (120, 56), (144, 46), (168, 61), (156, 60), (146, 66), (136, 58), (120, 68), (112, 58), (100, 64), (94, 58)]), 0x31)
    house(A, 72, 104); house(A, 168, 104); house(A, 120, 104, 1)
    # 右の鳥居
    A.f(A.R(228, 40, 7, 112), RD, K); A.a[A.R(229, 42, 1, 62)] = CR; A.f(A.R(227, 104, 9, 48), K); A.a[A.R(229, 104, 1, 44)] = 0x17
    A.f(A.P([(206, 32), (232, 36), (264, 33), (264, 42), (206, 41)]), RD, K); A.f(A.R(208, 52, 60, 6), RD, K); A.f(A.R(242, 42, 11, 12), CR, K); A.f(A.R(245, 45, 5, 6), K)
    A.f(A.P([(203, 33), (232, 37), (264, 33), (264, 27), (232, 32), (206, 26)]), 0x20)
    # 左の松：同じ形の葉を 8 の倍数ずつずらして
    pads = ((8, 32), (32, 56), (-8, 56), (16, 88)); A.f(A.L(bez([(10, 152), (14, 110), (20, 80), (12, 50), (18, 30)], 8), 9, 5), K)
    for x, y in pads:
        m = np.zeros((A.h, A.w), bool)
        for k in range(5): m |= A.E(x - 22 + k * 11, y - 7 * (1 - ((k - 2) / 2.) ** 2) * .8, 8.5, 9)
        m &= A.Y <= y + 2; A.f(m, K); up = m & ~np.roll(m, 5, 0); A.dith(m & (A.Y > y - 7), 0x21, .45); A.a[up] = 0x20; A.a[A.grow(m) & ~m] = K
    # 雪の地面
    g = A.C([(-20, 160), (-20, 102), (40, 100), (90, 103), (150, 103), (200, 102), (280, 98), (280, 160)]); t = A.R(226, 0, 11, 152); A.f(g & ~t & (A.Y > 90), 0x31, K); A.f(A.R(0, 104, 256, 48) & ~t, 0x31); drift(A, t)
    A.f(A.E(231, 151, 10, 5), 0x31, K); stonelan(A, 92, 150, 0x17, 0x31, K, 0x31)
    A.f(A.R(163, 116, 3, 34), 0x17, K); A.f(A.R(155, 112, 20, 9), 0x17, K); A.f(A.R(155, 109, 20, 3), 0x31, K); A.a[A.L([(158, 116), (170, 116)], 1.4)] = 0x31
    snowdots(A, (A.Y > 32) & (A.Y < 80) & (A.a == 0x01), 0x20, 3, 90); zone(A, snowzone(), {"L": 0x31, "K": K, "N": 0x01}); return A
def s1b():
    A = Art(256, 152, 0x01); sky1(A)
    for x in (16, 240):         # 雪の杉
        for k in range(4): y = 40 + k * 16; A.f(A.P([(x, y - 22), (x + 28, y + 8), (x - 28, y + 8)]), K); A.f(A.P([(x, y - 22), (x + 13, y - 8), (x + 4, y - 11), (x - 3, y - 6), (x - 13, y - 7)]), 0x20)
    A.f(A.R(56, 48, 144, 56), RD, K); A.f(A.R(48, 96, 160, 8), CR, K); A.a[A.R(48, 96, 160, 8) & (A.X % 8 == 0)] = K; A.a[A.R(48, 96, 160, 1)] = K
    for x in (64, 168): A.a[A.R(x - 1, 63, 26, 33)] = K; A.a[A.R(x, 64, 24, 32)] = CR; A.a[A.R(x, 64, 24, 32) & ((A.X % 4 == 0) | (A.Y % 8 == 0))] = K
    A.a[A.R(103, 56, 50, 40)] = K; A.a[A.R(104, 64, 48, 16)] = CR; A.a[A.R(104, 64, 48, 16) & (A.X % 4 == 0)] = K; A.a[A.R(104, 81, 48, 15)] = RD; A.a[A.R(104, 64, 48, 32) & ((A.X == 128) | (A.X == 104))] = K
    for x in (56, 96, 152, 192): A.a[A.R(x, 56, 8, 40)] = RD; A.a[A.R(x, 56, 1, 40) | A.R(x + 7, 56, 1, 40)] = K; A.a[A.R(x + 2, 56, 1, 40)] = CR
    A.a[A.R(48, 48, 160, 8)] = CR; A.uroko(A.R(48, 49, 160, 6), RD, 8); A.a[A.R(48, 48, 160, 1) | A.R(48, 55, 160, 1)] = K
    m = A.C([(20, 47), (40, 38), (60, 14), (100, 5), (156, 5), (196, 14), (216, 38), (236, 47)], 8) & (A.Y < 48); A.f(m, 0x21, K); A.a[m & (A.X % 8 == 0)] = K; A.a[A.R(24, 47, 208, 1)] = K
    n = m & (A.Y < 27 + 4 * np.sin(A.X * math.pi / 16) + np.maximum(0, np.abs(A.X - 128) - 60) * .2); A.f(n, 0x20); A.a[np.roll(n, 1, 0) & ~n & m] = K
    A.f(A.E(128, 63, 8, 6.5), CR, K); A.a[A.L([(122, 66), (134, 66)], 1.4)] = K
    for k in range(3): A.f(A.E(128, 72 + k * 8, 4, 4), RD if k % 2 else CR, K)
    A.f(A.R(0, 104, 256, 48), 0x31); drift(A, A.R(80, 104, 96, 14)); A.f(A.R(88, 104, 80, 5), 0x17, K); A.f(A.R(84, 109, 88, 6), 0x17, K)
    stonelan(A, 92, 150, 0x17, 0x31, K, 0x31); stonelan(A, 164, 150, 0x17, 0x31, K, 0x31)
    for x in (6, 238): A.f(A.R(x, 122, 14, 28), 0x17, K); A.f(A.R(x + 3, 126, 8, 18), 0x31, K); A.f(A.R(x - 2, 118, 18, 4), 0x31, K); A.shima(A.R(x + 3, 126, 8, 18), K, 3, vert=False)
    snowdots(A, (A.Y > 32) & (A.Y < 80) & (A.a == 0x01), 0x20, 5, 90); zone(A, snowzone(), {"L": 0x31, "K": K, "N": 0x01}); return A


# ---------------------------------------------------------------- 二「渦潮の鐘」
S2P = [[0x0C, K, RD, CR], [0x0C, K, 0x1C, 0x20], [0x0C, K, 0x2C, CR], [0x0C, K, 0x17, 0x2C]]
def claw(A, x, y, s, body=0x1C, foam=0x20):
    """砕ける大波（右から左へ巻く）．(x,y)=根元"""
    p = lambda L: [(x + a * s, y + b * s) for a, b in L]
    m = A.C(p([(-46, 0), (-30, -26), (-4, -52), (26, -62), (52, -54), (62, -38), (50, -44), (34, -42), (24, -30), (30, -16), (48, -6), (60, 0)]), 8) & (A.Y < y); A.f(m, body, K)
    for k in range(4): A.a[m & A.B(p([(-34 + k * 12, 0), (-18 + k * 11, -24 - k * 3), (6 + k * 8, -44 + k * 3), (24 + k * 6, -50 + k * 6)]), 1.8)] = foam
    for (a, b, r) in ((62, -38, 5), (56, -47, 5), (46, -54, 5), (34, -60, 5), (50, -38, 4), (40, -36, 4), (22, -62, 4), (30, -30, 3.4)): A.f(A.E(x + a * s, y + b * s, r * s), foam, K)
    for (a, b) in ((70, -30), (66, -52), (74, -44), (52, -66), (40, -70)): A.a[A.E(x + a * s, y + b * s, 1.6)] = foam
def sea2(f): # 前場：波板（8 画素のくり返し，2 コマ）
    a = "........", "LLLLLLLL"; z = ["........"] * 48
    W1 = ["...KK...", "..KLLK..", ".KLLLLK.", "KLLKKLLK", "LLKBBKLL", "LKBBBBKL", "KBBBBBBK", "BBBBBBBB"]
    for j, y in enumerate((8, 24, 40)):
        for k in range(8):
            r = W1[k]; q = (f * 4 + j * 4) % 8; z[y + k] = r[q:] + r[:q]
        for k in range(8, 16):
            if y + k < 48: z[y + k] = [["BBBBBBBB", "BBLBBBLB", "BBBBBBBB", "LBBBLBBB"], ["LBLBLBLB", "BLBLBLBL", "LBLBLBLB", "BBLBBBLB"], ["LBLBLBLB"] * 4][j][k % 4]
    return z
def wavezone(A, f):
    z = sea2(f); q = np.array([[{"L": 0x2C, "K": K, "B": 0x17 if 0 else 0x0C, ".": 0x0C}[c] for c in r] for r in z], np.uint8); A.a[104:152] = np.tile(q, (1, 32)); return A
def s2(f, back):
    A = Art(256, 152, 0x0C)
    if not back:
        A.bokashi(A.R(0, 0, 256, 40), K, 0, 30)
        A.f(A.E(63.5, 31.5, 15.5), CR); A.a[A.R(40, 32, 48, 3) | A.R(40, 40, 48, 2)] = 0x0C
        for x, y, w in ((96, 16, 56), (112, 24, 72), (0, 48, 40)): A.a[A.R(x + 2, y + 1, w - 4, 5) | A.R(x, y + 3, w, 1)] = 0x1C
        # 帆かけ船
        x = 144; A.f(A.C([(x - 34, 84), (x + 40, 84), (x + 46, 74), (x + 34, 98), (x - 26, 98)], 4), RD, K); A.a[A.L([(x - 28, 89), (x + 38, 89)], 1.6)] = CR
        A.f(A.R(x - 1, 30, 4, 56), K); m = A.C([(x - 26, 38), (x + 26, 38), (x + 30, 56), (x + 26, 74), (x - 26, 74), (x - 20, 56)], 6); A.f(m, CR, K); A.a[m & (A.X % 16 < 5)] = RD; A.a[m & (A.Y % 16 == 0)] = K
        A.f(A.P([(x + 2, 24), (x + 22, 28), (x + 2, 32)]), RD, K)
        claw(A, 36, 105, 1.); m = A.R(0, 88, 256, 16) & (A.a == 0x0C); 
        claw(A, 222, 105, .8)
        for y in (92, 100):
            for x in range(-16, 256, 16): b = A.E(x + (8 if y == 100 else 0) + 7.5, y + 8, 9, 8) & (A.Y < 104); A.f(b, 0x1C, 0x20)
    else:       # 海の底：沈んだ龍宮
        A.bokashi(A.R(0, 0, 256, 104), 0x1C, 0, 30)
        for x in (24, 200):
            A.f(A.R(x, 48, 32, 56), RD, K); A.a[A.R(x + 2, 48, 2, 56) | A.R(x + 28, 48, 2, 56)] = CR; A.f(A.R(x + 9, 64, 15, 40), K); A.f(A.E(x + 16, 64, 7, 8), K); 
            for k in (0, 16): A.f(A.P([(x - 12 + k / 4, 48 - k * 1.2), (x + 44 - k / 4, 48 - k * 1.2), (x + 34 - k / 4, 38 - k * 1.2), (x - 2 + k / 4, 38 - k * 1.2)]), 0x2C, K)
        # つりがね
        A.f(A.C([(100, 98), (104, 60), (112, 40), (128, 34), (144, 40), (152, 60), (156, 98)], 8), CR, K, 2); A.f(A.E(128, 32, 7, 6), K); A.a[A.E(128, 32, 3, 2.4)] = 0x0C; b = A.C([(100, 98), (104, 60), (112, 40), (128, 34), (144, 40), (152, 60), (156, 98)], 8)
        for y in (56, 60, 84, 88): A.a[b & (A.Y == y)] = K
        A.dots(b & A.R(104, 40, 48, 16), 0x2C, 8, 2); A.f(A.E(128, 74, 8, 8), 0x2C, K); A.a[b & (A.X < 112) & (A.Y > 60) & (A.Y < 84) & (A.X % 2 == 0)] = 0x2C
        for x, h in ((72, 40), (80, 56), (88, 32), (168, 48), (176, 64), (184, 36), (8, 48), (240, 56)):      # 昆布
            pts = [(x + 4 * math.sin(k * .9 + (1.2 if f else 0)), 104 - k * 8) for k in range(h // 8 + 1)]; A.f(A.L(pts, 5, 2), 0x1C, K)
        for x, y in ((64, 24), (180, 20), (232, 30)): m = A.E(x, y, 7, 4) | A.P([(x + 5, y), (x + 13, y - 5), (x + 13, y + 5)]); A.f(m, 0x20, K); A.a[(A.X == x - 4) & (A.Y == y - 1)] = K
        for x, y in ((100, 16), (152, 24), (216, 12), (48, 8)): A.f(A.E(x + 3.5, y + 3.5, 3.5), 0x1C, 0x20)
    return wavezone(A, f)
def s2a(): return [s2(0, 0)]
def s2b(): return [s2(0, 1)]


# ---------------------------------------------------------------- 三「狐の嫁入り」
S3P = [[0x0F, K, RD, CR], [0x0F, 0x04, 0x14, 0x34], [0x0F, 0x07, 0x27, CR], [0x0F, 0x07, 0x17, 0x27]]
def field3(A):
    z = ["........"] * 48; G_ = ["G.......", "GG...G..", ".G..GG..", ".GG.G...", "..GGG..G", "G.GGG.GG", "GGGGGGG.", "GGGGGGGG"]
    for k in range(8): z[16 + k] = G_[k]; z[36 + k] = G_[k]
    for y in list(range(24, 36)) + list(range(44, 48)): z[y] = "GGGGGGGG" if y % 3 else "GG.GGG.G"
    q = np.array([[{"G": 0x07, ".": 0x0F}[c] for c in r] for r in z], np.uint8); A.a[104:152] = np.tile(q, (1, 32)); z2 = z
    for x in LIFT: pass
def bigfoxgate(A, x):
    """朱の鳥居．後ろの丘を黒く抜いて際立たせる"""
    for u in (80, 160): A.a[A.R(u, 32, 16, 72)] = K
    A.a[A.R(96, 48, 64, 32)] = K
    for dx in (0, 72): A.f(A.R(x + dx, 40, 8, 64), RD, K); A.a[A.R(x + dx + 1, 42, 1, 60)] = CR
    A.f(A.P([(x - 16, 24), (x + 40, 30), (x + 96, 24), (x + 96, 34), (x + 40, 38), (x - 16, 34)]), RD, K); A.f(A.R(x - 8, 48, 96, 7), RD, K); A.f(A.R(x + 32, 36, 16, 14), CR, RD); A.a[A.R(x + 38, 39, 4, 8)] = K
def lampost(A, x, y, c1, c2, o):
    m = A.E(x + 7.5, y + 8, 6.6, 8); A.f(m, c1, o); A.a[m & ((A.Y - y) % 4 == 3)] = o; A.a[m & (np.abs(A.X - x - 7.5) < 2.2) & (np.abs(A.Y - y - 8) < 4)] = c2; A.a[A.R(x + 4, y - 1, 8, 1) | A.R(x + 4, y + 16, 8, 1)] = o
def s3a():
    A = Art(256, 152, 0x0F)
    A.f(A.E(47.5, 31.5, 15.5), 0x34); A.f(A.E(55, 27, 13), 0x0F)
    for k, (x, r) in enumerate(((0, 40), (64, 32), (128, 40), (192, 34), (256, 40))): A.f(A.E(x, 104, r + 14, r) & (A.Y < 104), 0x04)
    for x in range(0, 256, 16): A.a[A.L([(x + 3, 104), (x + 6, 84), (x + 12, 78)], 1.2)] = 0x14; A.a[A.L([(x + 12, 78), (x + 15, 81)], 2.4)] = 0x34; A.a[A.L([(x + 10, 104), (x + 11, 92)], 1.2)] = 0x14
    for x in range(8, 256, 16):      # 丘を行く嫁入りの行列（小さな狐の影と提灯）
        A.pat(["..#..#..", "..####..", "..####..", ".#####..", ".#####.o", ".#####.o", "######..", "##..##.."], x, 72 + int(6 * math.sin(x / 20.)) // 8 * 8 + 8, {"#": 0x34, "o": 0x34})
    bigfoxgate(A, 88)
    for x in (16, 48, 192, 224): lampost(A, x, 48, 0x27, CR, 0x07); A.a[A.R(x + 7, 65, 2, 39)] = 0x04
    A.a[A.R(0, 47, 88, 1) | A.R(176, 47, 80, 1)] = 0x07
    for x in (104, 120, 136): lampost(A, x, 64, RD, CR, K)
    snowdots(A, (A.Y < 40) & (A.a == 0x0F), 0x34, 9, 60); field3(A)
    for x in (14, 92, 164, 242): stonelan(A, x, 150, 0x17, 0x27, 0x07)
    return A
def s3b():
    A = Art(256, 152, 0x0F)       # 金屏風と御簾の座敷
    A.a[A.R(0, 0, 256, 16)] = 0x04; A.uroko(A.R(0, 8, 256, 8), 0x14, 8); A.a[A.R(0, 16, 256, 2)] = 0x34
    for i in range(6):
        x = 16 + i * 40; m = A.R(x, 32, 39, 72); A.f(m, 0x27, 0x07); A.a[A.R(x, 32, 39, 3) | A.R(x, 101, 39, 3) | A.R(x, 32, 2, 72) | A.R(x + 37, 32, 2, 72)] = 0x07
        if x + 40 > 256: A.a[:, 256:] = 0
    for i in range(6):            # 屏風の絵：一つおきに 狐 と 月とすすき
        x = 16 + i * 40
        if i % 2 == 0:
            m = A.C([(x + 8, 96), (x + 10, 76), (x + 18, 66), (x + 16, 54), (x + 20, 48), (x + 24, 54), (x + 30, 50), (x + 30, 62), (x + 26, 70), (x + 30, 96)], 6); A.f(m, CR, 0x07); t = A.C([(x + 26, 95), (x + 34, 84), (x + 31, 66), (x + 36, 74), (x + 37, 92)], 6) & A.R(x, 32, 37, 70); A.f(t, CR, 0x07); A.a[A.L([(x + 20, 58), (x + 23, 59)], 1.4)] = 0x07; A.a[A.L([(x + 27, 59), (x + 29, 58)], 1.4)] = 0x07
        else:
            A.f(A.E(x + 20, 54, 9), CR, 0x07)
            for k in range(4): A.a[A.B([(x + 6 + k * 7, 100), (x + 9 + k * 7, 80), (x + 16 + k * 5, 70)], 1.3) & A.R(x + 3, 32, 33, 69)] = 0x07; A.a[A.L([(x + 16 + k * 5, 70), (x + 20 + k * 5, 74)], 2.4) & A.R(x + 3, 32, 33, 69)] = CR
    for x in range(8, 256, 32): lampost(A, x, 16, RD, CR, K)
    field3(A); q = A.R(0, 104, 256, 48)
    for y in range(48):
        A.a[104 + y] = np.where(np.arange(256) % 8 < 1, 0x0F, 0x07) if y % 16 else 0x17
        if y % 16 == 1: A.a[104 + y] = 0x0F
    return A


# ---------------------------------------------------------------- 四「からくり城」
S4P = [[0x07, K, RD, CR], [0x07, K, 0x17, 0x27], [0x07, K, 0x00, 0x10], [0x07, K, 0x17, CR]]
def cog(A, x, y, r, n, c, o, a0=0., hub=None, nub=None):
    m = A.E(x, y, r)
    for k in range(n): a = a0 + k * 2 * math.pi / n; m |= A.L([(x, y), (x + (r + 4.6) * math.cos(a), y + (r + 4.6) * math.sin(a))], max(4, r * .34))
    A.f(m, c, o); A.f(A.E(x, y, r * .72), o if hub is None else hub, o); 
    for k in range(3): a = a0 + k * math.pi / 3; A.a[A.L([(x - r * .74 * math.cos(a), y - r * .74 * math.sin(a)), (x + r * .74 * math.cos(a), y + r * .74 * math.sin(a))], max(2.4, r * .16))] = c
    A.f(A.E(x, y, r * .24), nub or (0x27 if c != 0x27 else CR), o)
def zone4(A):
    z = ["TTTTTTTT", "TTTTTTTT", "KKKKKKKK", ".......K", "K.......", "........"]; z = z + ["........"] * 9 + ["KKKKKKKK"] + ["TTTTTTTT", "TTTTTTTT", "KKKKKKKK"] + ["........"] * 12 + ["KKKKKKKK"] + ["TTTTTTTT", "TTTTTTTT", "KKKKKKKK"] + ["........"] * 12 + ["KKKKKKKK"]
    q = np.array([[{"T": 0x17, ".": 0x07, "K": K}[c] for c in r] for r in z], np.uint8); A.a[104:152] = np.tile(q, (1, 32))
def s4a():
    A = Art(256, 152, 0x07)
    for y in range(0, 104, 16): A.a[A.R(0, y, 256, 1)] = K
    for x in range(0, 256, 32): A.a[A.R(x + 15, 0, 1, 104)] = K
    cog(A, 48, 48, 30, 12, 0x17, K); cog(A, 104, 80, 18, 8, 0x27, K, .2); cog(A, 208, 40, 24, 10, 0x17, K, .1)
    # 城の門：黒鉄
    A.f(A.R(140, 56, 56, 48), 0x00, K); A.f(A.R(148, 64, 18, 40) | A.R(170, 64, 18, 40), 0x10, K); A.dots(A.R(148, 64, 18, 40) | A.R(170, 64, 18, 40), K, 8, 1.8)
    A.f(A.P([(128, 56), (140, 40), (196, 40), (208, 56)]), 0x00, K); A.a[A.P([(128, 56), (140, 40), (196, 40), (208, 56)]) & (A.X % 8 == 0)] = K; A.f(A.E(168, 48, 7, 6), 0x10, K)
    for x in (224, 0): A.f(A.R(x, 0, 16, 104), 0x17, K); A.a[A.R(x + 3, 0, 2, 104)] = 0x27
    for x in (112, 240): A.f(A.R(x + 5, 0, 3, 34), 0x10, K); lampost(A, x, 32, RD, CR, K)
    zone4(A)
    for x, r in ((14, 10), (242, 10)): cog(A, x, 130, r, 8, 0x17, K, .2, None, CR)
    for x in (84, 156): A.f(A.R(x + 5, 130, 6, 20), 0x17, K); lampost(A, x, 112, CR, 0x17, K)
    return A
def s4b():
    A = Art(256, 152, 0x07)      # 天守の屋根の上，夕焼け雲
    for x, y, w, c in ((0, 16, 96, 0x17), (24, 24, 120, 0x17), (152, 8, 104, 0x17), (176, 32, 80, 0x17)): A.a[A.R(x + 2, y + 1, w - 4, 6) | A.R(x, y + 3, w, 2)] = c
    A.f(A.E(63.5, 47.5, 23.5), 0x27)
    # 天守
    for k, (x, y, w) in enumerate(((104, 88, 144), (120, 56, 112), (136, 24, 80))):
        A.f(A.R(x + 12, y, w - 24, 16), 0x10, K); A.a[A.R(x + 12, y, w - 24, 16) & (A.X % 8 < 3) & (A.Y > y + 5) & (A.Y < y + 13)] = K
        m = A.C([(x - 8, y), (x + 8, y - 6), (x + 20, y - 16), (x + w - 20, y - 16), (x + w - 8, y - 6), (x + w + 8, y)], 6) & (A.Y < y); A.f(m, 0x00, K); A.a[m & (A.X % 4 == 0)] = K; A.a[A.R(x - 8, y - 1, w + 16, 1)] = K
        A.f(A.P([(x + w / 2 - 18, y - 2), (x + w / 2, y - 15), (x + w / 2 + 18, y - 2)]), 0x10, K)
    for s in (-1, 1): A.f(A.C([(176 + s * 26, 8), (176 + s * 32, 2), (176 + s * 38, -4), (176 + s * 40, 4), (176 + s * 34, 9)], 4), 0x10, K)
    cog(A, 24, 92, 26, 10, 0x17, K); zone4(A)
    for x in (14, 242): cog(A, x, 130, 10, 8, 0x17, K, .2, None, CR)
    for x in (92, 164): A.f(A.R(x - 8, 112, 16, 38), 0x17, K); A.a[A.R(x - 5, 116, 10, 30)] = CR; A.a[A.R(x - 5, 116, 10, 30) & (A.Y % 6 == 0)] = K
    return A


# ---------------------------------------------------------------- 五「月の迎え舟」：512 画素つづきの夜空
S5P = [[0x02, K, RD, CR], [0x02, 0x12, 0x22, 0x32], [0x02, K, 0x22, CR], [0x02, K, 0x22, 0x32]]
def swirl(A, x, y, w, c, o, e):
    """巻き雲（8 の倍数の幅）"""
    m = A.R(x + 8, y + 4, w - 16, 12) | A.E(x + 9, y + 9.5, 8.5, 6.6) | A.E(x + w - 10, y + 9.5, 8.5, 6.6)
    for k in range(int(w // 16) - 1): m |= A.E(x + 16 + k * 16 + 4, y + 5, 9, 6)
    m &= A.Y < y + 16; A.f(m, c, o)
    for k in range(0, int(w // 16) - 1, 1): q = np.abs(np.hypot(A.X - x - 20 - k * 16, A.Y - y - 7) - 3.4) < .6; A.a[q & m & (A.Y > y + 3)] = e
def s5(back):
    A = Art(256, 152, 0x02); A.bokashi(A.R(0, 0, 256, 48), 0x12, 0, 0) if 0 else None
    if not back:
        A.f(A.E(191.5, 47.5, 39.5), CR)
        for (x, y, r) in ((176, 36, 7), (204, 60, 10), (208, 30, 5)): A.a[A.E(x, y, r, r * .8)] = 0x22
        for x, y, w in ((16, 24, 64), (96, 8, 48), (144, 64, 80), (0, 80, 96), (112, 88, 64)): swirl(A, x, y, w, 0x22, 0x12, 0x12)
        # 五重の塔の先
        for k in range(3): m = A.P([(20 - k * 0 - 24 + k * 5, 104 - k * 16), (20 + 24 - k * 5, 104 - k * 16), (20 + 14 - k * 3, 96 - k * 16), (20 - 14 + k * 3, 96 - k * 16)]); 
    else:
        for x in (32, 176):       # 月の宮
            A.f(A.R(x, 56, 48, 48), CR, K); A.a[A.R(x, 56, 48, 48) & (A.X % 16 < 4)] = RD; A.f(A.R(x + 16, 72, 16, 32) | A.E(x + 23.5, 72, 8, 8), K)
            for k in (0, 1): A.f(A.C([(x - 12 + k * 8, 56 - k * 20), (x + 4 + k * 4, 50 - k * 20), (x + 12 + k * 2, 42 - k * 20), (x + 36 - k * 2, 42 - k * 20), (x + 44 - k * 4, 50 - k * 20), (x + 60 - k * 8, 56 - k * 20)], 6), RD, K)
            A.f(A.R(x + 12, 36, 24, 8), CR, K)
        A.f(A.C([(80, 88), (100, 74), (128, 70), (156, 74), (176, 88), (176, 96), (156, 82), (128, 78), (100, 82), (80, 96)], 6), RD, K)
        for x in range(88, 172, 8): A.a[A.R(x, 66 if 100 < x < 156 else 72, 2, 10)] = K
        for x, y, w in ((88, 16, 80), (240 - 16, 72, 32), (96, 40, 64)): swirl(A, x, y, w, 0x22, 0x12, 0x12)
    snowdots(A, (A.Y < 100) & (A.a == 0x02), 0x32, 21 + back, 120)
    # 前場：雲の海
    for y, o in ((108, 0), (124, 16), (140, 0)):
        for x in range(-32 + o, 256, 32): m = A.E(x + 15.5, y + 11, 17, 11); A.f(m & (A.Y >= 104), 0x32 if y > 120 else 0x22, K); A.a[(np.abs(np.hypot(A.X - x - 15.5, A.Y - y - 9) - 5) < .7) & (A.Y >= 104) & (A.X > x + 10)] = K
    A.a[A.R(0, 148, 256, 4)] = 0x32; return A
def s5a(): return s5(0)
def s5b(): return s5(1)


# ---------------------------------------------------------------- 六「奈落の主」
S6P = [[0x06, K, RD, CR], [0x06, K, 0x16, 0x27], [0x06, K, 0x07, 0x17], [0x06, K, 0x17, CR]]
def flame(A, x, y, h, c, o, e, t=0): m = A.C([(x - 8, y), (x - 9, y - h * .4), (x - 3, y - h * .6), (x + (3 if t else -2), y - h), (x + 5, y - h * .6), (x + 9, y - h * .35), (x + 8, y)], 6); A.f(m, c, o); A.f(A.C([(x - 4, y), (x - 4, y - h * .3), (x, y - h * .5), (x + 4, y - h * .25), (x + 4, y)], 6), e)
def zone6(A):
    q = np.array([[K if (y % 16 == 0 or (x + (y // 16) * 4) % 8 == 7) else (0x06) for x in range(8)] for y in range(48)], np.uint8); A.a[104:152] = np.tile(q, (1, 32))
def s6a():
    A = Art(256, 152, 0x06)
    # 傾いた書き割り，破れた幕
    for y in range(0, 104, 8): A.a[A.R(0, y, 256, 1)] = 0x07
    for x in range(0, 256, 32): A.a[A.R(x, 0, 2, 104)] = 0x07
    for k in range(16): x = k * 16; h = [40, 56, 32, 24, 32, 16, 24, 16, 16, 24, 16, 32, 24, 40, 48, 32][k]; A.a[A.R(x, 0, 16, h)] = [K, RD, CR][k % 3]; A.a[A.P([(x, h - 1), (x + 16, h - 1), (x + (4 if k % 2 else 11), h + 8)])] = [K, RD, CR][k % 3]; A.a[A.R(x, 0, 1, h)] = K
    A.f(A.P([(72, 104), (56, 48), (112, 36), (128, 104)]), 0x17, K); A.f(A.P([(80, 104), (66, 54), (106, 45), (119, 104)]), K); 
    for k in range(4): A.a[A.L([(70 + k * 4, 60 + k * 12), (106 + k * 4, 52 + k * 12)], 2)] = 0x17
    A.f(A.C([(168, 104), (164, 76), (180, 60), (204, 60), (220, 76), (216, 104)], 6), 0x16, K); A.f(A.E(192, 82, 16, 14), K); A.a[A.E(186, 80, 4)] = 0x27; A.a[A.E(200, 80, 4)] = 0x27; A.a[A.L([(184, 90), (202, 90)], 2)] = 0x27
    for x, h in ((24, 32), (40, 44), (136, 40), (152, 28), (232, 44), (248, 30)): flame(A, x, 104, h, 0x16, K, 0x27, x % 16)
    zone6(A)
    for x in (16, 92, 164, 240): flame(A, x, 152, 34, 0x17, K, CR)
    return A
def s6b():
    A = Art(256, 152, 0x06)      # 奈落：縄と歯車の森
    for x in (0, 80, 160, 240): A.f(A.R(x, 0, 16, 104), 0x07, K); A.a[A.R(x + 3, 0, 2, 104)] = 0x17
    A.f(A.R(0, 16, 256, 10), 0x07, K)
    for x, y, r in ((48, 64, 24), (128, 48, 24), (208, 72, 24)): cog(A, x, y, r, 10, 0x17, K, .1, None, 0x07)
    for x in (32, 64, 112, 144, 192, 224):
        m = A.R(x, 0, 5, 40 + (x % 48)); A.f(m, 0x17, K); A.a[m & ((A.X + A.Y) % 4 == 0)] = K; A.f(A.R(x - 5, 40 + (x % 48), 15, 12), 0x07, K)
    for x in (0, 80, 160, 240): A.f(A.R(x + 5, 88, 6, 16), CR, K); flame(A, x + 8, 87, 15, RD, K, CR)
    zone6(A)
    for x, r in ((14, 10), (242, 10)): cog(A, x, 130, r, 8, 0x17, K, .2, None, CR)
    for x in (92, 164): A.f(A.R(x - 2, 104, 5, 20), 0x17, K); A.f(A.R(x - 8, 124, 17, 14), 0x17, K); A.a[A.R(x - 5, 127, 11, 2)] = CR
    return A


SCENES = {1: (s1a, s1b, S1P), 2: (s2a, s2b, S2P), 3: (s3a, s3b, S3P), 4: (s4a, s4b, S4P), 5: (s5a, s5b, S5P), 6: (s6a, s6b, S6P)}
HASLIFT = {1, 2, 3, 4, 6}
if __name__ == "__main__":
    import sys
    rows = []
    for n in map(int, sys.argv[2].split(",")):
        a, b, P = SCENES[n]; o = []
        for f in (a, b):
            A = f(); A = A[0] if isinstance(A, list) else A; q, at = quant(np.vstack([A.a[:104], np.full((8, 256), P[0][0], np.uint8)]), P, f.__name__); z, zt = quant(A.a[104:], P, f.__name__ + "場"); o.append(np.vstack([show(q, at, P)[:104], show(z, zt, P)])); print("   絵の種類", len({t.tobytes() for t in tiles_of(q)}), len({t.tobytes() for t in tiles_of(z)}))
        rows.append(np.hstack(o))
    save(np.vstack(rows), sys.argv[1], 2)
