"""月風魔伝の ROM の中の表を読む（build.py と試験で使う）．番地は NOTES.md の「ROM の中の表」．P は見出しを除いた PRG，C は CHR"""
import numpy as np

HEX = "666666 002a88 1412a7 3b00a4 5c007e 6e0040 670600 561d00 333500 0b4800 005200 004f08 00404d 000000 000000 000000 adadad 155fd9 4240ff 7527fe a01acc b71e7b b53120 994e00 6b6d00 388700 0c9300 008f32 007c8d 000000 000000 000000 fffeff 64b0ff 9290ff c676ff f36aff fe6ecc fe8170 ea9e22 bcbe00 88d800 5ce430 45e082 48cdde 4f4f4f 000000 000000 fffeff c0dfff d3d2ff e8c8ff fbc2ff fec4ea feccc5 f7d8a5 e4e594 cfef96 bdf4ab b3f3cc b5ebf2 b8b8b8 000000 000000".split()
RGB = np.array([[int(h[i:i + 2], 16) for i in (0, 2, 4)] for h in HEX], np.uint8)
PAL = [0x0F, 0x20, 0x27, 0x17, 0x0F, 0x28, 0x1A, 0x18, 0x0F, 0x25, 0x02, 0x20, 0x0F, 0x20, 0x27, 0x00]      # 世界地図の背景の色


def tiles(d): a = np.frombuffer(bytes(d), np.uint8).reshape(-1, 16); return (np.unpackbits(a[:, :8, None], axis=2) | np.unpackbits(a[:, 8:, None], axis=2) << 1).astype(np.uint8)


