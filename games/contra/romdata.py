"""魂斗羅（日本版）の ROM の中の表を読む（build.py と試験で使う）．番地は NOTES.md の「ROM の中の表」．P は見出しを除いた PRG（128KB），C は CHR（128KB）"""
import numpy as np

HEX = "666666 002a88 1412a7 3b00a4 5c007e 6e0040 670600 561d00 333500 0b4800 005200 004f08 00404d 000000 000000 000000 adadad 155fd9 4240ff 7527fe a01acc b71e7b b53120 994e00 6b6d00 388700 0c9300 008f32 007c8d 000000 000000 000000 fffeff 64b0ff 9290ff c676ff f36aff fe6ecc fe8170 ea9e22 bcbe00 88d800 5ce430 45e082 48cdde 4f4f4f 000000 000000 fffeff c0dfff d3d2ff e8c8ff fbc2ff fec4ea feccc5 f7d8a5 e4e594 cfef96 bdf4ab b3f3cc b5ebf2 b8b8b8 000000 000000".split()
RGB = np.array([[int(h[i:i + 2], 16) for i in (0, 2, 4)] for h in HEX], np.uint8)
HEAD = 0xA87B          # 面の見出し（組 2．32 バイトずつ）


class Rom:
    def __init__(self, P, C):
        self.P, self.C = P, C
    def at(self, b, a, n):
        """16KB の組 b の，CPU の番地 a から（$C000〜 は最後の組）"""
        o = 0x1C000 + a - 0xC000 if a >= 0xC000 else b * 0x4000 + a - 0x8000; return self.P[o:o + n]
    def u8(self, b, a): return self.at(b, a, 1)[0]
    def u(self, b, a): q = self.at(b, a, 2); return q[0] | q[1] << 8
    def head(self, lv): return self.at(2, HEAD + lv * 32, 32)
    def nscr(self, lv):
        a = self.u(2, HEAD + lv * 32 + 2); return (self.u(2, a) - a) // 2
    def screen(self, lv, s):
        """32×32 の番号（横 8）．横の面は 7 段，縦の面は 8 段"""
        h = self.head(lv); a = self.u(2, (h[2] | h[3] << 8) + s * 2); o = []; n = 64 if h[1] else 56
        while len(o) < n:
            v = self.u8(2, a); a += 1
            if v < 0x80: o.append(v)
            elif v < 0xF0: o += [self.u8(2, a)] * (v & 0x7F); a += 1
            else: k = (v & 15) * 8; o += o[k:k + 8]
        return np.array(o[:n], np.uint8).reshape(-1, 8)
    def tiles(self, banks):
        d = b"".join(self.C[i * 1024:i * 1024 + 1024] for i in map(int, banks)); a = np.frombuffer(d, np.uint8).reshape(-1, 16)
        return (np.unpackbits(a[:, :8, None], axis=2) | np.unpackbits(a[:, 8:, None], axis=2) << 1).astype(np.uint8)
    def block(self, lv, i):
        """32×32 の 1 つ（絵の番号 4×4，色の番号）"""
        h = self.head(lv); return self.at(3, (h[4] | h[5] << 8) + i * 16, 16), self.u8(3, (h[6] | h[7] << 8) + i)
    def paint(self, lv, L, banks, pal):
        T = self.tiles(banks); o = np.zeros((L.shape[0] * 32, L.shape[1] * 32, 3), np.uint8); B = {}
        for y in range(L.shape[0]):
            for x in range(L.shape[1]):
                i = int(L[y, x])
                if i not in B:
                    q, a = self.block(lv, i); im = np.zeros((32, 32, 3), np.uint8)
                    for j in range(16): u, v = j & 3, j >> 2; c = a >> ((v >> 1) * 4 + (u >> 1) * 2) & 3; im[v * 8:v * 8 + 8, u * 8:u * 8 + 8] = RGB[np.array([0x0F] + list(pal[c * 4 + 1:c * 4 + 4]))[T[q[j]]] & 63]
                    B[i] = im
                o[y * 32:y * 32 + 32, x * 32:x * 32 + 32] = B[i]
        return o
    def nreal(self, lv): h = self.head(lv); return h[24] + (1 if h[0] else 2)
    # ---- 敵と武器の置き場所（組 2，$AA75 の表） ----
    def enemies(self, lv, s):
        """画面 s の [x, y, 種類, 中身]．外の面は面の全体図の中の場所（横の面 x＝出る所，縦の面 y は下から上へ）．基地の面は部屋の中の場所で，最初の 1 つは壊す的の数"""
        h = self.head(lv); a = self.u(2, self.u(2, 0xAA75 + lv * 2) + s * 2); L = []; i = 0
        if h[0]:
            n = self.u8(2, a); a += 1
            if n == 0xFF: return [0]
            L.append(n)
            while self.u8(2, a) != 0xFF:
                p, t, q = self.at(2, a, 3); a += 3; L.append([(p & 15) * 16 + (8 if t & 0x40 else 0), (p & 0xF0) + (8 if t & 0x80 else 0), t & 63, q])
            return L
        while self.u8(2, a) != 0xFF:
            x, t = self.at(2, a, 2); a += 2
            for _ in range((t >> 6) + 1): q = self.u8(2, a); a += 1; L.append([q & 0xF0, s * 240 + (x & 0xFE), t & 63, q & 15] if h[1] else [s * 256 + (x & 0xFE) + 0xF0, (q & 0xF0) - 16, t & 63, q & 15])
        return L
    def gifts(self, lv, s):
        """基地の部屋で，赤い兵士（とぶ兵士）が落とす武器（組 0，$8DDE の表）"""
        a = self.u(0, self.u(0, 0x8DDE + (2 if lv == 3 else 0)) + s * 2); L = []
        while True:
            t, d = self.at(0, a, 2); a += 2
            if t >> 6 == 1 and t & 2: L.append(t >> 2 & 7)
            if d & 0x80: return L
