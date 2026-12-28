"""大一番の相手．画布 256x104（遠見の帯）．f=0 ふつう 1 攻め 2 ひるみ（弱点）"""
from gfx import *
import scenes as SC
RD, CR = 0x16, 0x37


def daruma(f):
    """一：雪だるま——雪をかぶった大達磨"""
    A = Art(256, 104, 0x01); m0 = A.a == 0x01; A.bokashi(m0, K, 0, 34)
    cx, cy = 128, 62; body = A.C([(cx - 62, cy + 8), (cx - 52, cy - 34), (cx, cy - 58), (cx + 52, cy - 34), (cx + 62, cy + 8), (cx + 50, cy + 44), (cx, cy + 56), (cx - 50, cy + 44)], 8)
    A.f(body, RD, K, 2)
    # 衣のひだ（金）
    for s in (-1, 1):
        for k in range(4): A.a[body & A.B([(cx + s * (16 + k * 13), 104), (cx + s * (30 + k * 10), 92 - k * 5), (cx + s * (56 - k * 1), 74 - k * 11)], 2)] = K
        A.f(A.C([(cx + s * 30, 96), (cx + s * 44, 86), (cx + s * 50, 92), (cx + s * 40, 102)], 6), 0x20, K)
    # 顔の窓
    w = A.C([(cx - 40, cy - 6), (cx - 30, cy - 28), (cx, cy - 22), (cx + 30, cy - 28), (cx + 40, cy - 6), (cx + 32, cy + 22), (cx, cy + 32), (cx - 32, cy + 22)], 8); A.f(w, 0x20, K, 2)
    # 眉：鶴
    for s in (-1, 1):
        dy = -3 if f == 1 else (4 if f == 2 else 0)
        A.f(A.C([(cx + s * 5, cy - 8 + dy), (cx + s * 14, cy - 20 + dy), (cx + s * 34, cy - 24 + dy), (cx + s * 37, cy - 17 + dy), (cx + s * 22, cy - 13 + dy), (cx + s * 12, cy - 5 + dy)], 6) & w, K)
        for k in range(4): A.a[w & A.L([(cx + s * (16 + k * 5), cy - 16 + dy), (cx + s * (20 + k * 5), cy - 9 + dy)], 1.6)] = K
    # 目
    for s in (-1, 1):
        ex, ey = cx + s * 17, cy - 1
        if f == 2: A.a[A.L([(ex - 7, ey - 6), (ex + 7, ey + 6)], 3) | A.L([(ex + 7, ey - 6), (ex - 7, ey + 6)], 3)] = K
        else: A.f(A.E(ex, ey, 11, 9), 0x20, K, 2); A.f(A.E(ex - s * 2, ey + 1, 5 if f == 0 else 3.4), K); A.a[A.E(ex - s * 4, ey - 1, 1.5)] = 0x20
        A.a[w & A.B([(ex + s * 12, ey - 6), (ex + s * 14, ey + 4), (ex + s * 6, ey + 12)], 3)] = RD
    A.a[A.B([(cx - 5, cy + 8), (cx - 2, cy + 11), (cx + 2, cy + 11), (cx + 5, cy + 8)], 2)] = K
    # ひげと口
    for s in (-1, 1):
        for k in range(5): A.a[w & A.B([(cx + s * 7, cy + 13), (cx + s * (14 + k * 3), cy + 14 + k * 2), (cx + s * (22 + k * 4), cy + 9 + k * 4)], 1.8)] = K
    if f == 1: A.f(A.E(cx, cy + 21, 13, 8) & w, K, RD); A.f(A.R(cx - 9, cy + 14, 19, 4), 0x20, K)
    elif f == 2: A.a[A.B([(cx - 10, cy + 20), (cx - 5, cy + 16), (cx, cy + 20), (cx + 5, cy + 16), (cx + 10, cy + 20)], 2.4)] = K
    else: A.a[A.B([(cx - 11, cy + 21), (cx, cy + 17), (cx + 11, cy + 21)], 3)] = RD; A.a[A.B([(cx - 11, cy + 19), (cx, cy + 15), (cx + 11, cy + 19)], 1.4)] = K
    # かぶった雪
    n = body & (A.Y < 40 + 5 * np.sin(A.X / 5.2) + 3 * np.sin(A.X / 3.1 + 1)) & ~A.grow(w, 3); A.f(n, 0x20); A.a[A.grow(n) & ~n & body & ~w] = K
    A.a[A.grow(body, 2) & ~body] = K; A.dith(n & (A.Y < 30) & (A.X > cx + 16), 0x21, .4); A.dith(n & (A.Y < 14) & (A.X > cx - 20), 0x21, .25)
    return A


