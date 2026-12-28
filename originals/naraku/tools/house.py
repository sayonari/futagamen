"""芝居小屋の共通の絵：上の一文字幕と表示，舞台のへり，客席（3 コマ），引幕，掛け声"""
from gfx import *
RD, CR = 0x16, 0x37
P0 = [0x01, K, RD, CR]
G = {}
G["LAN1"] = asc("""
..wwww..
.rrrrrr.
rrwrrrrr
#w#####r
rwrwwrrr
rwwrrwrr
#w#ww##r
rrwwwwrr
""")
G["LAN1b"] = asc("""
rrrwwrrr
#r#ww##r
rrwrrwrr
rrrrrrrr
.######.
.rrrrrr.
..wwww..
...ww...
""")
G["LAN0"] = asc("""
..rrrr..
........
r......r
........
r......r
........
r......r
........
""")
G["LAN0b"] = asc("""
r......r
........
r......r
........
........
.r....r.
..rrrr..
........
""")
G["FACE"] = asc("""
.##.######.##...
#ww##wwww##ww#..
.#############..
##wwwwwwwwww###.
###rwwwwwwr####.
##wwrrwwrrww###.
##w#wwrrww#w###.
##ww##ww##ww##..
.#w#w#ww#w#w##..
.#wwwwrrwwww#...
.#wrwwwwwwrw#...
.#wrr####rrw#...
..#wwrrrrww#....
...#wwwwww#.....
....######......
................
""")
G["FAN"] = asc("""
.....rrrrrr.....
...rrwwwwwwrr...
..rwwwwrrwwwwr..
.rwwwwrrrrwwwwr.
rwwwwwrrrrwwwwwr
.rwwwwwrrwwwwwr.
.rrwwwwwwwwwwrr.
...rrwwwwwwrr...
.....rwwwwr.....
......rwwr......
......rwwr......
.......rr.......
.......ww.......
......wwww......
................
................
""")


def gauge():
    o = []
    for k in range(5):
        a = np.ones((8, 8), np.uint8); a[1:7] = 1; a[1, :] = a[6, :] = 2
        for c in range(4):
            if c < k: a[2:6, c * 2] = 3
            else: a[4, c * 2] = 2
        o.append(a)
    return o


def fringe():
    """幕のすそ：房と波形"""
    A = Art(32, 8, 0x01); m = np.zeros((8, 32), bool)
    for x in (0, 16, 32): m |= A.E(x + 7.5, -1, 8.4, 7.4)
    A.f(m, RD, K); A.a[m & (A.Y == 0)] = CR; A.a[m & (A.Y == 2) & (A.X % 4 < 2)] = CR
    for x in (0, 16): A.a[A.R(x + 15, 0, 2, 7)] = CR; A.a[A.R(x + 15, 5, 2, 2)] = K
    return A.a


def floor():
    """舞台のへり：床の線，緋の布，燭台"""
    A = Art(64, 8, RD); A.a[0] = CR; A.a[1] = CR; A.a[2] = K; A.uroko(A.R(0, 3, 64, 5), K, 8); A.a[7] = K; return A.a


