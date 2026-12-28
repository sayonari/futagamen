"""8 つの空の背景．空＝織物の帯と刺繍の雲，砦＝中央の甲板，町＝流れる里．
空  512x128（上 24 行は見えない余白），砦 256x80（床は 48 行目），町 512x32．"""
import math, sys, os
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gfx import *

# ---------- 織り模様 ----------
ZIG = ["#.......", "##.....#", ".##...##", "..##.##.", "...###..", "....#..."]
ZIG2 = ["#......#", "##....##", "###..###", "########"]
DIA = ["...##...", "..####..", ".##..##.", "##.##.##", ".##..##.", "..####..", "...##...", "........"]
CROSS = ["#...#...", ".#.#....", "..#.....", ".#.#....", "#...#..."]
STITCH = ["#.#.#.#.", ".#.#.#.#"]
DASH = ["###..###"[:8]]
SNOW = ["......#..#......", ".....##..##.....", "..#..##..##..#..", ".###..#..#..###.", "..###..##..###..", "...##.####.##...", "#.....####.....#", "####.##..##.####",
        "####.##..##.####", "#.....####.....#", "...##.####.##...", "..###..##..###..", ".###..#..#..###.", "..#..##..##..#..", ".....##..##.....", "......#..#......"]
HEART = [".##..##.", "########", "########", ".######.", "..####..", "...##..."]
PINE = ["...##...", "..####..", ".#.##.#.", "#######.", "..####..", ".#.##.#.", "#######.", "...##..."]
WAVE = ["...###..", "..#...#.", "##..#..#", ".#...##.", "..###..."]
STEP = ["##......", "####....", "######..", "########"]


def cloud(cv, x, y, lobes, bottom, fill, line, shade=None, d=1, wrap=True):
    """刺繍の雲：丸の集まり＋渦巻きの糸＋下端の点線"""
    w = int(max(l[0] + l[2] for l in lobes)) + 4; h = bottom + 3
    t = Cv(w, h); m = np.zeros((h, w), bool)
    for lx, ly, r in lobes: m |= (t.X - lx) ** 2 + (t.Y - ly) ** 2 <= r * r
    m &= t.Y <= bottom; t.a[m] = fill
    if shade is not None: t.a[m & (t.Y > bottom - 3) & (t.X % 4 < 2)] = shade
    edge = np.zeros_like(m); e = ~m; edge[1:] |= m[1:] & e[:-1]; edge[:-1] |= m[:-1] & e[1:]; edge[:, 1:] |= m[:, 1:] & e[:, :-1]; edge[:, :-1] |= m[:, :-1] & e[:, 1:]; edge[-1] |= m[-1]; edge[0] |= m[0]
    for lx, ly, r in lobes:
        if r >= 7: t.spiral(lx, ly + 1, r * .62, 1.35, 1.15, line, a0=math.pi * (0 if d > 0 else 1), d=d)
    t.a[edge] = line; t.a[~m] = 0
    cv.paste_mask(t.a, m, x, y)


CL_BIG = [(12, 22, 9), (27, 14, 13), (46, 11, 11), (62, 18, 10), (74, 24, 7)]
CL_MID = [(9, 14, 8), (22, 9, 9), (36, 14, 8)]
CL_SML = [(7, 9, 6), (17, 7, 7), (26, 10, 5)]


def rose(cv, x, y, R, c1, c2, n=8, ring=None):
    """八枚花の刺繍（太陽）"""
    for k in range(n):
        a = math.pi * 2 * k / n + math.pi / n
        ux, uy = math.cos(a), math.sin(a); vx, vy = -uy, ux
        P = lambda u, v: (x + ux * u + vx * v, y + uy * u + vy * v)
        cv.poly([P(R * .12, 0), P(R * .55, -R * .24), P(R, 0)], c1); cv.poly([P(R * .12, 0), P(R * .55, R * .24), P(R, 0)], c2)


def ridge(cv, base, peaks, fill, line=None, pat=None, pc=None, cap=None, bottom=None):
    """peaks=[(x,高さ,半幅)] の三角の山なみ．横につながる"""
    m = np.zeros((cv.h, cv.w), bool); bottom = bottom or cv.h
    for px, hh, hw in peaks:
        for o in (-cv.w, 0, cv.w):
            m1 = (cv.Y >= base - hh + np.abs(cv.X - px - o) * hh / hw) & (cv.Y < bottom); m |= m1
    cv.a[m] = fill
    if pat is not None:
        for px, hh, hw in peaks:
            for o in (-cv.w, 0, cv.w):
                q = cv.Y - (base - hh) - np.abs(cv.X - px - o) * hh / hw
                own = (q >= 0) & (cv.Y < bottom)
                for k0, k1, cc in pat: cv.a[own & (q >= k0) & (q < k1)] = cc
                cv.a[own & (q < 0)] = fill
    if line is not None:
        e = np.zeros_like(m); e[1:] |= m[1:] & ~m[:-1]; e[:, 1:] |= m[:, 1:] & ~m[:, :-1]; e[:, :-1] |= m[:, :-1] & ~m[:, 1:]; cv.a[e] = line
    return m