def snowsky(f=0): A = Art(256, 104, 0x01); A.bokashi(A.a == 0x01, K, 0, 34); return A
def zone1():
    """一の大一番の前場：深い雪の原，両わきに石灯籠"""
    A = Art(256, 152, 0x31); SC.drift(A, A.X < 0)
    for x in (14, 92, 164, 242): SC.stonelan(A, x, 150, 0x17, 0x31, K, 0x31)
    SC.zone(A, SC.snowzone(), {"L": 0x31, "K": K, "N": 0x01}); return [A.a[104:]]


def ink(A, m): A.a[A.grow(m, 2) & ~m] = K
def tako(f):
    """二：かねを抱く大蛸"""
    U, O, D, L_ = 0x0C, 0x16, K, CR; A = Art(256, 104, U)
    # うしろの足
    for s in (-1, 1):
        for k, (p, w) in enumerate((([(30, 66), (70, 50), (104, 58), (112, 36), (98, 26)], 15), ([(26, 82), (66, 78), (100, 88), (122, 76), (120, 60)], 14), ([(20, 92), (52, 98), (84, 104)], 16))):
            wob = 0; q = bez([(128 + s * a, b + (wob if j > 1 else 0) * (1 if k % 2 else -1)) for j, (a, b) in enumerate(p)], 8); m = A.L(q, w, 4); A.f(m, O, K, 2)
            for j in range(4, len(q) - 3, 4): x, y = q[j]; A.f(A.E(x, y + w * .28 * (1 - j / len(q)), max(1.4, 3 * (1 - j / len(q)))), CR)
    # 頭
    h = A.C([(74, 66), (66, 34), (84, 4), (128, -10), (172, 4), (190, 34), (182, 66), (160, 84), (128, 88), (96, 84)], 8); A.f(h, O, K, 2)
    for (x, y, r) in ((86, 24, 4), (100, 10, 3), (168, 20, 5), (156, 8, 3), (178, 38, 3)): A.a[A.E(x, y, r, r * .8)] = K if 0 else CR
    # ねじり鉢巻
    b = A.C([(68, 36), (98, 26), (128, 23), (158, 26), (188, 36), (187, 26), (158, 16), (128, 13), (98, 16), (69, 26)], 6) & h; A.f(b, CR, K); A.a[b & ((A.X + A.Y) % 12 < 3)] = RD if 0 else K
    for s in (-1, 1): A.f(A.C([(128 + s * 2, 16), (128 + s * 22, 2), (128 + s * 26, 12), (128 + s * 6, 22)], 5), CR, K)
    # 目
    for s in (-1, 1):
        ex, ey = 128 + s * 26, 50; e = A.C([(ex - 17, ey + 2), (ex - 6, ey - 11), (ex + 8, ey - 11), (ex + 17, ey + 2), (ex + 6, ey + 10), (ex - 8, ey + 10)], 6); A.f(e, CR, K, 2)
        if f == 2: A.a[A.L([(ex + (9 - t * .4) * math.cos(t * .55), ey + (8 - t * .36) * math.sin(t * .55)) for t in range(22)], 2) & e] = K
        else: A.f(A.E(ex - s * 4, ey + 1, 6, 7) & e, K); A.a[A.E(ex - s * 6, ey - 2, 2)] = CR
        A.a[A.L([(ex - s * 19, ey - 8), (ex + s * 15, ey - 19)], 5, 3) & h] = K
    # 口
    A.f(A.E(128, 72, 11 if f == 1 else 8, 9 if f == 1 else 6), O, K, 2); A.f(A.E(128, 73, 6 if f == 1 else 3, 5 if f == 1 else 2.4), K)
    # つりがね（弱い所）
    bm = A.C([(101, 110), (103, 88), (110, 80), (146, 80), (153, 88), (155, 110)], 5); A.f(bm, CR, K, 2); A.a[bm & ((A.Y == 90) | (A.Y == 93))] = K; A.f(A.E(128, 101, 7, 6), RD, K)
    for s in (-1, 1): m = A.B([(128 + s * 52, 82), (128 + s * 38, 98), (128 + s * 22, 97)], 12, 8); A.f(m, O, K, 2); [A.f(A.E(128 + s * (26 + k * 8), 99 - k * 2, 2), CR) for k in range(3)]
    return A
def seasky(f=0): return Art(256, 104, 0x0C)


