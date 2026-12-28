"""ボス 4 体（背景の絵として描く．256x128，上 24 行は見えない余白）．frame 0=とじている 1=弱い所が開いた"""
import os, sys, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gfx import *
from scenes import *


def blob(cv, m, fill, line=0): cv.a[m] = fill; cv.outline(m, line)
def ell(cv, x, y, rx, ry): return ((cv.X - x) / rx) ** 2 + ((cv.Y - y) / ry) ** 2 <= 1
def edge(m):
    i = m.copy(); i[1:] &= m[:-1]; i[:-1] &= m[1:]; i[:, 1:] &= m[:, :-1]; i[:, :-1] &= m[:, 1:]; return m & ~i


def outside(a):
    """体の外側（上の端からつながった地の色）だけ"""
    m = np.zeros(a.shape, bool); m[0] = True
    while True:
        n = m.copy(); n[1:] |= m[:-1]; n[:-1] |= m[1:]; n[:, 1:] |= m[:, :-1]; n[:, :-1] |= m[:, 1:]; n &= a == 1; n[0] = True
        if (n == m).all(): return m & (a == 1)
        m = n


def whale(fr):
    """あまふらしクジラ：雨雲を背おった大きな鯨．口の奥の花が弱点"""
    cv = Cv(256, 128, 1); pal = [[0x0F, 0x11, 0x31, 0x30], [0x0F, 0x11, 0x16, 0x30]]
    # 尾
    t = cv.pmask([(178, 74), (206, 64), (216, 40), (232, 34), (228, 56), (246, 62), (240, 74), (214, 80), (186, 96)]); blob(cv, t, 2)
    for k in range(3): cv.line([(196 + k * 8, 84 - k * 4), (204 + k * 8, 66 - k * 6)], 1.2, 3)
    b = ell(cv, 118, 78, 82, 36) & (cv.Y < 113); b |= cv.pmask([(150, 60), (200, 72), (196, 90), (150, 108)]); blob(cv, b, 2)
    # 腹のひだ
    be = b & (cv.Y > 88 + (cv.X - 36) * .02); cv.a[be] = 3; cv.a[be & ((cv.X + (cv.Y - 88) // 2) % 8 == 0)] = 2; cv.a[edge(be) & (cv.Y < 92)] = 0
    # 背の刺繍の帯（赤い糸）
    band = b & (cv.Y >= 64) & (cv.Y < 80) & (cv.X >= 96) & (cv.X < 176); cv.a[band] = 3
    for x in range(96, 176, 16):
        for j, r in enumerate(SNOW):
            for i, ch in enumerate(r):
                if ch == "#" and band[64 + j, x + i]: cv.a[64 + j, x + i] = 2
    cv.setpal(96, 64, 80, 16, 1)
    # 目
    cv.circ(78, 74, 7, 0); cv.circ(78, 74, 5.6, 3); cv.circ(76, 75, 3, 0); cv.a[73, 75] = 3; cv.line([(70, 65), (84, 63)], 2, 0)
    # ひれ
    f = cv.pmask([(112, 100), (140, 98), (150, 120), (128, 124)]); blob(cv, f, 2); cv.line([(122, 102), (132, 119)], 1.2, 0); cv.line([(131, 101), (140, 118)], 1.2, 0)
    # 背の雨雲
    cloud(cv, 74, 28, [(12, 20, 10), (30, 13, 13), (50, 12, 12), (68, 19, 10)], 25, 3, 0, 2)
    # 口
    if fr:
        m = cv.pmask([(32, 82), (64, 84), (70, 96), (58, 110), (40, 104), (30, 92)]); cv.a[m] = 0; cv.outline(m, 3); rose(cv, 50, 95, 10, 3, 2); cv.circ(50, 95, 3, 3)
    else:
        cv.line([(36, 88), (52, 93), (70, 90), (80, 84)], 2.2, 0); cv.a[(np.abs(cv.Y - 92) < 1) & (cv.X > 42) & (cv.X < 66) & (cv.X % 4 == 0)] = 3
    return cv, pal


def owl(fr):
    """いかずちフクロウ：夕やみに広げた翼．ひらいた両目が弱点"""
    cv = Cv(256, 128, 1); pal = [[0x0F, 0x06, 0x17, 0x37], [0x0F, 0x06, 0x27, 0x30]]
    for s in (-1, 1):
        X = lambda x: 128 + s * x if s > 0 else 127 - x
        w = cv.pmask([(X(26), 50), (X(60), 34), (X(96), 30), (X(118), 40), (X(120), 72), (X(108), 96), (X(98), 88), (X(88), 104), (X(76), 94), (X(66), 108), (X(54), 96), (X(40), 104), (X(28), 96)]); blob(cv, w, 2)
        d = np.abs(cv.X - (127.5 + s * 26)); q = cv.Y - 34 - np.abs(d - 60) * .1
        for k, (r0, c) in enumerate(((16, 3), (30, 0), (32, 3), (46, 0))):      # 羽の段
            for i in range(0, 100, 12): e = np.abs(np.hypot(cv.X - X(28 + i), (cv.Y - 34 - r0) * 1.15) - 6.4) < .9; cv.a[e & w & (cv.Y > 34 + r0)] = c
        cv.pat(ZIG, 0, 0, {})
    b = ell(cv, 127.5, 82, 34, 42) & (cv.Y < 123); blob(cv, b, 2)
    h = ell(cv, 127.5, 58, 40, 28); blob(cv, h, 2)
    for s in (-1, 1): e = cv.pmask([(127.5 + s * 14, 38), (127.5 + s * 38, 26), (127.5 + s * 36, 48)]); blob(cv, e, 2); cv.a[cv.pmask([(127.5 + s * 22, 38), (127.5 + s * 35, 31), (127.5 + s * 33, 44)])] = 3
    # 腹の胸あて
    v = ell(cv, 127.5, 102, 22, 24) & (cv.Y < 121) & (cv.Y > 84); cv.a[v] = 3; cv.a[v & ((cv.X + cv.Y) % 6 == 0) | v & ((cv.X - cv.Y) % 6 == 0)] = 2; cv.a[edge(v)] = 0
    cv.setpal(96, 48, 64, 32, 1)
    # 目
    for s in (-1, 1):
        ex = 127.5 + s * 18; cv.circ(ex, 62, 15.4, 0); cv.circ(ex, 62, 14, 2)
        if fr: rose(cv, ex, 62, 13.5, 3, 2); cv.circ(ex, 62, 7, 0); cv.circ(ex, 62, 5.6, 3); cv.circ(ex, 62, 3, 0); cv.a[60, int(ex) - 1] = 3
        else:
            for k in range(5): a = .5 + k * .53; cv.line([(ex + 8 * math.cos(a), 60 + 6 * math.sin(a)), (ex + 12.5 * math.cos(a), 60 + 11 * math.sin(a))], 1.3, 3)
            e = np.abs(np.hypot((cv.X - ex) / 10, (cv.Y - 60) / 7) - 1) < .13; cv.a[e & (cv.Y > 60)] = 0
    k = cv.pmask([(121, 66), (134, 66), (127.5, 80)]); blob(cv, k, 3)
    for s in (-1, 1):
        for i in range(3): cv.line([(127.5 + s * 12 + (i - 1) * 5, 118), (127.5 + s * 12 + (i - 1) * 5, 125)], 2, 0)
    return cv, pal


def elk(fr):
    """つむじの大ジカ：枝角に風を巻く．ひたいの星が弱点"""
    cv = Cv(256, 128, 1); pal = [[0x0F, 0x22, 0x12, 0x30], [0x0F, 0x22, 0x07, 0x30]]
    for s in (-1, 1):
        X = lambda x: 127.5 + s * x
        P = [[(12, 68), (34, 62), (62, 58), (92, 44), (108, 30)], [(40, 61), (44, 44), (38, 32)], [(62, 58), (68, 40), (62, 28)], [(80, 50), (90, 34), (86, 26)], [(96, 42), (116, 44), (122, 36)], [(50, 60), (62, 72), (76, 74)], [(76, 52), (94, 62), (108, 58)]]
        for p in P: cv.line([(X(a), b) for a, b in p], 8, 0)
        for p in P: cv.line([(X(a), b) for a, b in p], 5.4, 2)
        for p in P: cv.line([(X(a), b - 1) for a, b in p], 1.2, 3)
        for x, y, r in ((38, 32, 6), (62, 29, 6), (108, 31, 6), (77, 74, 6)): cv.circ(X(x), y, r + 1.6, 0); cv.circ(X(x), y, r, 3); cv.spiral(X(x), y, r - 1, 1.2, 1.1, 2, d=s)
        e = cv.pmask([(X(18), 74), (X(50), 78), (X(40), 90), (X(18), 86)]); blob(cv, e, 2); cv.a[cv.pmask([(X(22), 78), (X(43), 81), (X(36), 86), (X(22), 83)])] = 3
    m = cv.pmask([(104, 66), (151, 66), (152, 88), (142, 112), (138, 124), (117, 124), (113, 112), (103, 88)]); blob(cv, m, 2); cv.setpal(96, 64, 64, 64, 1)
    n = cv.pmask([(119, 66), (136, 66), (138, 100), (140, 118), (115, 118), (117, 100)]); cv.a[n] = 3
    for y in range(92, 114, 5): cv.a[n & (cv.Y == y) & ((cv.X + y) % 4 < 2)] = 2
    cv.a[ell(cv, 127.5, 118, 11, 5)] = 0; cv.circ(123, 117, 1.4, 3); cv.circ(132, 117, 1.4, 3)
    for s in (-1, 1): ex = 127.5 + s * 16; cv.a[ell(cv, ex, 90, 5.4, 4.2)] = 0; cv.a[ell(cv, ex, 90, 3.6, 2.4)] = 3; cv.circ(ex - s, 90, 1.5, 0); cv.line([(ex - s * 7, 87), (ex + s * 6, 83)], 1.8, 0)
    cv.circ(127.5, 76, 10.5, 0); cv.circ(127.5, 76, 9.2, 3 if fr else 2)
    if fr: rose(cv, 127.5, 76, 9.4, 2, 0); cv.circ(127.5, 76, 2.5, 2)
    else: cv.spiral(127.5, 76, 7, 1.6, 1.2, 0)
    # 胸毛
    return cv, pal


def mother(fr):
    """あらしのはは：渦の髪と稲妻の冠．ひらいた目と胸の灯が弱点"""
    cv = Cv(256, 128, 1); pal = [[0x0F, 0x04, 0x14, 0x34], [0x0F, 0x04, 0x27, 0x38]]
    def curl(cx, cy, r):
        cv.circ(cx, cy, r + 1.3, 0); cv.circ(cx, cy, r, 2); cv.spiral(cx, cy, r - 2.5, 2.1, 1.7, 0); cv.spiral(cx, cy - .8, r - 3.2, 2, 1, 3)
    for cx, cy in ((68, 44), (188, 44), (28, 60), (228, 60), (52, 92), (204, 92)): curl(cx, cy, 20)
    for cx, cy in ((84, 108), (172, 108), (20, 100), (236, 100), (92, 68), (164, 68)): curl(cx, cy, 12)
    f = ell(cv, 127.5, 78, 33, 37); blob(cv, f, 3)
    h = f & (cv.Y < 60 + np.abs(cv.X - 127.5) ** 2 * .02); cv.a[h] = 2; cv.a[edge(h)] = 0
    for k in range(-3, 4): cv.line([(127.5 + k * 9, 44), (127.5 + k * 9.5, 56 + abs(k) * 3)], 1, 0)
    # 冠
    c = cv.pmask([(96, 52), (92, 26), (106, 38), (114, 24), (121, 38), (127.5, 22), (134, 38), (141, 24), (149, 38), (163, 26), (159, 52)]); blob(cv, c, 2); cv.setpal(96, 16, 64, 32, 1)
    for x in (101, 114, 127.5, 141, 154): cv.circ(x, 45, 2.6, 0); cv.circ(x, 45, 1.6, 3)
    for s in (-1, 1):
        ex = 127.5 + s * 14
        if fr: cv.a[ell(cv, ex, 76, 9, 6.5)] = 0; cv.a[ell(cv, ex, 76, 7, 4.8)] = 3; cv.circ(ex, 76, 3.6, 2); cv.circ(ex, 76, 1.8, 0); cv.line([(ex - s * 9, 69), (ex + s * 9, 64)], 2, 0)
        else: e = np.abs(np.hypot((cv.X - ex) / 8.5, (cv.Y - 73) / 5) - 1) < .16; cv.a[e & (cv.Y > 73)] = 0; [cv.line([(ex + k * 4, 78.5), (ex + k * 5, 81.5)], 1, 0) for k in (-1, 0, 1)]
        cv.circ(127.5 + s * 22, 88, 3.4, 2); [cv.line([(127.5 + s * (18 + i * 4), 96), (127.5 + s * (18 + i * 4), 101)], 1.2, 2) for i in range(2)]
    cv.line([(127.5, 80), (125, 88), (129, 89)], 1.3, 0)
    if fr: cv.a[ell(cv, 127.5, 100, 7.5, 5.5)] = 0; cv.a[ell(cv, 127.5, 102, 4.5, 2.6)] = 2
    else: cv.line([(120, 100), (127.5, 102), (135, 100)], 1.6, 0)
    # えり
    n = (cv.Y >= 113) & (np.abs(cv.X - 127.5) < 44 + (cv.Y - 113)); cv.a[n] = 2; cv.outline(n, 0); cv.pat(DIA[:7], 0, 117, {}); 
    for x in range(88, 168, 8):
        for j, r in enumerate(DIA[:7]):
            for i, ch in enumerate(r):
                if ch == "#" and 117 + j < 128: cv.a[117 + j, x + i] = 3
    cv.setpal(80, 112, 96, 16, 1); return cv, pal


# 面：(絵, 色のうち砦・里の後ろの色, 弱点の x,y,幅)
BOSS = {2: (whale, "WHALE", (50 - 128, 95, 18)), 4: (owl, "OWL", (0, 62, 34)), 6: (elk, "ELK", (0, 76, 15)), 8: (mother, "MOTHER", (0, 76, 26))}
if __name__ == "__main__":
    im = []
    for k in (2, 4, 6, 8):
        r = []
        for fr in (0, 1): cv, pal = BOSS[k][0](fr); r.append(show(cv.a, cv.pal, pal + [[0] * 4] * 2)[20:])
        im.append(np.vstack(r))
        a, b = tiles_of(BOSS[k][0](0)[0].a), tiles_of(BOSS[k][0](1)[0].a); ch = {(x.tobytes(), y.tobytes()) for x, y in zip(a, b)}; print(k, "絵の数", len(ch), "動く", sum(x != y for x, y in ch))
    save(np.vstack([np.hstack(im[:2]), np.hstack(im[2:])]), "../../.cache/kazemachi/m.png", 2)
