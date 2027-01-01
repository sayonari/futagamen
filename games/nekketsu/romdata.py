"""ダウンタウン熱血物語の ROM の中の表を読む（build.py と試験で使う）．番地は NOTES.md の「ROM の中の表」"""
import numpy as np

HEX = "666666 002a88 1412a7 3b00a4 5c007e 6e0040 670600 561d00 333500 0b4800 005200 004f08 00404d 000000 000000 000000 adadad 155fd9 4240ff 7527fe a01acc b71e7b b53120 994e00 6b6d00 388700 0c9300 008f32 007c8d 000000 000000 000000 fffeff 64b0ff 9290ff c676ff f36aff fe6ecc fe8170 ea9e22 bcbe00 88d800 5ce430 45e082 48cdde 4f4f4f 000000 000000 fffeff c0dfff d3d2ff e8c8ff fbc2ff fec4ea feccc5 f7d8a5 e4e594 cfef96 bdf4ab b3f3cc b5ebf2 b8b8b8 000000 000000".split()
RGB = np.array([[int(h[i:i + 2], 16) for i in (0, 2, 4)] for h in HEX], np.uint8)
TEXT = {0xB0 + i: c for i, c in enumerate("＊「！？ーぁぃぅぇぉ・▶♡…")}
TEXT.update({0xC0 + i: c for i, c in enumerate("あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをんっゃゅょ゛゜0123456789¥．")})
TEXT.update({0x39 + i: c for i, c in enumerate("ぱぴぷぺぽ")}); TEXT.update({0x75 + i: c for i, c in enumerate("がぎぐげござじずぜぞだぢづでど")}); TEXT.update({0x89 + i: c for i, c in enumerate("ばびぶべぼ")}); TEXT[0] = " "