def kitsune(f):
    """三：千本提灯の大狐"""
    A = Art(256, 104, 0x0F)
    for k in range(9):          # 九つの尾
        a = math.radians(180 + 22.5 * k); x, y = 128 + 116 * math.cos(a), 104 + 96 * math.sin(a); mx, my = 128 + 74 * math.cos(a - .16), 104 + 62 * math.sin(a - .16); m = A.L(bez([(128, 100), (mx, my), (x, y)], 8), 10, 24) | A.E(x, y, 11); A.f(m, 0x27 if k % 2 else CR, 0x07, 2)
        A.f(A.E(x, y, 8), CR if k % 2 else 0x27, 0x07)
    keep = A; A = Art(256, 116, 0x3E)
    # 顔
    for s in (-1, 1): A.f(A.P([(128 + s * 18, 34), (128 + s * 50, -6), (128 + s * 58, 48)]), 0x34 if 0 else CR, 0x07, 2); A.f(A.P([(128 + s * 28, 30), (128 + s * 46, 8), (128 + s * 50, 38)]), 0x27, 0x07)
    h = A.C([(68, 48), (90, 28), (128, 24), (166, 28), (188, 48), (172, 72), (148, 92), (128, 100), (108, 92), (84, 72)], 8); A.f(h, CR, 0x07, 2)
    # 隈と目
    for s in (-1, 1):
        A.a[h & A.B([(128 + s * 8, 34), (128 + s * 22, 38), (128 + s * 44, 34), (128 + s * 56, 44)], 6, 3)] = 0x27; A.a[h & A.B([(128 + s * 54, 56), (128 + s * 36, 72), (128 + s * 24, 86)], 5, 3)] = 0x27
        ex, ey = 128 + s * 27, 54
        if f == 2: A.a[A.B([(ex - 15, ey + 2), (ex, ey + 8), (ex + 15, ey + 2)], 4)] = 0x07; [A.a.__setitem__(A.L([(ex + k * 6, ey + 7), (ex + k * 8, ey + 13)], 2), 0x07) for k in (-1, 0, 1)]
        else: e = A.C([(ex - s * 17, ey + 9), (ex - s * 4, ey - 3), (ex + s * 18, ey - 9), (ex + s * 10, ey + 6)], 6); A.f(e, 0x27, 0x07, 2); A.f(A.E(ex, ey + 1, 3, 6) & e, 0x07)
    A.f(A.E(128, 38, 5, 6), 0x27, 0x07)
    A.f(A.E(128, 82, 6, 4), 0x07); A.a[A.L([(128, 84), (128, 90)], 2)] = 0x07
    if f == 1: A.f(A.C([(106, 88), (128, 91), (150, 88), (140, 106), (116, 106)], 6), 0x07, None); A.f(A.P([(112, 90), (118, 90), (115, 98)]), CR); A.f(A.P([(138, 90), (144, 90), (141, 98)]), CR); A.f(A.E(128, 104, 8, 6), 0x27)
    else: A.a[A.B([(108, 88), (118, 93), (128, 90), (138, 93), (148, 88)], 2.4)] = 0x07
    for s in (-1, 1):
        for k in range(3): A.a[A.L([(128 + s * 30, 82 + k * 3), (128 + s * 60, 76 + k * 7)], 1.4)] = 0x07
    q = A.a[12:116]; keep.a[q != 0x3E] = q[q != 0x3E]; return keep
def foxsky(f=0): return Art(256, 104, 0x0F)


