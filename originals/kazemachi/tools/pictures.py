"""一枚絵：題名の飾り文字，物語 9 枚，おわり．題名とおわりは，動く景色の帯（空・砦・里）と組み合わせる"""
import os, sys, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gfx import *
import scenes as SC
from scenes import *

# ---------- 題字：線の束で書いた自作の字（32x32 の升） ----------
KJ = {
    "風": [[(6, 4), (5, 18), (2, 29)], [(6, 4), (26, 4), (26, 22), (30, 28), (31, 23)], [(10, 9), (21, 7)], [(10, 13), (22, 13), (22, 20), (10, 20), (10, 13)], [(16, 8), (16, 26)], [(8, 27), (22, 25)], [(20, 22), (24, 28)]],
    "待": [[(9, 3), (3, 10)], [(10, 10), (3, 18)], [(7, 15), (7, 30)], [(14, 7), (29, 7)], [(21, 2), (21, 13)], [(12, 13), (31, 13)], [(13, 19), (31, 19)], [(25, 14), (25, 29), (21, 27)], [(16, 23), (19, 26)]],
    "ち": [[(5, 8), (26, 7)], [(14, 2), (11, 12), (8, 19), (16, 14), (24, 15), (27, 20), (24, 26), (15, 30)]],
    "の": [[(18, 6), (14, 18), (8, 25), (4, 21), (5, 13), (12, 6), (21, 6), (28, 12), (28, 20), (23, 26), (17, 29)]],
    "砦": [[(10, 1), (10, 14)], [(10, 7), (16, 7)], [(4, 6), (4, 14)], [(2, 15), (17, 13)], [(21, 1), (21, 14), (30, 14), (30, 10)], [(29, 5), (21, 8)], [(4, 18), (29, 18)], [(14, 18), (5, 28)], [(11, 23), (26, 23), (26, 30), (11, 30), (11, 23)]]}


# 英語の題字：同じ筆の太さで書いた字（幅 20，高さ 24）
KJ.update({
    "K": [[(3, 0), (3, 24)], [(19, 0), (3, 14)], [(8, 10), (20, 24)]],
    "A": [[(0, 24), (10, 0), (20, 24)], [(4, 16), (16, 16)]],
    "Z": [[(1, 0), (19, 0), (1, 24), (20, 24)]],
    "E": [[(18, 0), (3, 0), (3, 24), (19, 24)], [(3, 12), (15, 12)]],
    "M": [[(1, 24), (3, 0), (11, 15), (19, 0), (21, 24)]],
    "C": [[(19, 4), (14, 0), (7, 0), (2, 6), (2, 18), (7, 24), (14, 24), (19, 20)]],
    "H": [[(2, 0), (2, 24)], [(18, 0), (18, 24)], [(2, 12), (18, 12)]],
    "I": [[(4, 0), (4, 24)]],
    "P": [[(3, 24), (3, 0), (13, 0), (18, 4), (18, 9), (13, 13), (3, 13)]]})


def kanji(cv, ch, x, y, z, w, c, o, oc=None):
    m = np.zeros((cv.h, cv.w), bool); m2 = m.copy()
    for st in KJ[ch]:
        for a, b in zip(st, st[1:]):
            d = cv.dist_seg(x + a[0] * z, y + a[1] * z, x + b[0] * z, y + b[1] * z); m |= d <= w / 2; m2 |= d <= w / 2 + 1.9
    sh = np.zeros_like(m2); sh[2:, 1:] = m2[:-2, :-1]; cv.a[sh | m2] = o; cv.a[m] = c
    if oc is not None: cv.a[m & (cv.Y > y + 17 * z)] = oc


