"""悪魔城ドラキュラの ROM の中の表を読む（build.py と試験で使う）．番地は NOTES.md の「ROM の中の表」．P は見出し 16 バイトを除いた ROM"""
import numpy as np

HEX = "666666 002a88 1412a7 3b00a4 5c007e 6e0040 670600 561d00 333500 0b4800 005200 004f08 00404d 000000 000000 000000 adadad 155fd9 4240ff 7527fe a01acc b71e7b b53120 994e00 6b6d00 388700 0c9300 008f32 007c8d 000000 000000 000000 fffeff 64b0ff 9290ff c676ff f36aff fe6ecc fe8170 ea9e22 bcbe00 88d800 5ce430 45e082 48cdde 4f4f4f 000000 000000 fffeff c0dfff d3d2ff e8c8ff fbc2ff fec4ea feccc5 f7d8a5 e4e594 cfef96 bdf4ab b3f3cc b5ebf2 b8b8b8 000000 000000".split()
RGB = np.array([[int(h[i:i + 2], 16) for i in (0, 2, 4)] for h in HEX], np.uint8)


def tile(b):
    a = np.unpackbits(np.frombuffer(bytes(b), np.uint8).reshape(2, 8, 1), axis=2); return a[0] | a[1] << 1


class Rom:
    def __init__(self, P): self.P = P
    def at(self, b, a, n):
        o = (7 * 0x4000 + a - 0xC000) if a >= 0xC000 else b * 0x4000 + a - 0x8000; return self.P[o:o + n]
    def u8(self, b, a): return self.at(b, a, 1)[0]
    def u(self, b, a): q = self.at(b, a, 2); return q[0] | q[1] << 8
    # ---- 絵 ----
    def load(self, vram, k):
        """絵の組 k（$FE26 の表）を vram（8KB）へ入れる"""
        a = self.u(7, 0xFE26 + k * 2)
        while self.u8(7, a) != 0xFF:
            b = self.u8(7, a); src, dst, n = self.u(7, a + 1), self.u(7, a + 3), self.u(7, a + 5); vram[dst:dst + n] = self.at(b, src, n); a += 7
        return vram
    def vram(self, stage):
        v = bytearray(0x2000)
        for k in (3, self.u8(7, 0xC8D4 + stage)): self.load(v, k)      # 3＝はじめから入っている共通の絵
        return v
    def pals(self, k, pal):
        """画面へ書く文字列 k（$CCFA の表）のうち，色（$3F00〜）の所だけを pal（32 個）へ入れる"""
        a = self.u(7, 0xCCFA + k * 2); i = 0
        ad = self.at(4, a, 40); hi, lo = ad[0], ad[1]; i = 2
        while i < 40 and ad[i] < 0x40:
            if hi == 0x3F: pal[(lo + i - 2) & 31] = ad[i]
            i += 1
        return pal
    # ---- 面 ----
    def rooms(self, s):
        """面 s の部屋ごとの（32 ドットごとの列の番地，画面の数）．はじめの 4 列は画面の外の控えなので飛ばす"""
        p = self.u(7, 0xFB8E + s * 2); w = self.u8(7, 0xFC1B + s); two = len({self.u8(7, 0xCA03 + s * 2) & 1, 0}) > 1 or self.ROOMS[s] == 2
        return [(self.u(4, p) + 24, (w >> 4) + 1)] + ([(self.u(4, p + 2) + 24, (w & 15) + 1)] if two else [])
    ROOMS = [1, 1, 2, 1, 2, 2, 2, 2, 2, 1, 1, 1, 1, 2, 2, 2, 1, 2, 2]
    def meta(self, s, i):
        """32×32 のかたまり i：（色の組1バイト，8×8 の絵 16 枚）"""
        q = self.at(4, self.u(7, 0xFA65 + s * 2) + i * 17, 17); return q[0], q[1:]
    def chunk(self, s, i, T, pal):
        at, t = self.meta(s, i); o = np.zeros((32, 32, 3), np.uint8)
        for k in range(16):
            x, y = k & 3, k >> 2; c = at >> ((y >> 1) * 4 + (x >> 1) * 2) & 3; p = [pal[0]] + pal[c * 4 + 1:c * 4 + 4]; o[y * 8:y * 8 + 8, x * 8:x * 8 + 8] = RGB[np.array(p)[T[t[k]]] & 63]
        return o
    def room(self, s, r):
        """部屋の全体図（RGB）．上の 16 ドットは画面の上の帯にかくれる"""
        v = self.vram(s); T = [tile(v[0x1000 + i * 16:0x1010 + i * 16]) for i in range(256)]; pal = self.pals(self.u8(7, 0xFC06 + s), [15] * 32); a, w = self.rooms(s)[r]; o = np.zeros((192, w * 256, 3), np.uint8); C = {}
        for c in range(w * 8):
            for y in range(6):
                i = self.u8(4, a + c * 6 + y)
                if i not in C: C[i] = self.chunk(s, i, T, pal)
                o[y * 32:y * 32 + 32, c * 32:c * 32 + 32] = C[i]
        return o
    # ---- 人物・品物の絵（バンク0 の $8FBE の表） ----
    def parts(self, n):
        """絵 n の部品 [(y, 絵の番号, 向きと色, x)]"""
        a = self.u(0, 0x8FBE + n * 2); L = []; cnt = self.u8(0, a); a += 1; back = None; at = 0
        if cnt > 40: return L
        while len(L) < cnt:
            b = self.u8(0, a); a += 1
            if b == 0x80: back = a + 2; a = self.u(0, a); continue
            if b == 0x81:
                if back is None: break
                a = back; continue
            keep = b & 1; y = b >> 1 if b < 0x80 else (b >> 1 | 0x80) - 256; t = self.u8(0, a); a += 1
            if not keep: at = self.u8(0, a); a += 1
            x = self.u8(0, a); a += 1; L.append((y, t, at, x - 256 if x > 127 else x))
        return L
    OBJ = [0x0F, 0x27, 0x37, 0x07, 0x0F, 0x23, 0x34, 0x0F, 0x0F, 0x37, 0x11, 0x0F, 0x0F, 0x16, 0x25, 0x0F]
    def sprite(self, v, n, pal=None):
        """絵 n（RGBA）．v＝その面の 8KB の絵"""
        L = self.parts(n); pal = pal or self.OBJ
        if not L: return None
        x0, y0 = min(q[3] for q in L), min(q[0] for q in L); im = np.zeros((max(q[0] for q in L) - y0 + 16, max(q[3] for q in L) - x0 + 8, 4), np.uint8)
        for y, t, at, x in L[::-1]:
            o = (t & 1) * 0x1000 + (t & 0xFE) * 16; q = np.vstack([tile(v[o:o + 16]), tile(v[o + 16:o + 32])]); q = q[:, ::-1] if at & 64 else q; q = q[::-1] if at & 128 else q
            m = q > 0; r = im[y - y0:y - y0 + 16, x - x0:x - x0 + 8]; r[m, :3] = RGB[np.array(pal)[(at & 3) * 4 + q] & 63][m]; r[m, 3] = 255
        return im, x0, y0
    # ---- 置いてある物 ----
    def spawns(self, s, r):
        """部屋 r の（ロウソク [x, y, 中身, 大きい台か], 敵 [x, y, 種類, 引数]）．64 ドットごとの表 $D2E2 → $D718"""
        q = self.u(7, self.u(7, 0xD2E2 + s * 2) + r * 2); w = self.rooms(s)[r][1] * 4; C, E = [], []
        for c in range(1, w + 1):
            a, b = self.at(7, q + c * 2, 2); e = self.at(7, self.u(7, 0xD718 + a * 2), 4); x0 = (c - 1) * 64
            if e[0]: E.append([x0 + e[1], e[2], e[0], e[3]])
            p = self.u(7, 0xD718 + b * 2); it = 0; big = 0
            if self.u8(7, p) == 0: continue
            if self.u8(7, p) == 0xFF: it = self.u8(7, p + 1); p += 2
            if self.u8(7, p) == 0xFE: big = 1; p += 1
            C.append([x0 + self.u8(7, p), self.u8(7, p + 1), it, big])
        return C, E
    def treasures(self, s):
        """隠し宝 [部屋, x, y, 出し方 0 立つ・1 しゃがむ・2 壁をおす・3 通る, 2周目からか, 品物]"""
        a = self.u(7, 0xFCA3 + s * 2); L = []
        while a < 0xC000 and self.u8(6, a) != 0xFF: b = self.at(6, a, 4); L.append([b[0] & 1, (b[1] & 7) << 8 | b[1] & 0xF8, b[0] & 0xF0, b[0] >> 1 & 3, b[0] >> 3 & 1, b[3]]); a += 4
        return L
    def walls(self, s):
        """こわれる壁 [部屋, x, y, 中身（ロウソクと同じ番号．0 は空）, 2周目からか, 消えた印のビット]"""
        a = self.u(7, 0xFCDC + s * 2); L = []; it = self.at(6, 0xAA5E, 8)
        while a < 0xC000 and self.u8(6, a): b = self.at(6, a, 2); L.append([b[0] >> 3 & 1, ((b[1] & 7) << 8 | b[1] & 0xF0) + 8, (b[0] & 0xF0) + 8, it[b[0] & 7], b[1] >> 3 & 1, len(L)]); a += 2
        return L