def taisho(f):
    """四：からくり大将・表（鉄の鎧）"""
    A = Art(256, 104, 0x07); G1, G2, GO = 0x00, 0x10, 0x27
    # しころ（8 の倍数の板を段にして重ねる）
    for s_ in (-1, 1):
        for k in range(4):
            x0 = 24 - k * 8 if s_ < 0 else 168; w = 64 + k * 8; m = A.R(x0, 40 + k * 16, w, 14); A.f(m, G1, K); A.a[A.R(x0, 40 + k * 16, w, 3)] = G2; A.a[m & (A.X % 8 == 4) & (A.Y > 45 + k * 16)] = G2
    # 鉢
    m = A.C([(74, 48), (80, 16), (104, -4), (128, -8), (152, -4), (176, 16), (182, 48)], 8) & (A.Y < 48); A.f(m, G2, K, 2)
    for k in range(-3, 4): A.a[m & A.L([(128 + k * 6, -8), (128 + k * 15, 48)], 1.6)] = K; 
    A.f(A.C([(66, 50), (90, 38), (128, 34), (166, 38), (190, 50), (188, 57), (128, 45), (68, 57)], 6), G2, K, 2)
    # 前立て：歯車の三日月
    for s in (-1, 1): A.f(A.C([(128 + s * 6, 34), (128 + s * 34, 20), (128 + s * 52, -10), (128 + s * 40, 6), (128 + s * 22, 14), (128 + s * 6, 18)], 6), GO, K, 2)
    A.f(A.E(128, 26, 13), GO, K, 2); A.f(A.E(128, 26, 6), K)
    for k in range(8): a = k * math.pi / 4; A.f(A.E(128 + 15 * math.cos(a), 26 + 15 * math.sin(a), 2.6), GO)
    # 面頬
    b = A.C([(82, 52), (128, 48), (174, 52), (172, 78), (150, 104), (106, 104), (84, 78)], 6); A.f(b, G2, K, 2)
    for s in (-1, 1):
        ex = 128 + s * 24; e = A.C([(ex - 15, 62), (ex, 54), (ex + 15, 62), (ex, 68)], 5); A.f(e, K, K, 2); A.f(A.E(ex + (0 if f != 2 else 0), 61, 6 if f != 1 else 8, 5), GO if f != 2 else G2); A.f(A.E(ex, 61, 2.4), K); A.a[A.L([(128 + s * 6, 56), (128 + s * 42, 46)], 4)] = K
        for k in range(3): A.a[b & A.B([(128 + s * 18, 76 + k * 3), (128 + s * 34, 74 + k * 7), (128 + s * 46, 66 + k * 9)], 1.6)] = K
    A.f(A.P([(120, 60), (136, 60), (142, 76), (114, 76)]), G1, K)
    mo = A.R(106, 82, 44, 9 if f != 1 else 18) & (A.Y < 104); A.f(mo, K, K); A.shima(mo & ((A.Y < 86) | (A.Y > (88 if f != 1 else 95))), G2, 8, 6)
    for s in (-1, 1): A.f(A.E(128 + s * 52, 84, 9), G1, K); A.a[A.E(128 + s * 52, 84, 4)] = K
    return A
def taishoback(f):
    """四：からくり大将・裏（木の歯車と，大きなぜんまい）"""
    A = Art(256, 104, 0x07); G1, GO = 0x00, 0x27
    for s_ in (-1, 1): A.f(A.R(128 + (56 if s_ > 0 else -104), 40, 48, 64), 0x17, K, 2); A.a[A.R(128 + (56 if s_ > 0 else -104), 40, 48, 64) & (A.Y % 16 < 2)] = K; A.a[A.R(128 + (56 if s_ > 0 else -104), 40, 48, 64) & (A.Y % 16 == 2)] = CR
    b = A.C([(60, 116), (62, 40), (74, 6), (128, -14), (182, 6), (194, 40), (196, 116)], 6); b |= np.roll(b[:, ::-1], 1, 1); A.f(b, 0x17, K, 2)
    q = A.R(80, 16, 96, 100) | (A.E(128, 17, 48, 13) & (A.Y < 17)); A.f(q, K, CR); A.a[A.grow(q, 2) & ~A.grow(q)] = K
    SC.cog(A, 96, 88, 10, 8, 0x17, K, 0, None, CR); SC.cog(A, 160, 88, 10, 8, 0x17, K, 0, None, CR)
    k = [1, .3, 1][f]; A.f(A.R(121, 52, 15, 30), GO, K, 2)
    for q in (-1, 1): A.f(A.E(128 + q * 23 * k, 40, 21 * k + 1, 16), GO, K, 2); A.f(A.E(128 + q * 23 * k, 40, max(1, 12 * k), 8), K, None)
    A.f(A.E(128, 40, 8), GO, K, 2); A.f(A.E(128, 80, 13), GO, K, 2); A.f(A.E(128, 80, 5), K)
    if f == 2: A.a[A.E(128, 80, 5)] = 0x10
    if 0: [A.a.__setitem__(A.L([(128 + 17 * math.cos(q), 80 + 17 * math.sin(q)), (128 + 26 * math.cos(q), 80 + 26 * math.sin(q))], 2.4), GO) for q in np.arange(.4, 6.2, .785)]
    return A