def girl(cv, x, y, face=1, up=False, red=2, cream=3, z=1.0):
    """大きめのイト（足もと x,y，高さ約 46）"""
    P = lambda *p: [(x + face * a * z, y - b * z) for a, b in p]
    for a in (-5, 5): cv.poly(P((a - 3, 0), (a + 4, 0), (a + 3, 7), (a - 3, 7)), 0)
    d = cv.pmask(P((-15, 5), (15, 5), (8, 26), (-8, 26))); cv.a[d] = red; cv.outline(d, 0); e = d & (cv.Y > y - 11 * z) & (cv.Y <= y - 7 * z); cv.a[e & (cv.X % 4 < 2)] = cream
    cv.pat(HEART, int(x - 4), int(y - 21 * z), {"#": cream})
    if up:
        cv.line(P((7, 23), (17, 38)), 5.5, 0); cv.line(P((7, 23), (17, 38)), 3, red); cv.circ(*P((17, 39))[0], 2.6, 0); cv.circ(*P((17, 39))[0], 1.8, cream)
    h = ((cv.X - x) / (13 * z)) ** 2 + ((cv.Y - y + 34 * z) / (13 * z)) ** 2 <= 1; h |= cv.pmask(P((-12, 38), (-20, 50), (2, 47))); cv.a[h] = red; cv.outline(h, 0)
    f = ((cv.X - x - face * 3 * z) / (8.6 * z)) ** 2 + ((cv.Y - y + 33 * z) / (8 * z)) ** 2 <= 1; cv.a[f] = cream
    for a in (1, 7): cv.rect(int(x + face * a * z) - 1, int(y - 35 * z), 2, 4, 0)
    s = cv.pmask(P((-10, 23), (11, 23), (10, 28), (-9, 28))); cv.a[s] = cream; cv.outline(s, 0); cv.line(P((-8, 25), (-20, 21), (-25, 26)), 3.4, 0); cv.line(P((-8, 25), (-20, 21), (-25, 26)), 1.7, cream)


def kite(cv, x, y, c1, c2, z=1.0):
    m = cv.pmask([(x, y - 16 * z), (x + 13 * z, y), (x, y + 18 * z), (x - 13 * z, y)]); cv.a[m] = c1; cv.outline(m, 0); rose(cv, x, y, 9 * z, c2, 0)


def pic(bg=0): c = Cv(160, 80, bg); return c


def frame_end(cv): pass


def p0():      # イトと空の布
    cv = pic(2); cv.rect(0, 0, 160, 16, 1); cv.rect(0, 11, 160, 6, 2); cv.pat(ZIG2, 0, 11, {"#": 1}, 8); cv.pat(DIA, 0, 2, {"#": 2}, 8); cloud(cv, 4, 22, CL_MID, 19, 3, 1, 1); cloud(cv, 112, 16, CL_MID, 19, 3, 1, 1)
    cv.setpal(48, 16, 64, 64, 1); cv.rect(0, 74, 160, 6, 0); girl(cv, 68, 74, 1, True, 1, 3); kite(cv, 112, 40, 3, 1); cv.line([(86, 34), (100, 42), (108, 40)], 1, 0); return cv, [[0x0F, 0x04, 0x26, 0x37], [0x0F, 0x16, 0x26, 0x37], [0x0F] * 4]


def p1():      # 麦畑の上の鯨雲
    cv = pic(1); cv.pat(ZIG2, 0, 0, {"#": 0}, 8)
    b = ((cv.X - 78) / 50.) ** 2 + ((cv.Y - 32) / 20.) ** 2 <= 1; b |= cv.pmask([(118, 26), (136, 18), (146, 8), (150, 22), (152, 32), (136, 36), (118, 42)]); cv.a[b] = 0
    cv.circ(46, 30, 3, 3); cv.circ(45, 30, 1.4, 0); cv.line([(30, 38), (40, 43), (54, 42)], 1.2, 1); cloud(cv, 58, 0, CL_MID, 19, 2, 0)
    for x in range(36, 116, 8): cv.line([(x, 54), (x - 3, 60)], 1.2, 2)
    cv.setpal(0, 64, 160, 16, 1); cv.rect(0, 64, 160, 16, 2); cv.rect(0, 64, 160, 1, 0); cv.pat(SHEAF, 0, 67, {"#": 3}, 8); cv.rect(0, 76, 160, 4, 0); return cv, [[0x0F, 0x11, 0x31, 0x30], [0x0F, 0x11, 0x27, 0x38], [0x0F] * 4]