class Rom:
    def __init__(self, P, C): self.P, self.C = P, C
    def at(self, b, a, n): o = (0x1C000 + a - 0xC000) if a >= 0xC000 else b * 0x4000 + a - 0x8000; return self.P[o:o + n]
    def u8(self, b, a): return self.at(b, a, 1)[0]
    def u(self, b, a): q = self.at(b, a, 2); return q[0] | q[1] << 8
    # ---- 世界地図：横 10 × 縦 10 画面（1 画面 256×240） ----
    def screen(self, x, y):
        """画面の 32×32 の番号 8×8（下の段は上半分だけ使う）"""
        k = self.u8(2, 0x8491 + y * 10 + x) if y < 10 else 0x40; return np.frombuffer(self.at(2, self.u(2, 0x9B0E + k * 2), 64), np.uint8).reshape(8, 8)
    def world(self):
        """(絵 RGB，16 ドットごとに通れるか)"""
        T = tiles(self.C[116 * 1024:120 * 1024]); im = np.zeros((2400, 2560, 3), np.uint8); ok = np.zeros((150, 160), bool); M = {}
        for m in range(144):
            t = np.frombuffer(self.at(2, 0x917E + m * 16, 16), np.uint8).reshape(4, 4); a = self.u8(2, 0x9A7E + m); q = np.zeros((32, 32, 3), np.uint8)
            for v in range(4):
                for u in range(4): c = a >> ((v >> 1) * 4 + (u >> 1) * 2) & 3; q[v * 8:v * 8 + 8, u * 8:u * 8 + 8] = RGB[np.array([PAL[0]] + PAL[c * 4 + 1:c * 4 + 4])[T[t[v, u]]] & 63]
            M[m] = (q, t[::2, ::2] < 0x20)
        for y in range(10):
            for x in range(10):
                S = self.screen(x, y); pg = np.zeros((256, 256, 3), np.uint8); w = np.zeros((16, 16), bool)
                for j in range(8):
                    for i in range(8): q = M[int(S[j, i])]; pg[j * 32:j * 32 + 32, i * 32:i * 32 + 32] = q[0]; w[j * 2:j * 2 + 2, i * 2:i * 2 + 2] = q[1]
                im[y * 240:y * 240 + 240, x * 256:x * 256 + 256] = pg[:240]; ok[y * 15:y * 15 + 15, x * 16:x * 16 + 16] = w[:15]
        return im, ok
    def events(self):
        """置いてある出来事 [x, y（16 ドットのマス，世界の中）, 種類, 組, 1つ目, 2つ目]．種類 0 アクション面 1 迷宮 2 城 3 店 4 ほこら"""
        L = []
        for y in range(10):
            for x in range(10):
                if self.u8(2, 0x8491 + y * 10 + x) == 0x40: continue
                a = self.u(2, 0x8D94 + (y * 10 + x) * 2)
                for i in range(self.u8(2, a)): q = self.at(2, a + 1 + i * 4, 4); L.append([x * 16 + (q[0] >> 4), y * 15 + (q[0] & 15), q[1] >> 4, q[1] & 15, q[2], q[3]])
        return L
    def dest(self, i): q = self.at(2, 0x90B8 + (i & 127) * 2, 2); return (q[0] >> 4) * 16 + (q[1] >> 4), (q[0] & 15) * 15 + (q[1] & 15)
    # ---- 迷宮 ----
    def maze(self, k):
        """(壁の表 25×32，置いてある物 [x, y, 種類, 番号, 強さ])．種類 2 とびら 3 敵 4 亡霊 5 出口 6 品 7 三途の川 8 福の神"""
        a = self.u(3, 0xA021 + k * 2); w, h = self.at(3, a, 2); W = w * 8; b = np.unpackbits(np.frombuffer(self.at(3, a + 2, W * h // 8), np.uint8)).reshape(h, W); o = self.u(3, 0x9B74 + k * 2); L = []
        while self.u8(3, o) != 0xFF: q = self.at(3, o, 4); o += 4; (L.append([q[0], q[1], q[2] >> 4, q[2] & 15, q[3]]) if q[0] < W else None)
        return b, L
    # ---- アクション面（横に長い．組 0〜3，番号 DE） ----
    BK = [4, 4, 1, 5]
    def tbl(self, a, f, d, n=2): q = self.u(0, a + f * 2); return self.u(0, q + d * 2) if n == 2 else self.u8(0, q + d)
    def pages(self, f, d):
        """画面の並び [(スクロールの画面の番号, 絵の番号)]"""
        pg = self.tbl(0xF076, f, d); L = []; p = 0
        while p < 20:
            k = self.u8(0, pg + p)
            if k >= 0x80 and L: break
            if k < 0x80: L.append((p, k))
            p += 1
        return L
    def stage(self, f, d, pal):
        """面の全体図（RGB，高さ 192）．左はしは pages の先頭の画面"""
        b = self.BK[f]; tb = self.tbl(0xF1D8, f, d); mt = self.tbl(0xF24A, f, d); at = self.tbl(0xF2BC, f, d); g = self.u8(0, self.u(0, 0xEEE9 + f * 2) + (d * 2 if f < 3 else 0) + 1); T = tiles(self.C[g * 1024:g * 1024 + 4096]); O = []
        for p, k in self.pages(f, d):
            a = self.u(b, tb + k * 2); B = []
            while len(B) < 48:
                v = self.u8(b, a); a += 1
                if v < 0x80: B.append(v)
                elif v >= 0xF0: o = (v & 15) * 8; B += B[o:o + 8]
                else: B += [self.u8(b, a)] * (v & 63); a += 1
            im = np.zeros((192, 256, 3), np.uint8)
            for i, m in enumerate(B[:48]):
                t = self.at(b, mt + m * 16, 16); c0 = self.u8(b, at + m)
                for j in range(16): u, w = j & 3, j >> 2; c = c0 >> ((w >> 1) * 4 + (u >> 1) * 2) & 3; y, x = (i >> 3) * 32 + w * 8, (i & 7) * 32 + u * 8; im[y:y + 8, x:x + 8] = RGB[np.array([pal[0]] + list(pal[c * 4 + 1:c * 4 + 4]))[T[t[j]]] & 63]
            O.append(im)
        return np.concatenate(O, 1)
    def items(self, f, d):
        """面に置いてある物 [x, y（16 ドット，面の絵の中）, 種類, 番号]．種類 0 岩（番号 2＝岩の剣でこわす）2 守り太鼓 3 霊薬 4 魔性のコマ 5 ワラ人形．番号は取った印（$01C7〜）のビット"""
        a = self.tbl(0x8FD1, f, d) if False else self.u(1, self.u(1, 0x8FD1 + f * 2) + d * 2); L = []; i = 1; p0 = self.pages(f, d)[0][0]
        while i < 90:
            q = self.at(1, a + i * 5, 5); i += 1
            if q[0] == 0xFF: break
            if q[1] & 3 >= 2: L.append([q[0] - p0 * 16, (q[1] >> 4) * 16 - 32, q[3] >> 4, q[4]])
        return L