def head(A, x, y, kind, up=0, k=0):
    """うしろ姿の客．(x,y)=頭の中心"""
    ks = [(CR, K, "shima"), (K, CR, "dots"), (CR, K, "ichi"), (K, CR, "shima"), (CR, RD, "dots")][k % 5]
    b = A.C([(x - 13, y + 26), (x - 12, y + 13), (x - 5, y + 8), (x + 5, y + 8), (x + 12, y + 13), (x + 13, y + 26)], 6); A.f(b, ks[0], K)
    if ks[2] == "shima": A.shima(b, ks[1], 4)
    elif ks[2] == "dots": A.dots(b, ks[1], 6, 1.3)
    else: A.ichi(b, ks[1], 3)
    if up:
        for s in (-1, 1): A.f(A.L([(x + s * 11, y + 16), (x + s * 13, y - 8)], 6, 4), ks[0], K); A.f(A.E(x + s * 13, y - 11, 2.6, 3), CR, K)
    A.f(A.R(x - 3, y + 4, 7, 6), CR, K)
    if kind == 0:      # 町人まげ
        A.f(A.E(x, y, 8, 8), K); A.a[A.E(x, y - 3.5, 4.2, 4)] = CR; A.f(A.R(x - 1.5, y - 7, 3.4, 9), K); A.f(A.R(x - 3, y + 1, 7, 2), K); A.a[A.R(x - 2, y - 1, 5, 1)] = RD; A.f(A.E(x - 8, y + 1, 1.7, 2.4) | A.E(x + 8, y + 1, 1.7, 2.4), CR, K)
    elif kind == 1:    # 島田まげ
        A.f(A.E(x, y + 1, 9.5, 7.5), K); A.f(A.E(x, y - 7, 6, 4.4), K); A.a[A.R(x - 5, y - 4, 11, 1.8)] = RD; A.a[A.L([(x - 11, y - 9), (x + 10, y - 3)], 1.2)] = CR; A.a[A.E(x - 11, y - 9, 1.8)] = RD
    elif kind == 2:    # 手ぬぐい
        A.f(A.E(x, y, 8.5, 8), CR, K); A.shima(A.E(x, y, 8, 7.5), RD, 4); A.f(A.P([(x - 3, y + 3), (x + 4, y + 3), (x + 7, y + 11), (x + 2, y + 9), (x - 5, y + 11)]), CR, K)
    elif kind == 3:    # 坊や
        A.f(A.E(x, y + 3, 6.5, 6), CR, K); A.f(A.E(x, y - 1, 3.4, 2.6), K); A.a[A.R(x - 1, y - 5, 2, 3)] = RD


PEOPLE = [(9, 12, 0, 0), (30, 10, 1, 1), (51, 13, 2, 3), (71, 14, 3, 4), (90, 11, 0, 2), (112, 12, 1, 3)]
FRONT = [(-2, 34, 1, 4), (20, 33, 0, 1), (42, 35, 2, 0), (62, 33, 1, 2), (82, 36, 3, 0), (102, 33, 0, 3), (126, 34, 1, 4)]
def audience(fr):
    """客席 128x56 をくり返す．fr 0=見る 1=かたむく 2=ばんざい"""
    A = Art(128 + 64, 56, RD); A.a[:] = RD; A.dith(A.Y < 200, K, np.clip((A.Y - 4) / 60., 0, .5))
    for row, L in ((0, PEOPLE), (1, FRONT)):
        for i, (x, y, kd, k) in enumerate(L):
            dx = [0, (1 if (i + row) % 2 else -1), 0][fr]; dy = [0, (i + row) % 2, -2 if (i + row) % 3 else 0][fr]
            for w in (-128, 0, 128): head(A, x + 32 + w + dx, y + dy + 2, kd, fr == 2 and (i + row) % 3 != 1, k)
    return A.a[:, 32:160]
def runway():
    """花道 32x56"""
    A = Art(32, 56, K); m = A.R(3, 0, 26, 56); A.f(m, CR, K); A.shima(m, K, 8, vert=False); 
    for y in range(0, 56, 8): A.a[A.R(3 + (y // 8 % 2) * 9 + 6, y, 1, 8)] = K
    A.a[A.R(3, 0, 2, 56) | A.R(27, 0, 2, 56)] = RD; A.a[A.R(5, 0, 1, 56) | A.R(26, 0, 1, 56)] = K; return A.a
def curtain():
    """定式の三色ではなく，この小屋だけの 黒・柿・生成り の引幕．48 画素で 1 組"""
    A = Art(48, 16, K); A.a[:, 16:32] = RD; A.a[:, 32:48] = CR
    for x in (4, 11): A.a[:, x] = RD; A.a[1::4, x] = K
    for x in (18, 27): A.a[:, x] = K; A.a[1::4, x] = RD
    for x in (34, 43): A.a[:, x] = RD; A.a[1::4, x] = CR
    return A.a