def p2():      # 森のきのこの家，雨
    cv = pic(1); cv.pat(ZIG2, 0, 0, {"#": 0}, 8)
    for y in range(6, 64, 8): cv.pat(RAIN, 0, y, {"#": 2}, 8)
    for x in (8, 32, 152): pine(cv, x, 72, 56, 0)
    cv.rect(44, 16, 64, 64, 1); cv.rect(96, 48, 48, 32, 1)
    for x, h, r in ((79, 24, 28), (124, 14, 15)):
        cv.setpal(48 if r > 20 else 96, 16 if r > 20 else 48, 64 if r > 20 else 48, 64, 1); cv.rect(x - r // 2, 72 - h, r, h, 3); cv.rect(x - r // 2, 72 - h, 1, h, 0); cv.rect(x + r // 2, 72 - h, 1, h, 0)
        m = (cv.Y <= 73 - h) & (((cv.X - x) / (r + 1.)) ** 2 + ((cv.Y - 73 + h) / (r * .95)) ** 2 <= 1); cv.a[m] = 2; cv.outline(m, 0)
        for a, b, q in ((-.55, -.3, .17), (0, -.62, .2), (.5, -.28, .15)): cv.a[m & ((cv.X - x - a * r) ** 2 + (cv.Y - 73 + h - b * r) ** 2 < (q * r) ** 2)] = 3
        cv.rect(x - 3, 72 - h // 2, 7, h // 2, 0)
    cv.rect(0, 72, 160, 8, 0); return cv, [[0x0F, 0x0C, 0x1C, 0x3B], [0x0F, 0x0C, 0x16, 0x38], [0x0F] * 4]


def p3():      # 谷とふくろうの目
    cv = pic(1); cv.rect(0, 0, 160, 14, 0); cv.pat(STEP, 0, 14, {"#": 0}, 8)
    for x, w, h in ((0, 34, 50), (24, 24, 36), (112, 30, 38), (128, 32, 54)): m = cv.pmask([(x, 80), (x + 4, 80 - h), (x + w - 4, 80 - h), (x + w, 80)]); cv.a[m] = 2; cv.outline(m, 0); [cv.a.__setitem__(m & (cv.Y == 80 - h + j), 0) for j in range(9, h, 9)]
    cv.setpal(48, 16, 64, 64, 1); b = ((cv.X - 79.5) / 28.) ** 2 + ((cv.Y - 56) / 30.) ** 2 <= 1; b |= cv.pmask([(54, 40), (55, 18), (72, 30)]) | cv.pmask([(105, 40), (104, 18), (87, 30)]); cv.a[b] = 0
    for x in (68, 91): cv.circ(x, 46, 9.5, 2); rose(cv, x, 46, 9, 3, 2); cv.circ(x, 46, 4.4, 0); cv.circ(x - 1, 45, 1.3, 3)
    cv.poly([(76, 50), (83, 50), (79.5, 58)], 2); return cv, [[0x0F, 0x27, 0x06, 0x16], [0x0F, 0x27, 0x17, 0x38], [0x0F] * 4]


def p4():      # 夜の窓
    cv = pic(1); cv.rect(0, 0, 160, 10, 0); cv.pat(ZIG, 0, 10, {"#": 0}, 8)
    cv.circ(28, 30, 12, 3); cv.circ(33, 26, 11, 1)
    for x, y in ((56, 22), (12, 54), (146, 28), (44, 44)): rose(cv, x, y, 6, 3, 2)
    cv.setpal(64, 16, 64, 64, 1); cv.rect(64, 16, 64, 64, 0); cv.rect(68, 20, 56, 56, 3); cv.rect(72, 24, 48, 48, 2); 
    girl(cv, 96, 80, -1, False, 0, 3); cv.rect(95, 20, 2, 12, 3); cv.rect(68, 72, 56, 4, 3)
    for i in range(3): cv.spiral(142, 48 + i * 11, 6, 1.2, 1.3, 2); cv.line([(126, 54 + i * 11), (142, 54 + i * 11)], 1.3, 2)
    return cv, [[0x0F, 0x01, 0x11, 0x38], [0x0F, 0x01, 0x27, 0x38], [0x0F] * 4]


def p5():      # 雪の峰の大ジカ
    cv = pic(2); cv.rect(0, 0, 160, 10, 1); cv.pat(ZIG2, 0, 10, {"#": 1}, 8); m = cv.pmask([(0, 80), (80, 44), (160, 80)]); cv.a[m] = 3; cv.outline(m, 0)
    for x, y in ((12, 24), (132, 22)): cv.pat(SNOW, x, y, {"#": 3})
    B = [[(62, 46), (92, 46), (94, 54), (62, 56)], [(88, 50), (98, 32), (106, 34), (96, 54)], [(98, 34), (102, 25), (117, 32), (114, 37), (104, 38)]]
    for x in (64, 70, 87, 92): cv.line([(x, 52), (x, 68)], 3, 0)
    for p in B: cv.poly(p, 0)
    for s, x0 in ((-1, 101), (1, 105)):
        for p in ([(x0, 27), (x0 + s * 8, 20), (x0 + s * 20, 16), (x0 + s * 24, 8)], [(x0 + s * 8, 20), (x0 + s * 6, 10)], [(x0 + s * 16, 17), (x0 + s * 15, 8)]): cv.line(p, 2.4, 0)
    cv.circ(108, 31, 1.2, 3); cv.a[cv.pmask([(60, 47), (56, 52), (62, 53)])] = 0; return cv, [[0x0F, 0x22, 0x32, 0x30], [0x0F] * 4, [0x0F] * 4]


def p6():      # オーロラと，ぬう手
    cv = pic(0); t = 14 + 6 * np.sin(cv.X / 160 * 9); d = (cv.Y - t) / 34.; cv.a[(d > 0) & (d < 1) & (cv.X % 4 != 3)] = 1; cv.a[(d > 0) & (d < .62) & (cv.X % 4 != 3)] = 2; cv.a[(d > -.08) & (d < .12)] = 3
    cv.setpal(80, 48, 80, 32, 1); h = cv.pmask([(160, 50), (124, 46), (104, 50), (98, 55), (108, 58), (122, 56), (112, 64), (118, 68), (132, 64), (160, 74)]); cv.a[h] = 3; cv.outline(h, 0); cv.line([(118, 57), (128, 55)], 1, 0); cv.line([(120, 66), (130, 62)], 1, 0)
    cv.rect(142, 48, 18, 26, 2); cv.pat(DIA, 144, 57, {"#": 3}); cv.line([(100, 54), (78, 34)], 1.6, 3); pts = [(78, 34), (66, 26), (52, 40), (40, 28), (24, 38), (10, 26), (0, 32)]
    for k in range(len(pts) - 1): cv.line(pts[k:k + 2], 1, 3)
    cv.rect(0, 76, 160, 4, 0); cv.pat(WAVE[:3], 0, 70, {"#": 1}, 8); return cv, [[0x0F, 0x1C, 0x2B, 0x24], [0x0F, 0x1C, 0x15, 0x37], [0x0F] * 4]


def p7():      # 嵐の目のひと
    cv = pic(1); cv.pat(ZIG2, 0, 0, {"#": 0}, 8)
    for x, y, r in ((24, 28, 17), (136, 28, 17), (14, 62, 13), (146, 62, 13), (44, 56, 11), (116, 56, 11)): cv.circ(x, y, r + 1, 2); cv.spiral(x, y, r - 1, 2.2, 1.6, 0)
    cv.setpal(48, 0, 64, 80, 1); cv.circ(79.5, 38, 26, 2); b = cv.pmask([(79, 14), (88, 24), (90, 38), (104, 80), (55, 80), (69, 38), (71, 24)]); cv.a[b] = 0; cv.a[((cv.X - 79.5) / 7) ** 2 + ((cv.Y - 29) / 8) ** 2 <= 1] = 3
    cv.poly([(68, 20), (66, 8), (73, 14), (79.5, 5), (86, 14), (93, 8), (91, 20)], 3); cv.line([(75, 30), (78, 31)], 1, 0); cv.line([(82, 31), (85, 30)], 1, 0)
    for k in range(4): cv.line([(48, 46 + k * 9), (64 + k * 2, 52 + k * 7), (96, 47 + k * 9), (112, 52 + k * 8)], 1, 3)
    return cv, [[0x0F, 0x04, 0x14, 0x34], [0x0F, 0x04, 0x27, 0x38], [0x0F] * 4]


def p8():      # ふたりでぬう
    cv = pic(2); cv.rect(0, 0, 160, 8, 1); cv.pat(ZIG2, 0, 8, {"#": 1}, 8); rose(cv, 79.5, 27, 15, 3, 1); cv.setpal(16, 16, 48, 64, 1); cv.setpal(96, 16, 48, 64, 2)
    girl(cv, 42, 76, 1, True, 1, 3); b = cv.pmask([(118, 18), (128, 26), (130, 42), (142, 76), (100, 76), (108, 42), (109, 26)]); cv.a[b] = 1; cv.outline(b, 0); cv.a[((cv.X - 118) / 8) ** 2 + ((cv.Y - 31) / 9) ** 2 <= 1] = 3; cv.poly([(108, 23), (107, 12), (113, 17), (118.5, 9), (124, 17), (130, 12), (129, 23)], 3); cv.outline(cv.pmask([(108, 23), (107, 12), (113, 17), (118.5, 9), (124, 17), (130, 12), (129, 23)]), 0)
    cv.rect(113, 29, 2, 4, 0); cv.rect(119, 29, 2, 4, 0); cv.line([(113, 37), (118, 38)], 1, 0); cv.line([(110, 48), (94, 40)], 5, 0); cv.line([(110, 48), (94, 40)], 3, 1); cv.line([(60, 38), (72, 46), (86, 44), (94, 39)], 1.2, 0); cv.pat(DIA[:7], 104, 66, {"#": 3}); cv.pat(DIA[:7], 112, 66, {"#": 3}); cv.pat(DIA[:7], 120, 66, {"#": 3}); cv.pat(DIA[:7], 128, 66, {"#": 3})
    cv.rect(0, 76, 160, 4, 0); return cv, [[0x0F, 0x26, 0x37, 0x30], [0x0F, 0x16, 0x37, 0x30], [0x0F, 0x14, 0x37, 0x30]]


PICS = [p0, p1, p2, p3, p4, p5, p6, p7, p8]
STORYPIC = ["ST%d" % i for i in range(9)]


def put_text(cv, s, x, y, c, o=None, en=False):
    import font as FT
    m = np.zeros((cv.h, cv.w), bool)
    for ch in s:
        if ch not in " 　":
            b, d = FT.split(ch, en); m[y:y + 8, x:x + 8] |= FT.GL[b] > 0
            if d: m[y - 5:y + 3, x + 0:x + 8] |= FT.GL[d] > 0
        x += 8
    if o is not None:
        e = np.zeros_like(m)
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1): e |= np.roll(np.roll(m, dy, 0), dx, 1)
        cv.a[e] = o
    cv.a[m] = c


def logo():
    cv = Cv(256, 96, 1); cv.pat(DIA, 0, 4, {"#": 2}, 8); cv.pat(ZIG2, 0, 16, {"#": 2}, 8); cv.rect(0, 20, 256, 76, 2);  rose(cv, 128, 46, 34, 3, 2)
    x = 16
    for ch, z, w in (("風", 1.42, 5), ("待", 1.42, 5), ("ち", 1.0, 4.2), ("の", 1.0, 4.2), ("砦", 1.42, 5)):
        kanji(cv, ch, x, 24 + (12 if z < 1.2 else 0), z, w, 3, 0); x += 50 if z > 1.2 else 34
    put_text(cv, "スタートで　はじまる", 24, 86, 3, 0); put_text(cv, "SELECT　English".replace("　", " "), 128, 86, 3, 0, True); return cv


def logo_en():
    cv = Cv(256, 96, 1); cv.pat(DIA, 0, 4, {"#": 2}, 8); cv.pat(ZIG2, 0, 16, {"#": 2}, 8); cv.rect(0, 20, 256, 76, 2); rose(cv, 128, 50, 32, 3, 2)
    x = 16
    for ch in "KAZEMACHI": kanji(cv, ch, x, 24, .86, 4.6, 3, 0); x += 15 if ch == "I" else 27 if ch == "M" else 25.5
    x = 86
    for ch in "KEEP": kanji(cv, ch, x, 54, .92, 5, 3, 0); x += 24
    put_text(cv, "She mends", 8, 63, 3, 0, True); put_text(cv, "the sky", 188, 63, 3, 0, True)
    put_text(cv, "START Begin", 24, 85, 3, 0, True); put_text(cv, "SELECT", 144, 85, 3, 0, True); put_text(cv, "にほんご", 200, 86, 3, 0); return cv


def endpic(en=False):
    """命の木：八つの空の花が咲く"""
    cv = Cv(256, 96, 2); cv.rect(0, 0, 256, 12, 1); cv.pat(ZIG2, 0, 12, {"#": 1}, 8); cv.pat(DIA, 0, 2, {"#": 3}, 8)
    cv.line([(128, 95), (128, 30)], 4, 0); cv.line([(128, 95), (128, 30)], 1.6, 1)
    for s in (-1, 1):
        for y0, x1, y1 in ((78, 88, 52), (62, 60, 32), (86, 112, 80), (50, 30, 24)):
            pts = [(128 + s * x1 * t, y0 + (y1 - y0) * t ** 1.7) for t in [i / 10 for i in range(11)]]; cv.line(pts, 3.4, 0); cv.line(pts, 1.2, 1)
            for t in (3, 6, 8): a, b = pts[t]; cv.a[((cv.X - a) / 5) ** 2 + ((cv.Y - b + 5) / 3) ** 2 <= 1] = 0; cv.a[((cv.X - a) / 3.6) ** 2 + ((cv.Y - b + 5) / 1.8) ** 2 <= 1] = 3
            X, Y = 128 + s * x1, y1; cv.circ(X, Y, 13, 0); cv.circ(X, Y, 11.6, 1); rose(cv, X, Y, 11, 3, 2)
    cv.circ(128, 27, 14.6, 0); cv.circ(128, 27, 13, 3); rose(cv, 128, 27, 12.4, 1, 0); put_text(cv, *(("The End", 100, 66, 3, 0, True) if en else ("おわり", 116, 66, 3, 0))); return cv


def make(scr, G):
    page, tileset_, NT, SCR, C, text, bandlist, SPR, FTI = (G[k] for k in ("page", "tileset", "NT", "SCR", "CONST", "text", "bandlist", "SPR", "FTI")); f0 = G["f0"]
    S1 = SCR[G["STG"][0]]; g = lambda b: np.frombuffer(b[:960], np.uint8).reshape(30, 32); a1, b1 = g(S1[1]), g(S1[2]); b1b = S1[4]
    def scene(name, pic, pal, stage, h=96, words=(), font=False, share=None):
        """上に絵か字（h 行），下に動く景色：山 48，砦 80，里"""
        SS = SCR[G["STG"][stage - 1]]; A, B = g(SS[1]), g(SS[2]); b = SS[4]; n, m = NT(0, 0), NT(0, 0); r = h // 8
        if pic is not None:
            # share=同じ絵の表を使う相手（言葉ちがい）
            tl, mps = tileset([pic.a] + ([share.a] if share else []), 256, name=name); mp = mps[0]; pb = page(chrdata(tl, 4096), 4); n.t[:r] = mp.reshape(-1, 32); n.p[:r // 2] = pic.pal[:r // 2]; tb = [(h, 0, 0, pb, pb + 2, 0, 0x1E)]
        else: tb = [(h, 0, 0, f0, f0 + 2, 0, 0x1E)]; n.p[:r // 2] = 3
        for s, x, y, *en in words: text(n, s, x, y, bool(en))
        for N, Q in ((n, A), (m, B)): N.t[12:18] = Q[10:16]; N.t[18:28] = Q[16:26] if N is n else 1; N.t[28:30] = Q[26:28]
        n.p[6:9] = m.p[6:9] = 1; n.p[9:14] = G["FP"][stage]; n.p[14] = m.p[14] = 3
        sk, fo, tw = b[3], b[-2], b[-1]
        if h == 96: bs = tb + [(48, 0, 96, sk[3], sk[4], 2, 0x1E), (80, 0, 144, fo[3], fo[4], 0, 0x1E), (16, 0, 224, tw[3], tw[4], 1, 0x1E)]
        C["SCR_" + name] = len(SCR); SCR.append((name, n.bytes(), m.bytes(), sum(pal, []) + SPR, bandlist(bs)))
    pal = [list(S1[3][i:i + 4]) for i in range(0, 16, 4)]
    lg = logo(); scene("TITLE", lg, pal, 1); scene("TITLE_E", logo_en(), pal, 1)
    dp = [[0x0F, 0x16, 0x27, 0x37], [0x0F, 0x37, 0x1A, 0x2A], [0x0F, 0x37, 0x07, 0x27], [0x0F, 0x37, 0x16, 0x30]]
    ej, ee = endpic(), endpic(True); scene("END", ej, dp, 1, share=ee)
    nt = SCR[-1]; tl, (mj, me) = tileset([ej.a, ee.a], 256, name="END", quiet=True); q = np.frombuffer(nt[1], np.uint8).copy(); assert (q[:384] == mj).all(); q[:384] = me; C["SCR_END_E"] = len(SCR); SCR.append(("END_E", q.tobytes()) + nt[2:])
    # 結果：字と砦
    n = lambda y, x: 0x2000 + y * 32 + x
    C.update(RS_TOWN=n(6, 14), RS_CHAIN=n(8, 14), RS_SCORE=n(10, 11), RS_RANK=n(6, 23))
    rp = [[0x0F, 0x37, 0x16, 0x30], [0x0F, 0x37, 0x1C, 0x2C], [0x0F, 0x37, 0x07, 0x27], [0x0F, 0x37, 0x16, 0x30]]
    scene("RESULT", None, rp, 1, 96, [("そらが　つながった", 11, 3), ("まちのひ", 5, 6), ("れんさ", 5, 8), ("てん", 5, 10)])
    scene("RESULT_E", None, rp, 1, 96, [("The sky is whole again", 5, 3, 1), ("Lamps", 5, 6, 1), ("Chain", 5, 8, 1), ("Score", 5, 10, 1)])
    op = [[0x0F, 0x01, 0x16, 0x30], [0x0F, 0x01, 0x0C, 0x0F], [0x0F, 0x01, 0x07, 0x17], [0x0F, 0x01, 0x16, 0x30]]
    scene("OVER", None, op, 5, 96, [("まちの　ひが　きえてしまった", 8, 3), ("でも　いとは　まだ　きれていない", 7, 6), ("もういちど　かぜを　よもう", 9, 9)])
    scene("OVER_E", None, op, 5, 96, [("The lamps have gone out", 4, 3, 1), ("but the thread still holds", 3, 6, 1), ("Read the wind once more", 4, 9, 1)])
    # 支度：難しさ・空・言葉
    AR = [(a, x, y) for y in (3, 7, 9) for a, x in (("◀", 10), ("▶", 27))]
    scene("MENU", None, rp, 1, 96, AR + [("むずかしさ", 4, 3), ("そら", 4, 7), ("ことば", 4, 9), ("にほんご", 11, 9), ("スタートで　はじまる", 11, 11)])
    scene("MENU_E", None, rp, 1, 96, AR + [("Skill", 4, 3, 1), ("Sky", 4, 7, 1), ("Words", 4, 9, 1), ("English", 11, 9, 1), ("Press START to begin", 6, 11, 1)])
    for k in ("MENU", "MENU_E"): i = C["SCR_" + k]; q = np.frombuffer(SCR[i][1], np.uint8).copy(); q[32:64] = FTI["border"]; SCR[i] = (SCR[i][0], q.tobytes()) + SCR[i][2:]
    # 物語
    for i, f in enumerate(PICS):
        cv, pl = f(); tl, (mp,) = tileset([cv.a], 128, name="物語%d" % i); pb = page(chrdata(tl, 2048), 2); a = NT(0, 3); a.t[4:14, 6:26] = mp.reshape(10, 20)
        a.p[2:7, 3:13] = cv.pal; bd = FTI["border"]; a.t[2, 5:27] = bd; a.t[15, 5:27] = bd
        bs = bandlist([(20 * 1 + 4, 0, 0, f0, f0 + 2, 0, 0x1E), (96, 0, 24, pb, f0 + 2, 0, 0x1E), (120, 0, 120, f0, f0 + 2, 0, 0x1E)])
        C["SCR_ST%d" % i] = len(SCR); SCR.append(("ST%d" % i, a.bytes(), None, sum(pl, []) + [0x0F, 0x10, 0x16, 0x30] + SPR, bs))


if __name__ == "__main__":
    im = []
    for f in PICS: cv, p = f(); im.append(show(cv.a, cv.pal, p + [[0] * 4])); tileset([cv.a], 128, name=f.__name__)
    A = np.vstack([np.hstack(im[i:i + 3]) for i in (0, 3, 6)]); save(A, "../../.cache/kazemachi/m.png", 3)
    l, e = logo(), endpic(); tileset([l.a], 256, name="logo"); tileset([e.a], 256, name="end")
    save(np.hstack([show(l.a, l.pal, [[0x0F, 0x04, 0x26, 0x37]] * 4), show(e.a, e.pal, [[0x0F, 0x16, 0x27, 0x37]] * 4)]), "../../.cache/kazemachi/m2.png", 3)