class Rom:
    def __init__(self, P, C, T): self.P, self.C, self.T = P, C, T        # P＝プログラム 128KB，C＝絵の 128KB，T＝8×8 の絵 8192 枚
    def at(self, b, a, n): o = b * 0x2000 + (a & 0x1FFF); return self.P[o:o + n]
    def u(self, b, a): q = self.at(b, a, 2); return q[0] | q[1] << 8
    def str(self, b, a):
        o = b * 0x2000 + (a & 0x1FFF); e = self.P.index(5, o); return "".join(TEXT.get(c, "") for c in self.P[o:e])
    # ---- 場所の絵 ----
    def screens(self, area):
        """場所の画面ごとの記録 7 バイト：絵の並び，色の並び，色の組，絵の組，バンク"""
        a = self.u(14, 0xC599 + area * 3); n = {0xC602: 3, 0xC617: 2, 0xC625: 3, 0xC63A: 3, 0xC64F: 3, 0xC664: 2, 0xC672: 3, 0xC687: 2, 0xC695: 2, 0xC6A3: 3, 0xC6B8: 3, 0xC6CD: 3, 0xC6E2: 5, 0xC705: 0}[a]; return [self.at(14, a + k * 7, 7) for k in range(n)]
    def draw(self, rec):
        """1画面（256×160）"""
        bk = (rec[6] & 3) * 2; at = lambda a, n: self.at(bk + (a >= 0xA000), a, n); p = rec[0] | rec[1] << 8; q = rec[2] | rec[3] << 8; co = at(q, 64); pal = self.at(15, self.u(15, 0xE761 + rec[4] * 2), 16); o = np.zeros((160, 256, 3), np.uint8)
        for y in range(4, 24):
            r = at(p + y * 2, 2); row = at(r[0] | r[1] << 8, 32)
            for x in range(32):
                t = row[x]; c = co[(y >> 2) * 8 + (x >> 2)] >> ((y & 2) * 2 + (x & 2)) & 3; pp = [pal[0]] + list(pal[c * 4 + 1:c * 4 + 4]); o[y * 8 - 32:y * 8 - 24, x * 8:x * 8 + 8] = RGB[np.array(pp)[self.T[rec[5] * 64 + t]] & 63]
        return o
    def packed(self, k, nt):
        """縮めてある画面 k（$C959 の表）を，画面の並び nt（2KB）へ広げる．元は絵の ROM の中"""
        r = self.at(14, 0xC959 + k * 6, 6); rd = lambda a: self.C[r[2] * 0x400 + a - 0x1000] if a < 0x8000 else self.at(r[2] * 2 + (a >= 0xA000), a, 1)[0]; d = [0]
        def put(v): nt[d[0] & 0x7FF] = v; d[0] += 1
        def go(a, dep=0):
            while True:
                b = rd(a); a += 1
                if b == 0:
                    n = rd(a); a += 1
                    if n == 0: return
                    m = rd(a); a += 1
                    if n & 0xF0 == 0x20: d[0] = n << 8 | m
                    else: go(n << 8 | m, dep + 1)
                elif b < 0x40:
                    for _ in range(b): put(rd(a))
                    a += 1
                elif b < 0x80:
                    for i in range(b & 63): put(rd(a + i))
                    a += b & 63
                elif b < 0xC0:
                    for _ in range((b & 63) * rd(a)): put(rd(a + 1))
                    a += 2
                else:
                    for _ in range(rd(a)):
                        for i in range(b & 63): put(rd(a + 1 + i))
                    a += 1 + (b & 63)
        go(r[0] | r[1] << 8); return r
    def area(self, k):
        f = self.at(14, 0xC599 + k * 3 + 2, 1)[0]
        if f < 0x80:
            nt = bytearray(2048); one = k in self.ONE; one or self.packed(f + 1, nt); r = self.packed(f, nt); return np.hstack([self.paint(nt[p:p + 1024], r) for p in ((0,) if one else (0, 1024))])
        return np.hstack([self.draw(r) for r in self.screens(k)])
    ONE = (12, 13, 14, 23, 26, 33)        # 1画面だけの場所
    def paint(self, nt, r):
        pal = self.at(15, self.u(15, 0xE761 + r[3] * 2), 16); o = np.zeros((160, 256, 3), np.uint8)
        for y in range(4, 24):
            for x in range(32):
                t = nt[y * 32 + x]; c = nt[960 + (y >> 2) * 8 + (x >> 2)] >> ((y & 2) * 2 + (x & 2)) & 3; o[y * 8 - 32:y * 8 - 24, x * 8:x * 8 + 8] = RGB[np.array([pal[0]] + list(pal[c * 4 + 1:c * 4 + 4]))[self.T[(r[4] if t < 128 else r[5] - 2) * 64 + t]] & 63]
        return o
    # ---- 出口と店 ----
    def exits(self, k):
        """場所 k の出口 [x のまん中, 行き先の場所（店は 100＋店の番号）, 扉か]"""
        u = lambda a: self.u(2, a) if a < 0xA000 else self.u(3, a); at = lambda a, n: self.at(2 if a < 0xA000 else 3, a, n); p = u(0x9FF8 + k * 2); L = []
        while u(p):
            r = at(u(p), 8); p += 2; lo, hi = r[2] | r[3] << 8, r[4] | r[5] << 8; lo = lo - 65536 if lo > 32767 else lo
            if r[0] & 0x20: lo = hi = 4 if r[1] in (0x31, 0x37, 0x3A, 0x41, 0x42) else 9999      # 斜めの出口は端とみなす
            d = 100 + r[1] if r[0] & 0x80 else self.at(2, 0x9CED + r[1] * 5, 1)[0]; L.append([max(0, (max(lo, 0) + min(hi, lo + 60)) // 2), d, 1 if r[6] > 100 or r[0] & 0x50 else 0])
        return L
    BIT = (0x80, 0x40, 0x20, 0x10, 0x08, 0x04, 0x02, 0x01)
    def items(self):
        """品物 [名前, 値段（円）, 上がる値 9 つ（ぱんち きっく ぶき ちから すばやさ ぼうぎょ うたれづよさ きりょく たいりょく）]"""
        L = []
        for i in range(0x7B):
            a = self.u(5, 0xA4A9 + i * 2); n = self.str(5, a); o = 5 * 0x2000 + (a & 0x1FFF); o = self.P.index(5, o) + 1; r = self.P[o:o + 16]; v = [0] * 9
            if 0 < i < 0x7B and i not in (0x57, 0x58, 0x59) and not 0x35 <= i <= 0x3C:
                k = 7
                for j in range(9):
                    if (r[5] & self.BIT[j]) if j < 8 else r[6] & 0x80: v[j] = r[k] & 0x7F; k += 1
            L.append([n, int("%02x%02x" % (r[1], r[0])) * 10 if all(c & 15 < 10 and c >> 4 < 10 for c in r[:2]) else 0, v])
        return L
    def shops(self):
        """店 24 軒 [名前, [品物の番号 …]]（小さなメニューに分かれた店は，つなげた物）"""
        L = []; more = {0x0A: (0x18, 0x19), 0x0C: (0x1A,), 0x11: (0x1B, 0x1C), 0x12: (0x1B, 0x1C)}
        for s in range(24):
            y = self.at(4, 0x9C85 + s, 1)[0]; q = []
            for t in (s,) + more.get(s, ()):
                a = self.u(5, 0xA3B7 + t * 2)
                while self.at(5, a, 1)[0] != 0xFF:
                    v = self.at(5, a, 1)[0]; a += 1
                    if v < 0x7B and v not in (0x57, 0x58, 0x59): q.append(v)
            L.append([self.str(4, 0x9C9D + y), q])
        return L
