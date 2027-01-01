"""魔界村の ROM の中の表を読む（build.py と試験で使う）．番地の並びは NOTES.md の「ROM の中の表」．
stages(P)[i]＝その面の画面の並び，screen()＝240 マスの番号，maptile()＝16×16 の絵，sprite()＝人物の絵．P は見出し 16 バイトを除いた ROM"""
import numpy as np

HEX = "666666 002a88 1412a7 3b00a4 5c007e 6e0040 670600 561d00 333500 0b4800 005200 004f08 00404d 000000 000000 000000 adadad 155fd9 4240ff 7527fe a01acc b71e7b b53120 994e00 6b6d00 388700 0c9300 008f32 007c8d 000000 000000 000000 fffeff 64b0ff 9290ff c676ff f36aff fe6ecc fe8170 ea9e22 bcbe00 88d800 5ce430 45e082 48cdde 4f4f4f 000000 000000 fffeff c0dfff d3d2ff e8c8ff fbc2ff fec4ea feccc5 f7d8a5 e4e594 cfef96 bdf4ab b3f3cc b5ebf2 b8b8b8 000000 000000".split()
RGB = np.array([[int(h[i:i + 2], 16) for i in (0, 2, 4)] for h in HEX], np.uint8)
AREA_STAGE = [0, 0, 0, 1, 1, 1, 1, 2, 2, 3, 3, 4, 5, 6]
# 面ごと：地図のあるバンク，地面の絵，敵の絵（$0700 から先），横の画面数，縦の画面数
STG = [(1, 0x18000, 0x14000, 14, 1), (1, 0x19000, 0x14900, 14, 2), (2, 0x1A000, 0x15200, 14, 4), (2, 0x1A000, 0x15B00, 12, 1), (3, 0x1B000, 0x16400, 4, 6), (3, 0x1B000, 0x16D00, 2, 6), (3, 0x1B000, 0x17600, 1, 1)]


class Rom:
    def __init__(self, P): self.P = P
    def u(self, b, a): o = b * 0x4000 + a - 0x8000; return self.P[o] | self.P[o + 1] << 8
    def at(self, b, a, n): o = b * 0x4000 + a - 0x8000; return self.P[o:o + n]
    def grid(self, s):
        b, _, _, w, h = STG[s]; return np.frombuffer(self.at(b, self.u(b, 0x8000 + s * 2), w * h), np.uint8).reshape(h, w)
    def screen(self, s, i): b = STG[s][0]; i = int(i); return np.frombuffer(self.at(b, self.u(b, 0x800E) + i * 240, 240), np.uint8).reshape(15, 16)
    def tiles(self, o, n): return np.stack([tile(self.P[o + i * 16:o + i * 16 + 16]) for i in range(n)])
    def bg(self, s): return self.tiles(STG[s][1], 256)
    def obj(self, s):
        t = self.tiles(0, 256); o = STG[s][2]; n = 0x60 if s == 5 else 0x90; t[0x70:0x70 + n] = self.tiles(o, n)
        if s == 5: t[0xD0:] = self.tiles(0x2000, 0x30)
        return t
    def pal(self, area): b = STG[AREA_STAGE[area]][0]; return list(self.at(b, self.u(b, 0x801C + area * 2), 16))
    def maptile(self, s, T, p, t):
        """マス t の絵（16×16 の RGB）"""
        b = STG[s][0]; q = self.at(b, self.u(b, 0x8010) + t * 4, 4); a = self.at(b, self.u(b, 0x8012) + t, 1)[0] & 3
        v = np.vstack([np.hstack([T[q[0]], T[q[1]]]), np.hstack([T[q[2]], T[q[3]]])]); c = [p[0]] + p[a * 4 + 1:a * 4 + 4]; return RGB[np.array(c)[v] & 63]
    def objects(self, area):
        """そのエリアに置いてある物：[種類, X, Y, 中身など]"""
        b = STG[AREA_STAGE[area]][0]; a = self.u(b, 0x8038 + area * 2); L = []
        while self.at(b, a, 1)[0] < 0x80 and len(L) < 60: r = self.at(b, a, 8); L.append([r[2], r[4] << 8 | r[3], r[6] * 240 + r[5], r[1]]); a += 8
        return L
    def full(self, s, area):
        """面の全体図（RGB）"""
        T, p, G = self.bg(s), self.pal(area), self.grid(s); M = [self.maptile(s, T, p, t) for t in range(256)]; h, w = G.shape; o = np.zeros((h * 240, w * 256, 3), np.uint8)
        for y in range(h):
            for x in range(w):
                S = self.screen(s, G[y, x])
                for r in range(15):
                    for c in range(16): o[y * 240 + r * 16:y * 240 + r * 16 + 16, x * 256 + c * 16:x * 256 + c * 16 + 16] = M[S[r, c]]
        return o
    def sprite(self, T, n, k=0, pal=(0x0F, 0x16, 0x20, 0x12, 0x0F, 0x20, 0x16, 0x0F, 0x0F, 0x18, 0x36, 0x16, 0x0F, 0x16, 0x20, 0x2B)):
        """人物の絵 n（RGBA）と，足もとの点からのずれ．k＝色の組（$053B）"""
        a = self.u(4, 0x81EB + n * 2); cnt, lay = self.at(4, a, 2); L = self.u(4, 0x9491 + lay * 2); C = self.u(4, 0x9AE7 + k * 2); Q = []
        if cnt > 40 or not 0x8000 <= L < 0xC000 or not 0x8000 <= C < 0xC000: return None
        for i in range(cnt):
            t, f = self.at(4, a + 2 + i * 2, 2)
            if t == 255: continue
            dx, dy = [v - 256 if v > 127 else v for v in self.at(4, L + i * 2, 2)]; Q.append((dx, dy, t, f | self.at(4, C + i, 1)[0]))
        if not Q: return None
        x0, y0 = min(q[0] for q in Q), min(q[1] for q in Q); im = np.zeros((max(q[1] for q in Q) - y0 + 8, max(q[0] for q in Q) - x0 + 8, 4), np.uint8)
        for dx, dy, t, f in Q[::-1]:
            v = T[t]; v = v[:, ::-1] if f & 64 else v; v = v[::-1] if f & 128 else v; z = np.zeros((8, 8, 4), np.uint8); z[..., :3] = RGB[np.array(pal)[(f & 3) * 4 + v] & 63]; z[..., 3] = (v > 0) * 255; r = im[dy - y0:dy - y0 + 8, dx - x0:dx - x0 + 8]; m = v > 0; r[m] = z[m]
        return im, x0, y0


def tile(b):
    a = np.unpackbits(np.frombuffer(b, np.uint8).reshape(2, 8, 1), axis=2); return a[0] | a[1] << 1
