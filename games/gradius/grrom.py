"""グラディウスの ROM の中の表を読む：面の地形，出てくる敵の台本（build.py と試験で使う）．番地は NOTES.md の「ROM の中の表」"""
import re
import numpy as np
HEX = "666666 002a88 1412a7 3b00a4 5c007e 6e0040 670600 561d00 333500 0b4800 005200 004f08 00404d 000000 000000 000000 adadad 155fd9 4240ff 7527fe a01acc b71e7b b53120 994e00 6b6d00 388700 0c9300 008f32 007c8d 000000 000000 000000 fffeff 64b0ff 9290ff c676ff f36aff fe6ecc fe8170 ea9e22 bcbe00 88d800 5ce430 45e082 48cdde 4f4f4f 000000 000000 fffeff c0dfff d3d2ff e8c8ff fbc2ff fec4ea feccc5 f7d8a5 e4e594 cfef96 bdf4ab b3f3cc b5ebf2 b8b8b8 000000 000000".split()
RGB = np.array([[int(h[i:i + 2], 16) for i in (0, 2, 4)] for h in HEX], np.uint8)

BANK = [0, 0, 1, 0, 0, 2, 3]        # 面で使う背景の絵のバンク


class Rom:
    """番地は，表を読む命令の形で探す（米国版は表の場所が少しずつ違うため）"""
    def __init__(self, P):
        self.P = P; w = lambda pat, k=1: (lambda m: m.group(k)[0] | m.group(k)[1] << 8)(re.search(pat, P, re.S))
        self.WAVE = w(rb"\xa5\x19\x0a\xa8\xb9(..)\x85\x98\xb9"); self.KIND = w(rb"\xb9(..)\x18\x65\x9a"); self.FORM = w(rb"\xaa\xbd(..)\x29\x0f\x85\x69"); self.TYPE = w(rb"\xa8\xb9(..)\x85\x6c")
        self.PAGE = w(rb"\xaa\xbd(..)\x85\xa0\xbd"); m = rb"\x0a\xa8\xb9(..)\x18\x7d(..)\x85\xa0"; self.MUL, self.BASE = w(m), w(m, 2); self.BLOCK = w(rb"\x85\xae\xbd(..)\x85\xa2"); self.ATTR = w(rb"\x85\xa5\xbd(..)\x85\xa6"); self.FILL = w(rb"\xa8\xb9(..)\x9d\x00\x07\xe8\xc6\x99")
        self.len = w(rb"\xa5\x3f\xd9(..)\x90") - 0x8000; self.PAL = P.find(bytes([0x19, 0x2A, 0x30, 0x0F, 0x07, 0x17, 0x26]))
        assert self.PAL > 0, "色の表が想定の場所にない"
    def palette(self, s):
        """背景の色 16（面の色は 9 バイトごと．面 1・4・5＝0 番目，2＝1，3＝2，6＝3，7＝4）"""
        P, k = self.P, self.PAL + [0, 1, 2, 0, 0, 3, 4][s] * 9; return [0x0F, 0x12, 0x30, 0x0F, 0x0F, 0x27, 0x30, 0x0F, 0x0F] + list(P[k:k + 3]) + [0x0F] + list(P[k + 4:k + 7])
    def bank(self, s): return BANK[s]
    def u(self, a): return self.P[a - 0x8000] | self.P[a - 0x7FFF] << 8
    def b(self, a, n=1): return self.P[a - 0x8000:a - 0x8000 + n]
    def block(self, x, t):
        """32×32 の絵（4×4 の絵の番号）と，色の組4つ"""
        p = self.u(self.u(self.BLOCK + x * 2) + t * 2); at = self.b(self.u(self.ATTR + x * 2) + t)[0]; o = np.zeros((4, 4), int)
        for r in range(4):
            c = 0
            while c < 4:
                v = self.b(p)[0]; p += 1
                if v and not v & 0xF0:
                    if v in (7, 8): o[r, c:c + 2] = 0xED if v == 7 else 0; c += 2
                    elif v in (9, 10):
                        for k in range(c, 4): o[r, k] = 0x40 | ((v & 1) ^ (k - c & 1))
                        c = 4
                    else: o[r, c:] = self.b(self.FILL + v)[0]; c = 4
                else: o[r, c] = v; c += 1
        return o, at
    def page(self, s, p):
        """面 s の p 番目の画面 → 絵の番号 28×32 と，16×16 ごとの色の組"""
        v = self.b(self.u(self.PAGE + s * 2) + p)[0]; x = s
        if s: x, v = (0, 0) if v == 0 else (s, v - 1)
        a = self.u(self.MUL + v * 2) + self.u(self.BASE + x * 2); T = self.b(a, 56); o = np.zeros((28, 32), int); q = np.zeros((14, 16), int)
        for r in range(7):
            for c in range(8):
                m, at = self.block(x, T[r * 8 + c]); o[r * 4:r * 4 + 4, c * 4:c * 4 + 4] = m
                for k in range(4): q[r * 2 + (k >> 1), c * 2 + (k & 1)] = at >> k * 2 & 3
        return o, q
    def waves(self, s):
        """面 s の敵の台本：[出る位置（$3F:$3E）, 種類の番号, …]"""
        L = []; top = self.u(self.WAVE + s * 2)
        for k in range(8):
            p = self.u(top + k * 2)
            if k and p == self.u(top + k * 2 - 2): break
            while self.b(p)[0] != 0xFF:
                b0, b1 = self.b(p, 2)
                if b1 >= 0xF0: L.append([k * 512 + b0 * 2, "x"] + list(self.b(p + 1, 4))); p += 5
                elif b1 & 0x80: L.append([k * 512 + b0 * 2, "f"] + list(self.b(self.u(self.KIND + 2) + (b1 & 0x7F) * 4, 4))); p += 2
                else: L.append([k * 512 + b0 * 2, "g"] + list(self.b(self.u(self.KIND) + b1 * 3, 3))); p += 2
                if len(L) > 400: return L
        return L
    def forecast(self, s):
        """下画面へ渡す台本：[右の端に出るときの面の位置, 絵の名前, 数, 高さ（編隊は1機ずつの並び）, カプセルか（1＝赤い敵 2＝編隊をぜんぶ倒す）, 左から出るか]"""
        L = []
        for w in self.waves(s):
            if w[1] == "f":
                a, t, f, k = w[2:]; n = self.b(self.FORM + f * 2)[0] & 15; y = self.b(self.FORM + f * 2 + 1)[0]; red = self.b(self.TYPE + k * 3 + 2)[0] & 1; add = self.b(self.TYPE + k * 3 + 1)[0]; left = self.b(self.FORM + f * 2)[0] & 0xF0 != 0xF0; L.append([w[0], "%02x" % (0x80 | t), n, [(y + add * (i + 1)) & 255 for i in range(n)], 2 if a == 1 else red, int(left)])
            elif w[1] == "g": t = w[2] - 0xA0; left = t >= 0x30; t -= 0x30 if left else 0; L.append([w[0], {0x29: "5000", 0x27: "1up"}.get(t, "%02x" % (0x80 | t & 0x7F)), 1, w[4], w[3] & 1, int(left)])      # $29＝かくし 5000 点，$27＝かくし 1UP（通ると増えた）
            elif s == 2: L.append([w[0], "ring", 1, w[3], 0, 0])
        return L
