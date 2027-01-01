"""魂斗羅スピリッツ（日本版）の ROM の中の，圧縮された絵と地図を読む．番地は NOTES.md の「ROM の中の表」．R は見出しを除いた 1MB"""
import numpy as np


def off(a): return (a >> 16 & 0x1F) * 0x8000 + (a & 0x7FFF)
def unpack(R, o, limit=None):
    """LZ：はじめの 2 バイトが長さ．1KB の輪の控えから写す"""
    end = o + (R[o] | R[o + 1] << 8); p = o + 2; out = bytearray(0x400)
    while p < end and (limit is None or len(out) - 0x400 < limit):
        c = R[p]; p += 1
        if c < 0x80:
            n = (c >> 2) + 2; s = ((c & 3) << 8 | R[p]) + 0x21 & 0x3FF; p += 1; d = (len(out) - s) & 0x3FF or 0x400
            for _ in range(n): out.append(out[-d])
        elif c < 0xA0: n = c & 31; out += R[p:p + n]; p += n
        elif c < 0xC0:
            for v in R[p:p + (c & 31) + 2]: out.append(0); out.append(v)
            p += (c & 31) + 2
        elif c < 0xE0: out += bytes([R[p]]) * ((c & 31) + 2); p += 1
        else: out += bytes((c & 31) + 2)
    return bytes(out[0x400:])
