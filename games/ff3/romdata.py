"""ファイナルファンタジーIII の ROM の中の表を読む（build.py と試験で使う）．番地は NOTES.md．P は見出し 16 バイトを除いた ROM．at(バンク, 番地) のバンクは 8KB きざみ"""
import numpy as np

HEX = "666666 002a88 1412a7 3b00a4 5c007e 6e0040 670600 561d00 333500 0b4800 005200 004f08 00404d 000000 000000 000000 adadad 155fd9 4240ff 7527fe a01acc b71e7b b53120 994e00 6b6d00 388700 0c9300 008f32 007c8d 000000 000000 000000 fffeff 64b0ff 9290ff c676ff f36aff fe6ecc fe8170 ea9e22 bcbe00 88d800 5ce430 45e082 48cdde 4f4f4f 000000 000000 fffeff c0dfff d3d2ff e8c8ff fbc2ff fec4ea feccc5 f7d8a5 e4e594 cfef96 bdf4ab b3f3cc b5ebf2 b8b8b8 000000 000000".split()
RGB = np.array([[int(h[i:i + 2], 16) for i in (0, 2, 4)] for h in HEX], np.uint8)
# 文字の番号．かな・カナの並びは規則的なので，まとめて書く
TEXT = {}
for a, s in ((0x28, "ヴがぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽヴガギグゲゴザジズゼゾダヂヅデドバビブベボパピプペポ"), (0x77, "ぁぃぅぇぉっゃゅょ０１２３４５６７８９あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわんァィゥェォッャュョ、。ー…！？"), (0xCA, "アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワン")):
    for i, c in enumerate(s): TEXT[a + i] = c
TEXT[0xFF] = "　"; TEXT[0x28] = "ヴ"


def tiles(b):
    a = np.frombuffer(bytes(b), np.uint8).reshape(-1, 16); return np.unpackbits(a[:, :8, None], axis=2) | np.unpackbits(a[:, 8:, None], axis=2) << 1


class Rom:
    def __init__(self, P): self.P = P
    def at(self, b, a, n): o = b * 0x2000 + (a & 0x1FFF); return self.P[o:o + n]
    def str(self, i):
        o = 0x30000 + i * 2; o = 0x30000 + (self.P[o] | self.P[o + 1] << 8); s = ""
        while self.P[o]:
            c = self.P[o]; o += 1
            if c < 0x20: o += 1; continue        # 位置合わせなどの指図（1バイトの数つき）
            s += TEXT.get(c, "")
        return s.strip("　")
    # ---- 世界の地図．w＝0 浮遊大陸，2 沈んだ世界，3 地上，4 海の底 ----
    def world(self, w):
        pt = (0x90, 0x90, 0x92, 0x94, 0x96)[w]; o = np.zeros((256, 256), np.uint8)
        for y in range(256):
            a = (pt - 0x90) * 0x100 + 0xD000 + y * 2; v = (self.P[a] | self.P[a + 1] << 8) + 0x1000; p = 0xC000 + v; x = 0
            while x < 256:
                t = self.P[p]; p += 1
                if t & 0x80: n = self.P[p] or 256; p += 1; o[y, x:x + n] = t & 0x7F; x += n
                else: o[y, x] = t; x += 1
        return o
    def worldtiles(self, w):
        """128 マスぶんの 16×16 の絵"""
        k = w >> 1; lay = bytearray(0x200); com, own = self.at(0, 0x8000, 0x100), self.at(0, 0x8100 + k * 0x100, 0x100); att = self.at(0, 0x8400, 0x40) + self.at(0, 0x8440 + k * 0x40, 0x40); g = tiles(self.at(10, 0x8C00, 0x800) + self.P[0x15400 + k * 0x800:0x15C00 + k * 0x800]); pal = self.worldpal(w); o = np.zeros((128, 16, 16, 3), np.uint8)
        for t in range(128):
            src = com if t < 64 else own; i = t & 63; c = att[t] & 3; p = RGB[np.array([pal[0]] + list(pal[c * 4 + 1:c * 4 + 4])) & 63]
            for q in range(4): o[t, (q >> 1) * 8:(q >> 1) * 8 + 8, (q & 1) * 8:(q & 1) * 8 + 8] = p[g[src[i + q * 64]]]
        return o
    def worldpal(self, w): return self.at(0, 0x9640 + (w >> 1) * 16, 16)
    def worldprops(self, w): return self.at(0, 0x8500 + (w >> 1) * 0x100, 0x100)
    def title(self, m):
        """場所 m の名前（入った時に出る物．無い場所は空）"""
        t = self.P[0x4000 + m * 16 + 2]; return "" if t == 0xFF else self.str(0x100 + t)
    def entrances(self, w):
        """世界 w の入口 [x, y, 場所の番号]（となりあうマスは1つにまとめる）"""
        M = self.world(w); pr = self.worldprops(w); L = []
        for y in range(256):
            for x in range(256):
                t = int(M[y, x]); a, b = pr[t * 2], pr[t * 2 + 1]
                if not a & 0x80: continue
                m = self.at(0, (0x8800 if w == 0 else 0x8840) + (b & 63), 1)[0] + (256 if w else 0)
                q = [e for e in L if e[2] == m and abs(e[0] - x) < 8 and abs(e[1] - y) < 8]
                if q: continue
                L.append([x, y, m])
        return L
