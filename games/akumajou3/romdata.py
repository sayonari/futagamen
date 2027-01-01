"""悪魔城伝説の ROM の中の表を読む（build.py と試験で使う）．番地は NOTES.md の「ROM の中の表」．P は見出しを除いた PRG，C は CHR"""
import numpy as np

HEX = "666666 002a88 1412a7 3b00a4 5c007e 6e0040 670600 561d00 333500 0b4800 005200 004f08 00404d 000000 000000 000000 adadad 155fd9 4240ff 7527fe a01acc b71e7b b53120 994e00 6b6d00 388700 0c9300 008f32 007c8d 000000 000000 000000 fffeff 64b0ff 9290ff c676ff f36aff fe6ecc fe8170 ea9e22 bcbe00 88d800 5ce430 45e082 48cdde 4f4f4f 000000 000000 fffeff c0dfff d3d2ff e8c8ff fbc2ff fec4ea feccc5 f7d8a5 e4e594 cfef96 bdf4ab b3f3cc b5ebf2 b8b8b8 000000 000000".split()
RGB = np.array([[int(h[i:i + 2], 16) for i in (0, 2, 4)] for h in HEX], np.uint8)


class Rom:
    def __init__(self, P, C):
        self.P, self.C = P, C; q = [self.u(15, 0xD953 + s * 2) for s in range(15)]
        self.nsec = [((q[s + 1] if s < 14 else self.u(15, q[0])) - q[s]) // 2 for s in range(15)]
        self.nroom = [[self.u8(self.u8(15, 0xC94B + s), self.sec(s, b)) + 1 for b in range(self.nsec[s])] for s in range(15)]
    def sec(self, s, b): k = self.u8(15, 0xC94B + s); return self.u(k, self.u(15, 0xD8F9 + s * 2) + b * 2)
    def at(self, b, a, n):
        """16KB の組 b の，CPU の番地 a から n バイト（$C000〜 は最後の組）"""
        o = (0x3C000 + a - 0xC000) if a >= 0xC000 else b * 0x4000 + a - 0x8000; return self.P[o:o + n]
    def u8(self, b, a): return self.at(b, a, 1)[0]
    def u(self, b, a): q = self.at(b, a, 2); return q[0] | q[1] << 8
    def all(self): return [(s, b, r) for s in range(15) for b in range(self.nsec[s]) for r in range(self.nroom[s][b])]
    def orient(self, s, b, r): return self.u8(15, self.u(15, self.u(15, 0xD953 + s * 2) + b * 2) + r)
    def odd(self, s, b, r):
        """ほかの面の絵の組を使う部屋（$D065〜）→ 表の番号"""
        if s == 13: return 5 if (b, r) in ((2, 2), (3, 0)) else 2 if b == 0 and r < 2 else s
        return 1 if (s, b, r) == (14, 0, 1) else s
    def bank(self, s, b, r): k = self.odd(s, b, r); return self.u8(15, 0xC94B + k)
    def layout(self, s, b, r):
        """32×32 の番号の表（縦×横）"""
        k = self.bank(s, b, r); a = self.u(self.u8(15, 0xC94B + s), self.sec(s, b) + 1 + r * 2)
        n = (self.u8(k, a) + 1) * 8; v = self.orient(s, b, r) & 0x80
        return np.frombuffer(self.at(k, a + 1, n * (8 if v else 6)), np.uint8).reshape(n, 8) if v else np.frombuffer(self.at(k, a + 1, n * 6), np.uint8).reshape(n // 8, 6, 8).swapaxes(0, 1).reshape(6, n)
    def tiles(self, s, b, r):
        """背景の 256 枚（0〜3）"""
        t = self.u(0, self.u(0, 0x805F + s * 2) + b * 4); k = [0x40, self.u8(0, t + r * 2), self.u8(0, t + r * 2 + 1), 0x43]
        d = b"".join(self.C[i * 1024:i * 1024 + 1024] for i in k); a = np.frombuffer(d, np.uint8).reshape(-1, 16); return (np.unpackbits(a[:, :8, None], axis=2) | np.unpackbits(a[:, 8:, None], axis=2) << 1).astype(np.uint8)
    def palette(self, s, b, r):
        t = self.u(0, self.u(0, 0x8541 + s * 2) + b * 4); i = self.u8(0, t + r); o = (0x86DF + i * 9) if i < 0x1C else (0x87DB + (i - 0x1C) * 9); q = self.at(0, o, 9); return [0x0F, 0x16, 0x26, 0x20] + [v for k in range(3) for v in [0x0F] + list(q[k * 3:k * 3 + 3])]
    def room(self, s, b, r):
        """部屋の全体図（RGB）"""
        L = self.layout(s, b, r); k = self.bank(s, b, r); m = self.odd(s, b, r); mt, at = self.u(15, 0xD917 + m * 2), self.u(15, 0xD935 + m * 2); T, pal = self.tiles(s, b, r), self.palette(s, b, r); B = {}
        o = np.zeros((L.shape[0] * 32, L.shape[1] * 32, 3), np.uint8)
        for y in range(L.shape[0]):
            for x in range(L.shape[1]):
                i = int(L[y, x])
                if i not in B:
                    q, a = self.at(k, mt + i * 16, 16), self.u8(k, at + i); im = np.zeros((32, 32, 3), np.uint8)
                    for j in range(16): u, v = j & 3, j >> 2; c = a >> ((v >> 1) * 4 + (u >> 1) * 2) & 3; im[v * 8:v * 8 + 8, u * 8:u * 8 + 8] = RGB[np.array([pal[0]] + pal[c * 4 + 1:c * 4 + 4])[T[q[j]]] & 63]
                    B[i] = im
                o[y * 32:y * 32 + 32, x * 32:x * 32 + 32] = B[i]
        return self.cut(o) if self.orient(s, b, r) & 0x80 else o
    @staticmethod
    def cut(o):
        """縦の部屋は，256 ドットごとに下の 16 ドットが画面に出ない（1 画面＝240）ので捨てる"""
        return np.concatenate([o[y:y + 240] for y in range(0, len(o), 256)])
    # ---- 置いてある物 ----
    def spawns(self, s, b, r):
        """部屋の（ロウソク [x, y, 台の種類, 中身], 敵 [x, y, 種類, 相手の番号, 間]）．y は部屋の絵の中の高さ"""
        a = self.u(10, self.u(10, self.u(10, 0x92AE + s * 2) + b * 2) + r * 2); C, E = [], []
        if self.orient(s, b, r) & 0x80:
            while self.u8(10, a) != 0xFF:
                q = self.at(10, a, 7); a += 7; y = q[0] * 240 + q[1] + 4
                if q[2] & 0x80: C.append([q[3], y, q[2], q[4]])
                else: E.append([q[3], y, q[2], q[5], q[6]])
            return C, E
        n = self.layout(s, b, r).shape[1] // 2
        for c in range(1, n + 1):
            e, k = self.at(10, a + c * 2, 2); x0 = (c - 1) * 64
            p = self.u(10, (0xA06E if e & 0x80 else 0x9F6E) + (e & 0x7F) * 2); q = self.at(10, p, 5)
            if q[0]: E.append([x0 + q[1], q[2] - 32, q[0], q[3], q[4]])
            if k: q = self.at(10, self.u(10, (0xA66B if k & 0x80 else 0xA56B) + (k & 0x7F) * 2), 4); C.append([x0 + q[2], q[3] - 32, q[0], q[1]])
        return C, E
    def stairs(self, s, b, r):
        """階段の端 [x, y（部屋の絵の中の，足もとの高さ）, 上の端か, 左上がりか]"""
        a = self.u(7, self.u(7, self.u(7, 0xB74F + s * 2) + b * 2) + r * 2); v = self.orient(s, b, r) & 0x80; L = []
        while self.u8(7, a) != 0xFF:
            q = self.at(7, a, 3); a += 3; L.append([q[2], (q[0] & 15) * 240 + q[1] + 16, q[0] >> 7, q[0] >> 6 & 1] if v else [q[1] + q[2] * 256, (q[0] & 15) * 16 + 16 - 32, q[0] >> 7, q[0] >> 6 & 1])
        return L
    def walls(self, s, b, r):
        """こわせる壁 [x, y（かたまりのまん中）, 中身 0 肉・1 大ハート・2 空・3 連射の石・4 1UP, 高さ 1＝2段, こわした印の番号（$F4〜）]"""
        i = self.u8(2, self.u(2, self.u(2, 0xA044 + s * 2) + b * 2) + r); L = []
        if not i: return L
        a = self.u(2, 0xA16A + i * 2)
        while self.u8(2, a) != 0xFF:
            q = self.at(2, a, 8); a += 8
            if q[3] == 0x10: L.append([q[0] * 256 + q[1], q[4] - 32, q[5], min(1, q[6]), q[7]])
            elif q[3] == 0x11: L.append([q[4], q[0] * 240 + q[1] + 4, q[5], min(1, q[6]), q[7]])
        return L
    # ---- 人物・品物の絵（$34000 の組 13，$817F の表） ----
    def parts(self, g, f):
        """組 g（偶数）・番号 f（偶数）の部品 [(y, 絵の番号, 向きと色, x)]"""
        a = self.u(13, self.u(13, 0x817F + g) + f); n = self.u8(13, a); a += 1; L = []; at = 0
        if n > 48: return []
        for _ in range(n):
            y, t = self.at(13, a, 2); a += 2
            if not y & 1: at = self.u8(13, a); a += 1
            x = self.u8(13, a); a += 1; L.append(((y >> 1) - (128 if y & 128 else 0), t, at, x - 256 if x > 127 else x))
        return L
    OBJ = [0x0F, 0x08, 0x26, 0x37, 0x0F, 0x0F, 0x22, 0x34, 0x0F, 0x0F, 0x13, 0x25, 0x0F, 0x0F, 0x16, 0x25]
    def sprite(self, g, f, banks, pal=None, force=None):
        """人物の絵（RGBA）．banks＝1KB の組 8 つ（$0000〜 4 つ，$1000〜 4 つ）→ (絵, 左端, 上端)"""
        L = self.parts(g, f); pal = pal or self.OBJ
        if not L: return None
        x0, y0 = min(q[3] for q in L), min(q[0] for q in L); im = np.zeros((max(q[0] for q in L) - y0 + 16, max(q[3] for q in L) - x0 + 8, 4), np.uint8)
        for y, t, at, x in L[::-1]:
            o = banks[(t & 1) * 4 + (t >> 6)] * 1024 + (t & 0x3E) * 16; d = np.frombuffer(self.C[o:o + 32], np.uint8).reshape(2, 16)
            q = np.vstack([np.unpackbits(k[:8, None], axis=1) | np.unpackbits(k[8:, None], axis=1) << 1 for k in d]); q = q[:, ::-1] if at & 64 else q; q = q[::-1] if at & 128 else q
            m = q > 0; c = at & 3 if force is None else force; r = im[y - y0:y - y0 + 16, x - x0:x - x0 + 8]; r[m, :3] = RGB[np.array(pal)[c * 4 + q] & 63][m]; r[m, 3] = 255
        return im, x0, y0
    # ---- 当たり ----
    def kinds(self, bank):
        """1KB の組 bank の，絵の番号の境い目 8 つ（種類 0 何も無い・1 沼・2,3 流れる床・4 くずれる床・5 上のトゲ・6 かべ・7 下のトゲ）"""
        y = {0x33: 0, 0x36: 2, 0x37: 4}.get(bank); a = self.u(0, 0x8416 + y) if y is not None else self.u(0, 0x83C2 + (bank - 0x44) * 2); L = []
        while len(L) < 8: n, v = self.at(0, a, 2); a += 2; L += [v] * n
        return L[:8]
    def solid(self, s, b, r):
        """16 ドットごとの種類（縦×横）．8×8 を2つおきに見る（ゲームの $D367 と同じ）"""
        L = self.layout(s, b, r); t = self.u(0, self.u(0, 0x805F + s * 2) + b * 4); K = [self.kinds(self.u8(0, t + r * 2 + i)) for i in (0, 1)]; k = self.bank(s, b, r); mt = self.u(15, 0xD917 + self.odd(s, b, r) * 2); o = np.zeros((L.shape[0] * 2, L.shape[1] * 2), np.uint8); C = {}
        def kind(v):
            if v >= 0xC0: return 7 if v in (0xDE, 0xDF) else 5 if v in (0xDC, 0xDD) else 0 if v in (0xE4, 0xE5) else 6
            return next((i for i, q in enumerate(K[v >> 7]) if v < q), 0)
        for y in range(L.shape[0]):
            for x in range(L.shape[1]):
                i = int(L[y, x])
                if i not in C: q = self.at(k, mt + i * 16, 16); C[i] = [[kind(q[v * 8 + u * 2]) for u in (0, 1)] for v in (0, 1)]
                o[y * 2:y * 2 + 2, x * 2:x * 2 + 2] = C[i]
        return np.concatenate([o[i:i + 15] for i in range(0, len(o), 16)]) if self.orient(s, b, r) & 0x80 else o
    def floor(self, s, b, r, x, y=None):
        """x の列で立てる所（足もとの高さ）のうち，y にいちばん近い所"""
        S = self.solid(s, b, r); c = S[:, min(S.shape[1] - 1, max(0, x >> 4))]; F = [i * 16 for i in range(2, len(c)) if c[i] in (6, 4, 1, 2, 3) and c[i - 1] == 0 and c[i - 2] == 0]
        return min(F, key=lambda f: abs(f - (y if y is not None else 999))) if F else None
    # ---- 道 ----
    def exits(self, s, b, r):
        """部屋の出口 [x, y, 向き U・D・L・R, 行き先のブロック, 部屋]"""
        L = []; up = 0; S = self.stairs(s, b, r); v = self.orient(s, b, r) & 0x80; H, W = [k * 16 for k in self.solid(s, b, r).shape]; n = self.nroom[s][b]; k = self.u8(15, 0xC94B + s); t = self.sec(s, b) + 1 + 2 * n + r * 2
        def dest(q, x):
            if q == 0xE0: return None
            if q >> 4 == 0xD:
                a = self.u(15, 0xDA7F + (q & 15) * 2); z = self.at(15, a, 6)
                if z[0] == 0xF1: return b + 1, 0
                return dest(z[2] if x < 256 * z[1] else z[4], x) if z[0] == 0xF0 else None
            if v: return b, q >> 4
            return (b, q & 15) if q >> 4 == 8 else (b, r + (1 if up else -1))
        for up in (1, 0):
            q = self.u8(k, t + up)
            for x, y, top, left in S:
                if top == up: continue
                d = (-1 if left else 1) * (1 if up else -1); hit = False
                for x2, y2, t2, l2 in S:
                    if t2 == up and l2 == left and abs((x2 - x) * d - abs(y2 - y)) <= 8 and (y2 < y) == bool(up) and (x2 - x) * d > 0: hit = True
                if hit: continue
                far = y if up else H - y
                if far > 176: continue
                ex = max(8, min(W - 8, x + d * far)); g = dest(q, ex)
                if g and 0 <= g[1] < (self.nroom[s][g[0]] if g[0] < self.nsec[s] else 1): L.append([ex, 6 if up else H - 6, "U" if up else "D", g[0], g[1]])
        w = self.at(7, self.u(7, 0xB5F6 + s * 2) + b * 6, 6)
        if b < self.nsec[s] - 1 and w[0] == r and w[0] < 0xE0: L.append([(w[1] + 1) * 256 - 8 if w[2] else w[1] * 256 + 8, w[3] - 16, "R" if w[2] else "L", b + 1, w[5]])
        return L
    def first(self, s, b): return self.u8(13, self.u(13, 0xB6F6 + s * 2) + b) & 15