def rgb(b): v = np.frombuffer(b, "<u2").astype(int); return np.stack([(v >> k & 31) * 255 // 31 for k in (0, 5, 10)], -1).astype(np.uint8)
def pal(R, L):
    """色の表 [(番地, 何番から, 数)…] → 256 色"""
    o = np.zeros((256, 3), np.uint8)
    for a, at, n in L: i = off(a); o[at:at + n] = rgb(R[i:i + n * 2])
    return o
def chars(b):
    """4bpp の絵 → (枚数, 8, 8)"""
    a = np.frombuffer(b[:len(b) // 32 * 32], np.uint8).reshape(-1, 32); q = [np.unpackbits(a[:, s:s + 16:2, None], axis=2) for s in (0, 1, 16, 17)]; return q[0] | q[1] << 1 | q[2] << 2 | q[3] << 3


# 横の面：BG1 の 32×32 の絵（2 つ），並び，BG2 の絵，並び，絵の組 4 つ，色，通る画面，上へ進む画面
SIDE = {1: dict(d1=(0xAB064, 0xACDBC), m1=0xAD871, d2=0xAC13B, m2=0xADE6D, c=(0x98000, 0x9998E, 0x9B32D, 0x9CD49), p=0x88152, n=28, up=()),
        3: dict(d1=(0xD8CC4, 0xD9C9E), m1=0xEF5A2, d2=0xD8000, m2=0xDA5E5, c=(0xC8000, 0xC98A2, 0xCAFBF, 0xCC65E), p=0x882FA, n=26, up=(9, 10, 11, 12, 13, 20, 21, 22)),
        4: dict(d1=(0xFEDEA,), m1=0xEF366, d2=0xFF83B, m2=0xFFDB7, c=(0xF8000, 0xF9460, 0xFAC90, 0xFC8E5), p=0x88440, n=12, up=()),
        6: dict(d1=(0x19DB20, 0x9FA34), m1=0x10F1FE, d2=0x16E33C, m2=0x10F731, c=(0x108000, 0x109C17, 0x10B927, 0x10D5A2), p=0x88542, n=20, up=(13, 14, 16, 17, 18, 19))}
# 途中で読みこむ絵：面: [((BG1 の画面, BG2 の画面), [(絵の番地, 何枚めから)…])…]
LATE = {1: [(((), (4, 5)), ((0xAA37C, 128),)), (((27,), (10, 11)), ((0xA8000, 0), (0x9EBBA, 256)))], 3: [(((), (4, 5)), ((0xCDB2D, 0), (0xCF4BD, 256)))], 4: [(((), range(1, 16)), ((0xFD147, 768),))], 6: [((range(10, 20), range(3, 16)), ((0x118000, 0), (0x119D0E, 256)))]}
TOP = {12: dict(d=0x13F18A, m=(0x13F4A5, 0x13F4EF, 0x13F4A5, 0x13F4A5), c=0x148000, late=((0x1497F0, 1, 24),), p=((0x88C1E, 32, 36), (0x88D40, 68, 12), (0x88C7E, 80, 32))), 15: dict(d=0x16A8FE, m=(0x16AE8B, 0x16AEF6, 0x16B004, 0x16B115), c=0x168000, late=((0x16B174, 200, 10),), p=((0x88D84, 32, 96),)),
       2: dict(d=0x13E420, m=(0x13ED3A, 0x13EE4E, 0x13EF62, 0x13F076), c=0x13CC02, p=((0x88C1E, 32, 36), (0x88D62, 68, 12), (0x88C7E, 80, 32))), 5: dict(d=0x15A477, m=(0x15A9EA, 0x15AAFE, 0x15AC12, 0x15AD26), c=0x158000, p=((0x88D84, 32, 16), (0x88DA4, 48, 80)))}


class Rom:
    def __init__(self, R): self.R = R
    def u(self, a): i = off(a); return self.R[i] | self.R[i + 1] << 8
    def un(self, a): return unpack(self.R, off(a))
    def side(self, s):
        """後から読みこむ絵も入れて，画面ごとに本物の絵の組で作る"""
        L = [self.side1(s, q) for q in [()] + [v for _, v in LATE.get(s, ())]]; o = []
        for k in (0, 1):
            a = list(L[0][k])
            for i, (pages, _) in enumerate(LATE.get(s, ())):
                for p in pages[k]:
                    if p < len(a): a[p] = L[i + 1][k][p]
            o.append(a)
        return o
    def side1(self, s, late=()):
        """(BG1 の画面の一覧, BG2 の画面の一覧)．1 画面＝256×256 の RGBA"""
        q = SIDE[s]; T = np.zeros((1024, 8, 8), np.uint8)
        for i, a in enumerate(q["c"]): t = chars(self.un(a)); T[i * 256:i * 256 + len(t)] = t[:256]
        for a, at in late: t = chars(self.un(a)); T[at:at + len(t)] = t
        P = pal(self.R, [(0x880AA, 0, 32), (q["p"], 0 if s == 4 else 32, 128 if s == 4 else 96)]); o = []
        for D, m in ((b"".join(self.un(a).ljust(8192, b"\0") for a in q["d1"]), q["m1"]), (self.un(q["d2"]), q["m2"])):
            M = np.frombuffer(self.un(m), "<u2"); D = np.frombuffer(D.ljust(0x4020, b"\0"), "<u2"); C = {}; L = []
            for p in range(len(M) // 64):
                im = np.zeros((256, 256, 4), np.uint8)
                for i in range(64):
                    w = int(M[p * 64 + i])
                    if w not in C:
                        b = np.zeros((32, 32, 4), np.uint8)
                        for j in range(16):
                            v = int(D[(w & 0x3FFF) // 2 + j]); t = T[v & 1023]; t = t[:, ::-1] if v & 0x4000 else t; t = t[::-1] if v & 0x8000 else t; y, x = j // 4 * 8, j % 4 * 8
                            b[y:y + 8, x:x + 8, :3] = P[(v >> 10 & 7) * 16 + t]; b[y:y + 8, x:x + 8, 3] = (t > 0) * 255
                        b = b[:, ::-1] if w & 0x4000 else b; C[w] = b[::-1] if w & 0x8000 else b
                    im[i // 8 * 32:i // 8 * 32 + 32, i % 8 * 32:i % 8 * 32 + 32] = C[w]
                L.append(im)
            o.append(L)
        return o
    def top(self, s):
        """見下ろしの面の全体図（1024×1024 の RGB）と，8×8 の絵の番号（128×128）"""
        q = TOP[s]; B = np.frombuffer(self.un(q["d"]).ljust(8192, b"\0"), np.uint8)[::2]; T = np.zeros((128, 128), np.uint8)
        for k, a in enumerate(q["m"]):
            m = self.un(a)
            for r in range(8):
                for c in range(32): b = m[(c // 8) * 0x80 + r * 0x10 + (c % 8) * 2]; T[(k * 8 + r) * 4:(k * 8 + r) * 4 + 4, c * 4:c * 4 + 4] = B[b * 16:b * 16 + 16].reshape(4, 4)
        C = np.zeros((256, 64), np.uint8); d = np.frombuffer(self.un(q["c"]), np.uint8); C[:len(d) // 64] = d[:len(d) // 64 * 64].reshape(-1, 64)
        for a, at, k in q.get("late", ()): C[at:at + k] = np.frombuffer(self.un(a), np.uint8)[:k * 64].reshape(-1, 64)
        P = pal(self.R, ((0x880AA, 0, 32),) + q["p"])
        return P[C[T].reshape(128, 128, 8, 8).swapaxes(1, 2).reshape(1024, 1024) & 127], T
# 置いてある物の表（組 5）．面: (画面ごとの表の番地)
SPAWN = {1: 0x059457, 3: 0x0597B5, 6: 0x059BFD}
def spawns(R, s):
    """面 s の [画面, 進み, 種類, x, y, 値]"""
    q = Rom(R); L = []; sg = lambda v: v - 65536 if v > 32767 else v
    for p in range(SIDE[s]["n"] - (s == 6)):
        a = 0x050000 | q.u(SPAWN[s] + p * 2)
        while q.u(a) != 0x00FF: i = off(a); L.append([p, R[i], R[i + 1], sg(q.u(a + 4)), sg(q.u(a + 6)), q.u(a + 8)]); a += 10
    return L


def places(s):
    """画面 → (横, 縦) の並び場所（左上が 0）"""
    o = {}; c = r = 0
    for p in range(SIDE[s]["n"]):
        if p: (r, c) = (r - 1, c) if p in SIDE[s]["up"] else (r, c + 1)
        o[p] = (c, r)
    t = min(q[1] for q in o.values()); return {p: (c, r - t) for p, (c, r) in o.items()}
def climb(s, p): return p + 1 in SIDE[s]["up"]