def pine(cv, x, y, h, c, line=None):
    t = np.zeros((cv.h, cv.w), bool); n = max(2, h // 8)
    for k in range(n):
        top = y - h + k * h / (n + .6); hh = h / (n + .6) * 1.6; hw = 2.5 + (k + 1) * h * .3 / n
        for o in (-cv.w, 0, cv.w): t |= (cv.Y >= top) & (cv.Y < top + hh) & (np.abs(cv.X - x - o) <= (cv.Y - top) / hh * hw)
    for o in (-cv.w, 0, cv.w): t |= (cv.Y < y) & (cv.Y >= y - 4) & (np.abs(cv.X - x - o) < 1.5)
    cv.a[t] = c
    if line is not None: cv.a[t & ((cv.Y + np.abs(((cv.X - x + cv.w // 2) % cv.w) - cv.w // 2).astype(int)) % 4 == 0)] = line
    return t


def house(cv, x, y, w, h, wall, roof, line, lit, win=1, grass=False):
    """里の家：y は地面．切妻に模様つきの屋根"""
    rh = w // 2 + 1
    cv.rect(x, y - h, w, h, wall)
    m = (cv.Y >= y - h - rh) & (cv.Y < y - h + 1) & (np.abs(cv.X - (x + w / 2 - .5)) <= (cv.Y - (y - h - rh)) * .95 + .6); cv.a[m] = roof
    m2 = m & (cv.Y % 3 == 0) & (cv.X % 2 == 0); cv.a[m2] = line
    cv.rect(x, y - h, 1, h, line); cv.rect(x + w - 1, y - h, 1, h, line); cv.rect(x, y - h, w, 1, line)
    n = max(1, w // 9)
    for k in range(n):
        wx = x + (k * 2 + 1) * w // (2 * n) - 2
        if win: cv.rect(wx - 1, y - h + 2, 5, 5, line); cv.rect(wx, y - h + 3, 3, 3, lit)


# ---------- 面ごとの家（x 208〜255，y 0〜47．床は 48）と手すりの飾り．絵は 8x8 の升に合わせて，表に収める ----------
HANG = {"lamp": ["...o...", "..ooo..", ".owwwo.", ".owwwo.", "..ooo..", "...o..."], "ice": ["ooooooo", "o.o.o.o", "o.o.o.o", ".o..o.o", ".o...o.", "......."],
        "wheat": ["...o...", ".#.w.#.", "..#w#..", ".#.w.#.", "..#w#..", "...#..."], "leaf": ["...o...", "..#w...", ".##w#..", "..#w##.", "...w#..", "...o..."], "torn": ["ooooooo", ".###.#.", ".#.#...", ".#.....", ".......", "......."]}
BUNT = {1: "flag", 2: "wheat", 3: "leaf", 4: "flag", 5: "lamp", 6: "ice", 7: "lamp", 8: "torn"}


def _box(cv, x, y, w, h, c, F): cv.rect(x, y, w, h, c); m = np.zeros_like(cv.a, bool); m[y:y + h, x:x + w] = True; cv.outline(m, 0)


def _win(cv, x, y, c=3, sh=0): cv.rect(x, y, 8, 8, sh); cv.rect(x + 1, y + 1, 2, 2, c); cv.rect(x + 5, y + 1, 2, 2, c); cv.rect(x + 1, y + 5, 2, 2, c); cv.rect(x + 5, y + 5, 2, 2, c); cv.rect(x + 3, y + 1, 2, 6, sh)


def h_dawn(cv, F):         # 草屋根の家（題名と 1 面）
    U, B, D, L = 0, 1, 2, 3
    cv.rect(206, 24, 44, F - 24, L); r = cv.pmask([(199, 27), (228, 6), (257, 27)]); cv.a[r] = D; cv.outline(r, U); cv.pat(SNOW[4:12], 220, 15, {"#": L})
    for i in range(212, 250, 6): cv.rect(i, 27, 1, F - 27, D)
    cv.rect(206, 27, 1, 21, U); cv.rect(249, 27, 1, 21, U)
    cv.rect(221, 31, 14, 17, U); cv.rect(223, 33, 10, 15, D); cv.pat(DIA, 224, 37, {"#": L})
    for x in (209, 239): cv.rect(x, 31, 9, 9, U); cv.rect(x + 1, 32, 3, 3, L); cv.rect(x + 5, 32, 3, 3, L); cv.rect(x + 1, 36, 3, 3, L); cv.rect(x + 5, 36, 3, 3, L)


def h_barn(cv, F):         # 麦の納屋：赤い壁に白いすじかい
    U, B, R, L = 0, 1, 2, 3; cv.pal[0:3, 13:16] = 3
    m = cv.pmask([(210, 48), (210, 22), (216, 10), (232, 3), (248, 10), (254, 22), (254, 48)]); cv.a[m] = R; cv.outline(m, U); cv.a[m & (cv.X % 8 == 0)] = U
    for p in ([(209, 22), (216, 10), (232, 3), (248, 10), (255, 22)],): cv.line(p, 3.4, L); cv.line([(x, y + 3) for x, y in p], 1, U)
    cv.rect(222, 28, 21, 20, U); cv.rect(224, 30, 17, 18, L); cv.rect(232, 30, 1, 18, U)
    for a, b in ((224, 231), (233, 240)): cv.line([(a, 30), (b, 47)], 1.6, R); cv.line([(b, 30), (a, 47)], 1.6, R)
    cv.rect(228, 14, 9, 9, U); cv.pat(SHEAF, 228, 15, {"#": L})


def h_mush(cv, F):         # 森：きのこの小屋
    U, B, R, L = 0, 1, 2, 3; cv.pal[0:3, 13:16] = 3
    _box(cv, 217, 24, 30, 24, L, F); m = (cv.Y <= 27) & (((cv.X - 231.5) / 23.) ** 2 + ((cv.Y - 27) / 23.) ** 2 <= 1); cv.a[m] = R; cv.outline(m, U)
    for x, y, r in ((222, 18, 4), (234, 9, 4.6), (245, 20, 3.6), (231, 22, 2.6)): cv.a[m & ((cv.X - x) ** 2 + (cv.Y - y) ** 2 < r * r)] = L
    for x in range(219, 247, 4): cv.rect(x, 28, 2, 1, U)
    cv.circ(232, 37, 5.4, U); cv.rect(227, 37, 11, 11, U); cv.circ(232, 37, 3.6, R); cv.rect(229, 37, 7, 11, R); cv.rect(234, 41, 1, 2, L); _win(cv, 218, 34, R); _win(cv, 239, 34, R)


def h_stone(cv, F):        # 谷：石の塔と，のぼり
    U, B, D, L = 0, 1, 2, 3
    _box(cv, 214, 16, 36, 32, D, F); m = np.zeros_like(cv.a, bool); m[16:48, 214:250] = True
    for j in range(16, 48, 8): cv.rect(214, j + 7, 36, 1, U); cv.a[m & (cv.Y >= j) & (cv.Y < j + 8) & ((cv.X + (4 if j // 8 % 2 else 0)) % 8 == 0)] = U
    for x in range(212, 252, 8): cv.rect(x, 9, 6, 7, L); cv.rect(x - 1, 9, 1, 7, U); cv.rect(x + 6, 9, 1, 7, U); cv.rect(x - 1, 8, 8, 1, U)
    cv.rect(211, 15, 42, 3, L); cv.rect(211, 18, 42, 1, U); cv.rect(211, 14, 42, 1, U)
    cv.circ(231.5, 36, 7, U); cv.rect(224, 36, 16, 12, U); cv.circ(231.5, 36, 5, L); cv.rect(227, 36, 10, 12, L); cv.pat(DIA, 228, 37, {"#": D}); cv.rect(216, 24, 5, 8, U); cv.rect(217, 25, 3, 6, L); cv.rect(243, 24, 5, 8, U); cv.rect(244, 25, 3, 6, L)


def h_town(cv, F):         # 夜の町：灯のともる二階屋
    U, B, D, L = 0, 1, 2, 3
    _box(cv, 212, 16, 40, 32, D, F); m = cv.pmask([(208, 17), (216, 3), (248, 3), (256, 17)]); cv.a[m] = D; cv.outline(m, U); cv.a[m & (cv.Y % 4 == 0)] = U; cv.a[m & (cv.Y % 8 < 4) & (cv.X % 8 == 0)] = U; cv.a[m & (cv.Y % 8 >= 4) & (cv.X % 8 == 4)] = U
    cv.rect(236, 0, 6, 5, U); cv.rect(237, 1, 4, 3, L)
    for x in (216, 228, 240): _win(cv, x, 20)
    cv.rect(212, 30, 40, 2, U); cv.rect(212, 30, 40, 1, L)
    for x in (216, 240): _win(cv, x, 35)
    cv.rect(226, 34, 12, 14, U); cv.rect(228, 36, 8, 12, L); cv.rect(231, 38, 2, 8, D)


def h_snow(cv, F):         # 雪の峰：雪をかぶった小屋
    U, B, R, L = 0, 1, 2, 3; cv.pal[0:3, 13:16] = 3
    _box(cv, 214, 22, 36, 26, R, F)
    for j in range(26, 48, 4): cv.rect(214, j, 36, 1, U)
    m = cv.pmask([(208, 27), (231.5, 3), (255, 27)]) | ((np.abs(cv.X - 231.5) < 24) & (cv.Y >= 23) & (cv.Y < 27 + (cv.X // 4 % 2) * 3)); cv.a[m] = L; cv.outline(m, U); cv.pat(SNOW[4:12], 224, 14, {"#": B}); 
    cv.rect(241, 4, 7, 9, U); cv.rect(242, 5, 5, 8, R); cv.rect(240, 2, 9, 3, L); cv.rect(240, 1, 9, 1, U)
    cv.rect(225, 33, 14, 15, U); cv.rect(227, 35, 10, 13, L); cv.pat(HEART, 228, 38, {"#": R}); _win(cv, 215, 34); _win(cv, 241, 34); cv.rect(208, 45, 6, 3, L); cv.rect(250, 45, 6, 3, L); cv.rect(208, 44, 6, 1, U); cv.rect(250, 44, 6, 1, U)


def h_boat(cv, F):         # オーロラの海：ふせた舟の家と灯
    U, B, R, L = 0, 1, 2, 3; cv.pal[0:3, 13:16] = 3
    _box(cv, 213, 24, 38, 24, L, F); m = (cv.Y <= 26) & (((cv.X - 231.5) / 24.) ** 2 + ((cv.Y - 26) / 20.) ** 2 <= 1); cv.a[m] = R; cv.outline(m, L)
    for t in (.42, .74): e = np.abs(((cv.X - 231.5) / (24. * t)) ** 2 + ((cv.Y - 26) / 20.) ** 2 - 1) < .11; cv.a[m & e] = L
    cv.rect(209, 25, 46, 2, L); cv.rect(209, 27, 46, 1, U)
    for x in range(216, 250, 6): cv.rect(x, 28, 1, 20, U)
    cv.rect(224, 32, 16, 16, U); cv.rect(226, 34, 12, 14, R); cv.pat(DIA, 228, 37, {"#": L}); _win(cv, 214, 34, R); _win(cv, 242, 34, R); cv.rect(231, 0, 2, 6, L)


def h_patch(cv, F):        # 嵐の目：戸板を打ちつけ，布でつくろった家
    U, B, D, L = 0, 1, 2, 3
    _box(cv, 213, 23, 38, 25, L, F)
    for j in range(24, 48, 6): cv.rect(213, j, 38, 1, D)
    m = cv.pmask([(208, 26), (222, 6), (246, 9), (256, 26)]); cv.a[m] = D; cv.outline(m, U)
    for x, y, w, h in ((218, 13, 12, 9), (236, 14, 11, 8)): cv.rect(x, y, w, h, L); cv.a[y - 1:y + h + 1:2, [x - 1, x + w]] = L; cv.a[[y - 1, y + h], x - 1:x + w + 1:2] = L; cv.pat(CROSS, x + 2, y + 2, {"#": D})
    cv.rect(224, 32, 15, 16, U); cv.rect(226, 34, 11, 14, D); cv.line([(224, 35), (239, 44)], 3.6, U); cv.line([(224, 35), (239, 44)], 2, L); cv.line([(239, 35), (224, 44)], 3.6, U); cv.line([(239, 35), (224, 44)], 2, L)
    for x in (214, 241): cv.rect(x, 32, 9, 9, U); cv.rect(x + 1, 33, 7, 7, D); cv.line([(x, 34), (x + 8, 39)], 1.6, L)


HOUSE = {0: h_dawn, 1: h_dawn, 2: h_barn, 3: h_mush, 4: h_stone, 5: h_town, 6: h_snow, 7: h_boat, 8: h_patch}


# ---------- 砦（256x80．色：0 線, 1 後ろの空, 2 暗い木, 3 明るい木） ----------
def fort(stage, plats, frame=0):
    """frame 0〜3：風車とのぼりの動き"""
    cv = Cv(256, 80, 1); cv.pal[:] = 2; F = 48; U, B, D, L = 0, 1, 2, 3
    # 左：風車小屋
    cv.poly([(12, 16), (46, 16), (52, F), (6, F)], D); m = cv.pmask([(12, 16), (46, 16), (52, F), (6, F)])
    for j in range(22, F, 6): cv.a[m & (cv.Y == j)] = U
    for j in range(16, F, 6): cv.a[m & (cv.Y >= j) & (cv.Y < j + 6) & ((cv.X + (6 if (j // 6) % 2 else 0)) % 12 == 0)] = U
    cv.poly([(9, 17), (29, 1), (49, 17)], L); cv.outline(cv.pmask([(9, 17), (29, 1), (49, 17)]), U); cv.outline(m, U)
    cv.rect(23, 32, 13, 16, U); cv.circ(29, 32, 6, U); cv.rect(25, 33, 9, 15, L); cv.circ(29, 32, 4, L); cv.pat(HEART, 25, 36, {"#": D})
    hx, hy = 29, 22
    mill = np.zeros_like(cv.a, bool)
    for k in range(4):        # 羽根
        a = math.pi / 2 * k + frame * math.pi / 8 + .2; ux, uy = math.cos(a), math.sin(a); P = lambda u, v: (hx + ux * u - uy * v, hy + uy * u + ux * v)
        q = [P(5, 0), P(20, 0), P(20, 7), P(5, 5)]; mm = cv.pmask(q); mill |= mm; mill[1:] |= mm[:-1]; mill[:-1] |= mm[1:]; mill[:, 1:] |= mm[:, :-1]; mill[:, :-1] |= mm[:, 1:]; mill |= cv.dist_seg(hx, hy, *P(20, 0)) <= 1; cv.outline(mm, U); cv.a[mm] = L
        for t in (10, 15): cv.line([P(t, 0), P(t, 7)], 1, D)
        cv.line([P(0, 0), P(20, 0)], 1.7, U)
    cv.circ(hx, hy, 3, U); cv.circ(hx, hy, 1.5, L)
    if stage == 6:            # 風車の屋根に雪
        e = 12 + (cv.X // 4 % 2) * 2; m = cv.pmask([(9, 17), (29, 1), (49, 17)]) & ~mill; cv.a[m & (cv.Y < e)] = B; cv.a[m & (cv.Y == e)] = U
    if stage in (3, 8):       # 板ぶきの屋根
        m = cv.pmask([(9, 17), (29, 1), (49, 17)]) & ~mill; cv.a[m] = D; cv.a[m & (cv.Y % 4 == 1)] = U
    if stage in (2, 5):       # 布のしま模様の屋根
        m = cv.pmask([(9, 17), (29, 1), (49, 17)]) & ~mill; cv.a[m & (np.abs(cv.X - 29) * 16 // np.maximum(cv.Y, 1) // 5 % 2 == 1)] = D
    HOUSE[stage](cv, F)
    if cv.pal[0, 13] == 3: cv.rect(200, 0, 8, 36, B)          # 赤の組の家は 208 から右だけ
    # 手すりの布飾り（ゆれる）
    bun = BUNT[stage]
    for x in range(56, 200, 24):
        for i in range(24):
            sag = 4 * math.sin(i / 24 * math.pi) * (1 + .25 * math.sin(frame * math.pi / 2 + x // 24 % 2 * math.pi) * (bun == "flag")); y = F - 12 + int(sag); cv.rect(x + i, y, 1, 1, U)
            j = i % 8 - 4; h = 4 - abs(j)
            if bun == "flag" and h > 0: cv.rect(x + i - (1 if frame in (1, 2) and h < 3 else 0), y + 1, 1, h, D)
        cv.rect(x, F - 13, 2, 13, U); cv.rect(x, F - 15, 2, 2, D)
        if bun != "flag":     # 面ごとの飾り（動かない）
            for i in (4, 12, 20): cv.pat(HANG[bun], x + i - 3 + (i == 4), F - 11 + (i == 12) * 1, {"o": U, "#": D, "w": L})
    for (x0, x1, y) in plats:
        yy = y - 128; w = x1 - x0; cv.rect(x0, yy, w, 1, U); cv.rect(x0, yy + 1, w, 2, L); cv.rect(x0, yy + 3, w, 1, U); cv.rect(x0, yy + 4, w, 3, D); cv.rect(x0, yy + 7, w, 1, U)
        for i in range(x0 + 2, x1, 4): cv.rect(i, yy + 5, 2, 1, L)
        cv.rect(x0, yy, 1, 8, U); cv.rect(x1 - 1, yy, 1, 8, U)
        for x in (x0 + 5, x1 - 7): cv.rect(x, yy + 8, 2, F - yy - 8, U)
    # 甲板と船腹
    cv.rect(0, F, 256, 1, U); cv.rect(0, F + 1, 256, 3, L); cv.rect(0, F + 4, 256, 1, U)
    cv.rect(0, F + 5, 256, 11, D); cv.pat(["...#....", "..#.#...", ".#...#.#", "#..#..#.", ".#...#.#", "..#.#...", "...#...."], 0, F + 7, {"#": L}, 8); cv.rect(0, F + 16, 256, 1, U)
    for k in range(8):
        cx = k * 32 + 16; q = (cv.X - cx + .5) ** 2; y = cv.Y - F - 16; m = (y > 0) & (q / 256 + y ** 2 / 170 <= 1)
        cv.a[(y > 0) & (y < 4)] = np.where(cv.a[(y > 0) & (y < 4)] == B, U, cv.a[(y > 0) & (y < 4)]); cv.a[m] = U
        cv.a[(y > 0) & (q / 190 + y ** 2 / 120 <= 1)] = D; cv.a[(y > 0) & (q / 110 + y ** 2 / 64 <= 1)] = L; cv.a[(y > 0) & (q / 70 + y ** 2 / 36 <= 1)] = D
        cv.pat([".##.", "####", ".##."], k * 32 + 14, F + 17, {"#": L})
        cv.rect(k * 32 - 1, F + 17, 2, 6, U); fl = frame % 2; cv.rect(k * 32 - 2, F + 23, 4, 4, L if (k + frame) % 4 else D); cv.rect(k * 32 - 1, F + 27, 2, 1, U)
        cv.rect(254 if k == 0 else k * 32 - 2, F + 22, 2, 1, U)
    return cv


STAGES = {}


def sky1():
    """あかつきの港：すみれ→桃→うす桃の織り帯，朝日，遠い山"""
    cv = Cv(512, 128, 1)
    pal = [[0x0F, 0x04, 0x26, 0x37], [0x0F, 0x37, 0x1C, 0x2C], [0x0F, 0x37, 0x07, 0x27], [0x0F, 0x37, 0x16, 0x30]]
    cv.rect(0, 34, 512, 6, 1); cv.pat(ZIG2, 0, 36, {"#": 2}, 8); cv.rect(0, 40, 512, 40, 2)
    cv.pat(CROSS, 0, 43, {"#": 1}, 8)
    for x in range(8, 512, 48): cv.rect(x, 28 + (x // 48 % 3) * 2, 1, 3, 3); cv.rect(x - 1, 29 + (x // 48 % 3) * 2, 3, 1, 3)
    cv.pat(DIA, 0, 72, {"#": 3}, 8); cv.rect(0, 80, 512, 48, 3)
    rose(cv, 360, 60, 19, 3, 1)
    for x, y in ((24, 44), (264, 46)): cloud(cv, x, y, CL_BIG, 28, 3, 1, 2)
    for x, y in ((144, 56), (420, 50)): cloud(cv, x, y, CL_MID, 19, 3, 1, 2)
    cv.rect(0, 80, 512, 48, 1); cv.setpal(0, 80, 512, 48, 1)
    ridge(cv, 128, [(40, 34, 60), (128, 42, 72), (232, 30, 56), (300, 40, 70), (400, 34, 66), (472, 44, 60)], 3, 2, [(6, 8, 2), (14, 15, 2)])
    ridge(cv, 128, [(0, 16, 40), (84, 22, 50), (176, 18, 44), (256, 16, 40), (340, 22, 50), (432, 18, 44)], 2, None)
    for x in (30, 58, 118, 150, 210, 286, 314, 374, 406, 466): pine(cv, x, 128, 16, 0)
    cv.a[126:128] = 2
    return cv, pal


def town1():
    """港の里：波，桟橋，舟，赤い屋根の家"""
    cv = Cv(512, 32, 1); cv.pal[:] = 3; U, B, R, L = 0, 1, 2, 3
    for x, w, h in ((4, 20, 8), (28, 14, 10), (46, 22, 7), (72, 16, 11), (92, 20, 8)):
        for o in (0, 256): house(cv, x + o, 22, w, h, L, R, U, B)
    cv.rect(0, 22, 116, 2, U); cv.rect(256, 22, 116, 2, U)
    for x in list(range(4, 116, 16)) + list(range(260, 372, 16)): cv.rect(x, 24, 2, 8, U)
    for bx in (140, 200, 400, 464):
        cv.poly([(bx, 20), (bx + 28, 20), (bx + 23, 27), (bx + 6, 27)], R); cv.rect(bx, 20, 28, 1, U); cv.rect(bx + 13, 3, 1, 17, U); cv.poly([(bx + 15, 4), (bx + 15, 18), (bx + 26, 18)], L); cv.poly([(bx + 11, 7), (bx + 11, 18), (bx + 3, 18)], L)
        cv.line([(bx + 15, 4), (bx + 26, 18), (bx + 15, 18)], 1, U)
    for x in range(0, 512, 16):
        cv.pat(["................", "...####.........", "..#....#....##..", "##......####..##"], x, 24, {"#": U}); cv.pat(["....##......", "###....#####"], x, 29, {"#": U})
    return cv


STAGES[1] = dict(sky=sky1, town=town1, cuts=(40, 80), plats=[(56, 104, 152), (152, 200, 152)])

def base(c, bd=1):
    cv = Cv(512, 128, c); cv.setpal(0, 80, 512, 48, 1); cv.rect(0, 80, 512, 48, bd); return cv


FD = [0x07, 0x27]
SHEAF = ["...#.#..", "..#####.", "...###..", "...###..", "..#####.", ".#.#.#.#"]
BIRDM = ["##.....##", ".###.###.", "...###...", "....#...."]


def sky2():
    """まひるの麦畑：青の織り，入道雲，たがやした丘と風車"""
    cv = base(2); pal = [[0x0F, 0x21, 0x31, 0x30], [0x0F, 0x31, 0x27, 0x38], [0x0F, 0x31] + FD, [0x0F, 0x31, 0x16, 0x30]]
    cv.rect(0, 0, 512, 34, 1); cv.pat(ZIG, 0, 34, {"#": 1}, 8); cv.pat(STITCH, 0, 30, {"#": 2}, 8)
    for x in range(12, 512, 64): cv.pat(BIRDM, x, 25 + (x // 64 % 2) * 2, {"#": 3})
    for x, y in ((10, 41), (138, 41), (266, 41), (394, 41)): cloud(cv, x, y, [(12, 28, 9), (26, 18, 14), (46, 13, 13), (66, 20, 12), (82, 29, 7)], 34, 3, 1, 1)
    for x in (106, 234, 362, 490): cloud(cv, x, 58, CL_SML, 15, 3, 1, 1)
    for px, hh, hw in ((60, 30, 90), (200, 36, 110), (330, 28, 86), (450, 34, 100)):
        for o in (-512, 0, 512):
            d = np.abs(cv.X - px - o); top = 128 - hh * np.cos(np.clip(d / hw, 0, 1) * math.pi / 2); m = (cv.Y >= top) & (d < hw); cv.a[m] = 2
            q = (cv.Y - top); r = (cv.X - px - o) / (6 + q * .55); cv.a[m & (np.abs(r - np.round(r)) < .17) & (q > 2)] = 3; cv.a[m & (q < 1.2)] = 0
    cv.rect(0, 119, 512, 9, 3); cv.pat(SHEAF, 0, 120, {"#": 2}, 8); cv.rect(0, 118, 512, 1, 0); cv.rect(0, 126, 512, 2, 0)
    for x in (120, 270, 396):
        cv.poly([(x - 5, 118), (x - 3, 98), (x + 4, 98), (x + 6, 118)], 3); cv.outline(cv.pmask([(x - 5, 118), (x - 3, 98), (x + 4, 98), (x + 6, 118)]), 0)
        for k in range(4): t = k * math.pi / 2 + .5; cv.line([(x, 99), (x + 13 * math.cos(t), 99 + 13 * math.sin(t))], 1.8, 0)
    return cv, pal


def town2():
    cv = Cv(512, 32, 1); cv.pal[:] = 3; U, B, R, L = 0, 1, 2, 3
    for o in (0, 256):
        for x, w, h in ((10, 26, 9), (150, 20, 8), (176, 30, 10)): house(cv, x + o, 23, w, h, L, R, U, B)
        cv.rect(208 + o, 6, 13, 17, L); cv.rect(208 + o, 6, 13, 17, L); cv.poly([(206 + o, 8), (214 + o, 0), (223 + o, 8)], R); cv.outline(cv.pmask([(206 + o, 8), (214 + o, 0), (223 + o, 8)]), U); cv.rect(207 + o, 8, 1, 15, U); cv.rect(221 + o, 8, 1, 15, U)
        for x in range(44, 146, 12): cv.poly([(x + o, 23), (x + 5 + o, 10), (x + 10 + o, 23)], L); cv.rect(x + 2 + o, 16, 7, 1, R); cv.line([(x + o, 23), (x + 5 + o, 10), (x + 10 + o, 23)], 1, U)
        for x in range(226, 256, 8): cv.rect(x + o, 15, 1, 8, U); cv.rect(x + o, 17, 8, 1, U)
    cv.rect(0, 23, 512, 9, R); cv.rect(0, 23, 512, 1, U); cv.pat(ZIG2, 0, 26, {"#": L}, 8); return cv


RAIN = ["......#.", ".....#..", "....#...", "........", "..#.....", ".#......", "#.......", "........"]


def sky3():
    """雨の森：こい緑の織り，ななめの雨の糸，重なるもみの木"""
    cv = base(1, 1); pal = [[0x0F, 0x0C, 0x1C, 0x3B], [0x0F, 0x1C, 0x0B, 0x1A], [0x0F, 0x1C] + FD, [0x0F, 0x1C, 0x16, 0x38]]
    cv.rect(0, 24, 512, 12, 0); cv.pat(ZIG2, 0, 36, {"#": 0}, 8); cv.pat(RAIN, 0, 40, {"#": 2}, 8)
    for y in (48, 56, 64): cv.pat(RAIN, 0, y, {"#": 2}, 8)
    cv.pat(DIA, 0, 25, {"#": 1}, 8); cv.pat(ZIG, 0, 72, {"#": 2}, 8); cv.rect(0, 77, 512, 3, 2)
    for x, y in ((20, 38), (180, 40), (300, 38), (430, 41)): cloud(cv, x, y, [(12, 16, 9), (28, 12, 11), (46, 14, 10), (62, 18, 7)], 22, 2, 3, 0)
    r = np.random.RandomState(3)
    for x in range(8, 512, 32): pine(cv, x, 128, 44 if (x // 32) % 3 else 36, 2)
    for x in range(24, 512, 32): pine(cv, x, 128, 30, 3, 2)
    for x in range(8, 512, 64): pine(cv, x + 6, 128, 20, 0)
    cv.rect(0, 122, 512, 6, 0); cv.pat(STITCH, 0, 120, {"#": 0}, 8); return cv, pal


def town3():
    cv = Cv(512, 32, 1); cv.pal[:] = 3; U, B, R, L = 0, 1, 2, 3
    for o in (0, 256):
        for x, h, rr in ((24, 14, 13), (58, 9, 9), (150, 13, 14), (188, 9, 10)):     # きのこの家
            cv.rect(x - rr // 2 + o, 24 - h, rr, h, L); cv.rect(x - rr // 2 + o, 24 - h, 1, h, U); cv.rect(x + rr // 2 + o, 24 - h, 1, h, U); cv.rect(x - 1 + o, 19, 4, 5, U)
            m = (cv.Y <= 25 - h) & (((cv.X - x - o) / (rr + 1)) ** 2 + ((cv.Y - 25 + h) / (h * .85)) ** 2 <= 1); cv.a[m] = R; cv.outline(m, U)
            for dx, dy in ((-rr // 2, -3), (0, -6), (rr // 2, -2)): cv.a[m & ((cv.X - x - dx - o) ** 2 + (cv.Y - 25 + h - dy) ** 2 < 4)] = L
        for x in (90, 104, 120, 214, 232, 246): pine(cv, x + o, 24, 20, U)
    cv.rect(0, 24, 512, 8, U); cv.pat(PINE[:6], 0, 25, {"#": B}, 8); return cv


def sky4():
    """夕焼けの谷：赤と橙の織り，大きな夕日，切り立つ岩"""
    cv = base(2); pal = [[0x0F, 0x06, 0x16, 0x27], [0x0F, 0x27, 0x06, 0x17], [0x0F, 0x27, 0x07, 0x37], [0x0F, 0x27, 0x06, 0x37]]
    cv.rect(0, 0, 512, 32, 1); cv.pat(STEP, 0, 32, {"#": 1}, 8); cv.pat(CROSS, 0, 25, {"#": 2}, 8); cv.pat(DIA, 0, 71, {"#": 3}, 8); cv.rect(0, 78, 512, 2, 3)
    rose(cv, 128, 58, 21, 3, 1); rose(cv, 384, 58, 21, 3, 1)
    for x, y, w in ((8, 44, 60), (60, 52, 44), (188, 42, 50), (214, 56, 60), (290, 46, 60), (440, 50, 56), (460, 41, 40)):
        cv.rect(x, y, w, 3, 3); cv.rect(x + 6, y - 2, w - 18, 2, 3); cv.rect(x + 10, y + 3, w - 14, 2, 3); cv.rect(x + 4, y + 1, w - 10, 1, 1)
    for x, w, h in ((0, 46, 34), (70, 30, 44), (112, 60, 28), (196, 34, 42), (250, 50, 32), (320, 28, 46), (362, 64, 30), (446, 36, 40), (486, 26, 26)):
        cv.poly([(x, 128), (x + 5, 128 - h), (x + w - 5, 128 - h), (x + w, 128)], 3); m = cv.pmask([(x, 128), (x + 5, 128 - h), (x + w - 5, 128 - h), (x + w, 128)]); cv.outline(m, 0); cv.rect(x + 5, 128 - h, w - 10, 3, 2)
        for j in range(10, h, 9): cv.a[m & (cv.Y == 128 - h + j)] = 2; cv.a[m & (cv.Y == 128 - h + j + 2) & (cv.X % 4 < 2)] = 2
    cv.rect(0, 124, 512, 4, 0); return cv, pal


def town4():
    cv = Cv(512, 32, 1); cv.pal[:] = 3; U, B, R, L = 0, 1, 2, 3
    for o in (0, 256):
        cv.rect(o, 14, 256, 5, R); cv.rect(o, 13, 256, 1, U); cv.pat(["#..#"], o, 16, {"#": L})      # 石の橋
        for x in range(o, o + 256, 4): cv.rect(x, 16, 2, 1, L)
        for x in range(0, 256, 32):
            cv.rect(x + o, 19, 32, 13, R); m = (cv.Y >= 19) & (((cv.X - x - 16 - o) / 12.) ** 2 + ((cv.Y - 32) / 11.) ** 2 <= 1); cv.a[m] = B; cv.outline(m, U)
        for x, w, h in ((30, 18, 7), (52, 14, 5), (150, 16, 8), (196, 22, 6)): house(cv, x + o, 13, w, max(4, h - 3), L, R, U, B, win=h > 6)
    return cv


def sky5():
    """夜の町：藍の布に星の刺繍と三日月，灯のともる塔"""
    cv = base(1); pal = [[0x0F, 0x01, 0x11, 0x38], [0x0F, 0x01, 0x0C, 0x28], [0x0F, 0x01, 0x07, 0x27], [0x0F, 0x01, 0x16, 0x38]]
    cv.rect(0, 0, 512, 30, 0); cv.pat(ZIG, 0, 30, {"#": 0}, 8); cv.pat(["...#....", "........"], 0, 27, {"#": 2}, 8)
    cv.circ(100, 56, 16, 3); cv.circ(107, 51, 14, 1); rose(cv, 114, 53, 7, 3, 2)
    for x, y, s in ((20, 44, 6), (60, 62, 5), (160, 46, 6), (196, 66, 5), (230, 48, 5), (276, 60, 7), (320, 44, 5), (352, 66, 5), (396, 50, 7), (440, 64, 5), (480, 46, 6)): rose(cv, x, y, s, 3, 2)
    for x, y in ((130, 60), (290, 38), (410, 58)): cloud(cv, x, y, CL_MID, 19, 1, 2)
    x = 0; r = np.random.RandomState(5)
    while x < 506:
        w = int(r.choice([16, 20, 24, 28])); h = int(r.choice([18, 24, 30, 36])); w = min(w, 512 - x); cv.rect(x, 128 - h, w, h, 2 if (x // 8) % 3 else 0)
        k = (x // 4) % 3
        if k == 0: cv.poly([(x, 128 - h), (x + w / 2, 128 - h - w * .6), (x + w, 128 - h)], 0)
        if k == 1: cv.circ(x + w / 2 - .5, 128 - h, w / 2 - 2, 0); cv.rect(x + w // 2, 128 - h - w // 2 - 4, 1, 5, 0)
        for wy in range(128 - h + 4, 124, 7):
            for wx in range(x + 4, x + w - 3, 6):
                if r.rand() < .55: cv.rect(wx, wy, 2, 3, 3)
        x += w
    return cv, pal


def town5():
    cv = Cv(512, 32, 1); cv.pal[:] = 3; U, B, R, L = 0, 1, 2, 3
    for o in (0, 256):
        for x, w, h in ((2, 22, 12), (28, 16, 8), (48, 26, 13), (92, 18, 9), (114, 24, 12), (160, 20, 10), (184, 16, 13), (206, 30, 10)): house(cv, x + o, 25, w, h, U, R, B, L)
        for x in (82, 146, 244): cv.rect(x + o, 10, 2, 15, U); cv.circ(x + o + .5, 9, 3, L)
    cv.rect(0, 25, 512, 7, U); cv.pat(["##..", "...."], 0, 27, {"#": R}, 4); return cv


def sky6():
    """雪の峰：うすむらさきの空，白い冠の山，雪の花"""
    cv = base(2); pal = [[0x0F, 0x22, 0x32, 0x30], [0x0F, 0x32, 0x12, 0x30], [0x0F, 0x32, 0x07, 0x27], [0x0F, 0x32, 0x16, 0x30]]
    cv.rect(0, 0, 512, 36, 1); cv.pat(ZIG2, 0, 36, {"#": 1}, 8); cv.pat(DIA, 0, 26, {"#": 2}, 8)
    for x in range(0, 512, 64): cv.pat(SNOW, x + 10, 46, {"#": 3}); cv.pat(SNOW[4:12], x + 40, 62, {"#": 1})
    for x, y in ((40, 46), (300, 44)): cloud(cv, x, y, CL_BIG, 28, 3, 1, 1)
    cv.pat(CROSS, 0, 75, {"#": 1}, 8)
    for px, hh, hw in ((50, 46, 62), (150, 38, 60), (256, 47, 66), (350, 36, 56), (440, 45, 64)):
        for o in (-512, 0, 512):
            dx = cv.X - px - o; q = cv.Y - (128 - hh) - np.abs(dx) * hh / hw; m = q >= 0; cv.a[m] = 2; cap = m & (cv.Y < 128 - hh + 16 + 4 * np.abs(((cv.X - px) % 8) - 4) / 4 * 2); cv.a[cap] = 3; cv.a[m & (q < 1.3)] = 0; cv.a[m & (dx > 0) & (dx < 3) & ~cap] = 3; cv.a[m & (q > 9) & (q < 11) & ~cap] = 3
    cv.rect(0, 120, 512, 8, 3); cv.pat(ZIG2, 0, 118, {"#": 3}, 8); return cv, pal


def town6():
    cv = Cv(512, 32, 1); cv.pal[:] = 3; U, B, R, L = 0, 1, 2, 3
    for o in (0, 256):
        for x, w, h in ((16, 24, 8), (46, 18, 9), (140, 28, 9), (176, 20, 8)):
            house(cv, x + o, 25, w, h, R, L, U, B); t = 25 - h - w // 2; cv.line([(x + o - 1, 25 - h), (x + o + w / 2 - .5, t - 1), (x + o + w, 25 - h)], 1.2, U)
        for x in (80, 96, 116, 210, 228, 246): m = pine(cv, x + o, 26, 22, R); cv.a[m & (cv.Y % 7 < 3)] = L; cv.outline(m, U)
    cv.rect(0, 25, 512, 7, L); cv.rect(0, 25, 512, 1, U); cv.pat(SNOW[5:11], 0, 27, {"#": B}, 16); return cv


def sky7():
    """オーロラの海：光の幕が重なる夜，氷の山"""
    cv = base(0); pal = [[0x0F, 0x1C, 0x2B, 0x24], [0x0F, 0x0F, 0x1C, 0x3C], [0x0F, 0x0F, 0x17, 0x27], [0x0F, 0x0F, 0x15, 0x3C]]
    cv.rect(0, 80, 512, 48, 0); X = cv.X * 2 * math.pi / 512; top = 34 + 9 * np.sin(X * 2) + 4 * np.sin(X * 5 + 1); ln = 30 + 8 * np.sin(X * 3 + 2)
    for c, dy, k in ((1, 6, 1.15), (2, 0, .82), (3, -4, .38)):
        d = (cv.Y - top - dy) / (ln * k); col = (cv.X // 2) % 4; m = (d >= 0) & (d < 1 - .14 * (col == 1) - .3 * (col == 3)) & (cv.Y < 79); cv.a[m & ((cv.X % 4 != 3) | (d < .4))] = c
    cv.a[(cv.Y - top + 4 >= 0) & (cv.Y - top + 4 < 2)] = 3
    for x in range(6, 512, 32): y = 25 + (x * 7 % 5); cv.a[y, x] = 3; cv.a[y + 1, x] = 2
    for x, w, h in ((0, 60, 30), (70, 36, 20), (128, 70, 38), (216, 40, 22), (270, 64, 34), (350, 34, 18), (400, 74, 40), (480, 30, 20)):
        P = [(x, 124), (x + w * .28, 124 - h), (x + w * .5, 124 - h * .72), (x + w * .66, 124 - h * .9), (x + w, 124)]; m = cv.pmask(P); cv.a[m] = 2; cv.a[m & (cv.X - x > (cv.Y - 124 + h) * .3 + w * .3)] = 3; e = cv.pmask(P); cv.a[e & ((cv.X + cv.Y * 2) % 11 == 0)] = 2
    cv.rect(0, 124, 512, 4, 2); cv.pat(WAVE[:3], 0, 121, {"#": 3}, 8); return cv, pal


def town7():
    cv = Cv(512, 32, 1); cv.pal[:] = 3; U, B, R, L = 0, 1, 2, 3
    for y in (14, 20, 27): cv.pat(["...####.........", "..#....#....##..", "##......####..##"], 0, y, {"#": R if y == 20 else L}, 16)
    for o in (0, 256):
        for x in (30, 170):        # 灯をつけた舟
            m = cv.pmask([(x + o, 13), (x + 34 + o, 13), (x + 28 + o, 21), (x + 7 + o, 21)]); cv.a[m] = R; cv.outline(m, U); cv.rect(x + 2 + o, 15, 30, 1, L); cv.rect(x + 16 + o, 1, 1, 12, L); cv.circ(x + 16.5 + o, 2, 2.4, L); cv.poly([(x + 19 + o, 4), (x + 19 + o, 12), (x + 29 + o, 12)], L); cv.rect(x + 5 + o, 8, 8, 5, L); cv.rect(x + 7 + o, 9, 3, 3, R)
        for x in (90, 118, 226): m = cv.pmask([(x + o, 17), (x + 5 + o, 7), (x + 12 + o, 10), (x + 20 + o, 17)]); cv.a[m] = L
    return cv


def sky8():
    """嵐の目：紫の大渦．金の糸の渦巻き"""
    cv = base(1); pal = [[0x0F, 0x04, 0x14, 0x28], [0x0F, 0x04, 0x14, 0x34], [0x0F, 0x04, 0x07, 0x27], [0x0F, 0x04, 0x16, 0x38]]
    cv.rect(0, 0, 512, 28, 0); cv.pat(ZIG2, 0, 28, {"#": 0}, 8)
    for x0 in (0, 256):
        for x, y, r, d in ((44, 54, 20, 1), (128, 56, 23, -1), (212, 54, 20, 1)):
            cv.circ(x + x0, y, r + 1.5, 2); cv.spiral(x + x0, y, r, 2.6, 2.2, 0, d=d); cv.spiral(x + x0, y, r - 2.5, 2.4, 1.1, 3, a0=.5, d=d)
        for x in (2, 86, 170, 254): cv.spiral(x + x0, 38, 7, 1.4, 1.2, 2)
    cv.pat(DIA, 0, 71, {"#": 2}, 8)
    for x0 in (0, 256):
        for x, r in ((0, 26), (52, 20), (100, 28), (158, 22), (208, 27)):
            for o in (-512, 0, 512): m = (cv.X - x - x0 - o) ** 2 + (cv.Y - 128) ** 2 <= r * r * 1.3; cv.a[m & (cv.Y >= 82)] = 2; e = np.abs(np.hypot(cv.X - x - x0 - o, cv.Y - 128) - r * 1.14) < .8; cv.a[e & (cv.Y >= 82)] = 3
            cv.spiral(x + x0, 122, r * .74, 1.6, 1.3, 3)
    cv.rect(0, 125, 512, 3, 0); return cv, pal


def town8():
    cv = town5(); return cv


STAGES[2] = dict(sky=sky2, town=town2, cuts=(40, 80), plats=[(88, 168, 148)])
STAGES[3] = dict(sky=sky3, town=town3, cuts=(38, 80), plats=[(64, 112, 156), (112, 160, 138), (160, 200, 156)])
STAGES[4] = dict(sky=sky4, town=town4, cuts=(36, 80), plats=[(56, 96, 146), (160, 200, 146)])
STAGES[5] = dict(sky=sky5, town=town5, cuts=(36, 80), plats=[(64, 104, 156), (120, 160, 140)])
STAGES[6] = dict(sky=sky6, town=town6, cuts=(40, 80), plats=[(80, 176, 152)])
STAGES[7] = dict(sky=sky7, town=town7, cuts=(28, 80), sp=(4, 3, 2), plats=[(56, 88, 144), (112, 144, 156), (168, 200, 144)])
STAGES[8] = dict(sky=sky8, town=town8, cuts=(32, 80), sp=(4, 2, 2), plats=[(64, 112, 148), (144, 192, 148)])
if __name__ == "__main__":
    n = int(sys.argv[1]); S = STAGES[n]; cv, pal = S["sky"](); f = fort(n, S["plats"]); t = S["town"]()
    tileset([cv.a], 256, name="sky"); tileset([f.a], 256, name="fort"); tileset([t.a], 128, name="town")
    out = np.zeros((240, 256, 3), np.uint8)
    ox = int(sys.argv[2]) if len(sys.argv) > 2 else 0
    out[:128] = np.roll(show(cv.a, cv.pal, pal), -ox, 1)[:, :256]; out[:24] = 0; out[128:208] = show(f.a, f.pal, pal); out[208:] = np.roll(show(t.a, np.repeat(t.pal, 1, 0), pal), -ox, 1)[:, :256]
    save(out, "../../.cache/kazemachi/mock%d.png" % n)