def usagi(f):
    """五：月の大うさぎ"""
    A = moonsky()
    # 耳
    for s in (-1, 1):
        q = [(128 + s * 16, 40), (128 + s * 30, 6), (128 + s * 42, -20), (128 + s * 58, -4), (128 + s * 46, 40)]; m = A.C(q, 8); A.f(m, CR, K, 2); q2 = [(128 + (a - 128 - s * 32) * .5 + s * 32, 20 + (b - 20) * .6) for a, b in q]; 
        A.f(A.C(q2, 8), RD)
    # からだ（袖と杵）
    A.f(A.C([(52, 110), (70, 84), (100, 78), (156, 78), (186, 84), (204, 110)], 6), RD, K, 2)
    h = A.C([(74, 56), (90, 34), (128, 28), (166, 34), (182, 56), (170, 84), (128, 96), (86, 84)], 8); A.f(h, CR, K, 2)
    # えぼし
    A.f(A.C([(108, 34), (110, 8), (124, -10), (142, -4), (148, 34)], 6), K, CR)
    A.a[A.L([(108, 33), (148, 33)], 3)] = RD
    for s in (-1, 1):
        ex, ey = 128 + s * 26, 56
        if f == 2: A.a[A.L([(ex - 8, ey - 6), (ex + 6, ey), (ex - 8, ey + 6)][::1] if s < 0 else [(ex + 8, ey - 6), (ex - 6, ey), (ex + 8, ey + 6)], 3.4)] = K
        else: A.f(A.E(ex, ey, 11, 11), K); A.f(A.E(ex, ey, 8.4, 8.4), RD); A.f(A.E(ex, ey + 1, 4.4), K); A.a[A.E(ex - 3, ey - 4, 2)] = CR; A.a[A.L([(ex - s * 14, ey - 10), (ex + s * 12, ey - 17)], 4.4, 3)] = K
        for k in range(3): A.a[h & A.L([(128 + s * 24, 74 + k * 3), (128 + s * 50, 68 + k * 7)], 1.4)] = K
    A.f(A.P([(122, 66), (134, 66), (128, 72)]), K); A.a[A.L([(128, 72), (128, 77)], 1.6)] = K
    if f == 1: A.f(A.E(128, 84, 11, 8), K, None); A.f(A.R(122, 76, 13, 7), CR, K); A.a[A.R(128, 76, 1, 7)] = K
    else: A.a[A.B([(116, 77), (122, 81), (128, 77), (134, 81), (140, 77)], 2)] = K
    # 杵
    k = {0: 0, 1: -14, 2: 10}[f]; A.f(A.L([(206, 104), (222, 44 + k)], 7), CR, K, 2); A.f(A.P([(194, 30 + k), (250, 40 + k), (246, 60 + k), (190, 50 + k)]), RD, K, 2); A.a[A.L([(202, 33 + k), (199, 51 + k)], 2) | A.L([(240, 39 + k), (237, 57 + k)], 2)] = CR
    return A
def moonsky(f=0): A = Art(256, 104, 0x02); SC.snowdots(A, A.Y < 200, 0x32, 5, 90); return A


def nushi(f):
    """六：奈落の主——舞台そのものの顔．幕の眉，提灯の目，せりの歯"""
    A = Art(256, 104, 0x06)
    for y in range(0, 104, 8): A.a[A.R(0, y, 256, 1)] = K
    for x in range(0, 256, 32): A.a[A.R(x + 7, 0, 1, 104)] = K; 
    A.a[A.R(0, 0, 256, 104) & (A.a == 0x06)] = 0x06
    # 額の梁と隈取り
    for s in (-1, 1):
        A.f(A.B([(128 + s * 6, 48), (128 + s * 30, 34), (128 + s * 70, 26), (128 + s * 124, 38)], 13, 9), 0x16, K, 2); A.f(A.B([(128 + s * 26, 78), (128 + s * 64, 80), (128 + s * 98, 64), (128 + s * 122, 70)], 10, 6), 0x16, K, 2)
        # 眉＝ちぎれた引幕
        dy = 0; e = A.C([(128 + s * 10, 34 + dy), (128 + s * 40, 6 + dy), (128 + s * 92, -2 + dy), (128 + s * 122, 14 + dy), (128 + s * 112, 26 + dy), (128 + s * 98, 18 + dy), (128 + s * 84, 28 + dy), (128 + s * 70, 18 + dy), (128 + s * 54, 32 + dy), (128 + s * 40, 26 + dy), (128 + s * 24, 40 + dy)], 5); A.f(e, K, 0x27); A.a[e & (A.X % 16 < 4)] = 0x16
        # 目＝大提灯
        ex, ey = 128 + s * 56, 54; m = A.E(ex, ey, 26, 17); A.f(m, 0x27, K, 2)
        if f == 2: A.a[m & (A.Y < ey + 3)] = 0x16; A.a[m & (np.abs(A.Y - ey - 3) < 1.5)] = K
        else: A.a[m & (np.mod(A.Y - ey, 7) < 1)] = 0x16; A.f(A.E(ex - s * 7, ey + 1, 8, 10), K); A.a[A.E(ex - s * 10, ey - 3, 2.4)] = 0x27
        A.f(A.R(ex - 10, ey - 19, 21, 4) | A.R(ex - 10, ey + 16, 21, 4), K, 0x27)
    # 鼻＝滑車
    A.f(A.C([(112, 72), (120, 52), (128, 48), (136, 52), (144, 72), (128, 78)], 6), 0x16, K, 2); A.f(A.E(120, 71, 3.4), K); A.f(A.E(136, 71, 3.4), K)
    # 口＝開いた奈落，せりの歯
    if f == 0: mo = A.C([(60, 96), (92, 84), (128, 87), (164, 84), (196, 96), (164, 104), (92, 104)], 6)
    elif f == 1: mo = A.C([(56, 100), (84, 82), (128, 80), (172, 82), (200, 100), (196, 112), (60, 112)], 6)
    else: mo = A.C([(70, 90), (98, 84), (128, 82), (158, 84), (186, 90), (170, 112), (86, 112)], 6)
    A.f(mo, K, 0x27, 2); t = mo & (A.Y < (91 if f == 0 else 92)); A.a[t & (A.X % 16 > 2)] = 0x27
    if f: A.f(A.E(128, 106, 30, 10) & mo, 0x16)
    return A
def nushisky(f=0):
    A = Art(256, 104, 0x06)
    for y in range(0, 104, 8): A.a[A.R(0, y, 256, 1)] = K
    for x in range(0, 256, 32): A.a[A.R(x + 7, 0, 1, 104)] = K
    return A


# 名前: (描く関数, 色 P1..P3（空の色と 0 組は幕の色），弱い所 x,y,半幅,半高，前場)
BOSS = {
 2: dict(f=tako, pal=[[0x0C, K, RD, CR], [0x0C, K, 0x1C, 0x20], [0x0C, K, 0x2C, CR], [0x0C, K, 0x17, 0x2C]], weak=(128, 96, 30, 22), sky=seasky),
 3: dict(f=kitsune, pal=[[0x0F, K, RD, CR], [0x0F, 0x07, 0x27, CR], [0x0F, 0x07, 0x27, CR], [0x0F, 0x07, 0x17, 0x27]], weak=(128, 78, 44, 34), sky=foxsky),
 4: dict(f=taisho, back=taishoback, pal=[[0x07, K, RD, CR], [0x07, K, 0x00, 0x10], [0x07, K, 0x10, 0x27], [0x07, K, 0x17, CR]], weak=(128, 90, 40, 34)),
 5: dict(f=usagi, pal=[[0x02, K, RD, CR], [0x02, K, 0x22, 0x32], [0x02, K, 0x22, CR], [0x02, K, 0x22, 0x32]], weak=(128, 84, 50, 40), sky=moonsky),
 6: dict(f=nushi, pal=[[0x06, K, RD, CR], [0x06, K, 0x16, 0x27], [0x06, K, 0x07, 0x17], [0x06, K, 0x17, CR]], weak=(128, 112, 56, 26), sky=nushisky),
 1: dict(f=daruma, pal=[[0x01, K, RD, CR], [0x01, K, 0x21, 0x20], [0x01, K, RD, 0x20], [0x01, K, 0x17, 0x31]], weak=(128, 96, 40, 30), sky=snowsky, zone=zone1),
}
if __name__ == "__main__":
    import sys; rows = []
    for n in map(int, sys.argv[2].split(",")):
        o = []; P = BOSS[n]["pal"]; T = set()
        for fn in (BOSS[n]["f"],) + ((BOSS[n]["back"],) if "back" in BOSS[n] else ()):
            for f in (0, 1, 2): A = fn(f); q, at = quant(np.vstack([A.a, np.full((8, 256), P[0][0], np.uint8)]), P, "%d/%d" % (n, f)); o.append(show(q, at, P)[:104]); T |= {t.tobytes() for t in tiles_of(q)}
        print("   絵", len(T)); [rows.append(np.hstack(o[i:i + 3])) for i in range(0, len(o), 3)]
    save(np.vstack(rows), sys.argv[1], 2)
