"""桃太郎伝説の ROM の中の表を読む（build.py と試験で使う）．番地は NOTES.md．P は見出し 16 バイトを除いた ROM．at(バンク, 番地) のバンクは 16KB きざみ（15 は $C000 に固定）"""
import unicodedata
import numpy as np

HEX = "666666 002a88 1412a7 3b00a4 5c007e 6e0040 670600 561d00 333500 0b4800 005200 004f08 00404d 000000 000000 000000 adadad 155fd9 4240ff 7527fe a01acc b71e7b b53120 994e00 6b6d00 388700 0c9300 008f32 007c8d 000000 000000 000000 fffeff 64b0ff 9290ff c676ff f36aff fe6ecc fe8170 ea9e22 bcbe00 88d800 5ce430 45e082 48cdde 4f4f4f 000000 000000 fffeff c0dfff d3d2ff e8c8ff fbc2ff fec4ea feccc5 f7d8a5 e4e594 cfef96 bdf4ab b3f3cc b5ebf2 b8b8b8 000000 000000".split()
RGB = np.array([[int(h[i:i + 2], 16) for i in (0, 2, 4)] for h in HEX], np.uint8)


def pics(b):
    a = np.frombuffer(bytes(b), np.uint8).reshape(-1, 16); return np.unpackbits(a[:, :8, None], axis=2) | np.unpackbits(a[:, 8:, None], axis=2) << 1


T = {}
def _put(a, s):
    for i, c in enumerate(s): T[a + i] = c
_put(0, "0123456789"); _put(0x0A, ["A", "!!", "?", "…", "「", "」", "“", "※", "○"]); _put(0x19, "ー゛゜ゃゅょっ　")
_put(0x21, "あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわんを心技体両年大王力金ェ歳段ォャュョッヶアイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワン")


class Rom:
    def __init__(self, P): self.P = P; self.memo = {}
    def at(self, b, a, n=1): o = b * 0x4000 + (a & 0x3FFF); return self.P[o:o + n]
    def w(self, b, a): v = self.at(b, a, 2); return v[0] | v[1] << 8
    # ---- 文：7 ビットずつの並び．16 文ごとに先頭の番地 ----
    def msg(self, m, depth=0):
        """文 m．改行は \\n，ボタン待ちは /，はい・いいえの分かれ目は ?{はい:番号,いいえ:番号}"""
        if m in self.memo: return self.memo[m]
        b, i = (7, m) if m < 0x250 else (8, m - 0x250); pos = ((self.w(b, 0x8000 + (i >> 4) * 2) & 0x3FFF) + b * 0x4000) * 8; P = self.P
        def bits(n):
            nonlocal pos; v = 0
            for _ in range(n):
                v = v << 1 | P[pos >> 3] >> (7 - (pos & 7)) & 1; pos += 1
            return v
        for _ in range(m & 15):
            while True:
                c = bits(7)
                if c >= 0x7E: break
            if c == 0x7E: bits(28)
        o = ""; k = 0
        for _ in range(4000):
            c = bits(7)
            if c >= 0x7C:
                if c == 0x7C: o += "\n"; k = 0; continue
                if c == 0x7D: o += "/"; k = 0; continue
                if c == 0x7E: a = bits(14); z = bits(14); o += "?{%x,%x}" % (self._q(a), self._q(z))
                break
            if c < 0x4F: o += T.get(c + k, "<%02x>" % (c + k))
            elif c < 0x68:
                v = self.at(15, 0xE9FF + c - 0x4F)[0]; o += unicodedata.normalize("NFC", T[(v & 0x7F) + k] + ("゚" if v & 0x80 else "゙"))
            elif c < 0x72: o += T[c - 0x19]
            elif c < 0x77: o += self.msg(0x41B + c - 0x72, 1)
            elif c == 0x77: o += "【%d】" % bits(7)
            elif c == 0x78: bits(7); o += "【数】"
            elif c == 0x79: o += self.msg(0x420 + bits(7), 1)
            elif c == 0x7A: k = 0x40
            elif c == 0x7B: k = 0
        self.memo[m] = o; return o
    @staticmethod
    def _q(v): h, l = v >> 7, v & 127; return (h >> 1) << 8 | (h & 1) << 7 | l
    # ---- 地図 ----
    NMAP = 73
    def head(self, m):
        b = self.at(15, 0xD8E4 + m)[0]; h = self.w(0, 0x8000 + m * 2); w = lambda o: self.w(b, h + o)
        return {"b": b, "h": h, "blk": w(0), "tile": w(2), "attr": w(4), "w": self.at(b, h + 6)[0], "hh": self.at(b, h + 7)[0], "pal": self.at(b, h + 8, 16), "x20": self.at(b, h + 0x20)[0], "seq": self.at(b, h + 0x21, 256)}
    def block(self, H, m, i):
        """8×8 マスのかたまり i 番（圧縮を解く）"""
        b = H["b"]; a = self.w(b, H["blk"] + i * 2); o = []
        def nx():
            nonlocal a; v = self.at(b, a)[0]; a += 1; return v
        while len(o) < 64:
            v = nx()
            if m in (7, 0x24):
                hi = v >> 7; v &= 0x7F
                if v < 0x4A: o += [v] * (hi + 1)
                else: n = (v - 0x4A) * 4 + 5 + hi * 2 ; t = nx(); o += [t & 0x7F] * (n + (t >> 7))
            else:
                k = v >> 6; t = v & 0x3F
                if t < 0x3A: o += [t] * (k + 1)
                elif t < 0x3C:
                    q = (k | (v & 1) << 2) << 2
                    for j in range(4):
                        s = H["seq"][q + j]
                        if s == 0xFF: break
                        o.append(s)
                else: u = nx(); o += [u & 0x3F] * ((((t - 0x3C) << 4) | k | (u & 0xC0) >> 4) + 1)
        return o[:64]
    def tiles(self, m):
        """地図 m のマスの番号（縦×横）"""
        H = self.head(m); W, h = H["w"] * 8, H["hh"] * 8; o = np.zeros((h, W), np.uint8)
        for i in range(H["w"] * H["hh"]): o[i // H["w"] * 8:i // H["w"] * 8 + 8, i % H["w"] * 8:i % H["w"] * 8 + 8] = np.array(self.block(H, m, i)).reshape(8, 8)
        return o
    def chr(self, m):
        """地図 m のときの絵 0x90〜0xFF（256 枚ぶんの並びで返す）"""
        g = np.zeros((256, 8, 8), np.uint8); p = self.w(4, 0x800A + m * 2); t = 0x90; base = self.w(4, 0x8004)
        while t < 0x100:
            v = self.w(4, p); p += 2; n = 1
            if v & 0x8000: n = v & 0xFF or 256; v = self.w(4, p); p += 2
            g[t:t + n] = pics(self.at(4, base + v, n * 16))[:256 - t]; t += n
        return g
    def cells(self, m):
        """マスの絵 64 枚（16×16 の色つき）"""
        H = self.head(m); g = self.chr(m); o = np.zeros((128, 16, 16, 3), np.uint8)
        for t in range(128):
            d = self.at(3, H["tile"] + t * 4, 4); c = self.at(3, H["attr"] + t)[0] & 3; p = RGB[np.array([H["pal"][0]] + list(H["pal"][c * 4 + 1:c * 4 + 4])) & 63]
            for q in range(4): o[t, (q >> 1) * 8:(q >> 1) * 8 + 8, (q & 1) * 8:(q & 1) * 8 + 8] = p[g[d[q]]]
        return o
    def picture(self, m): T = self.cells(m); M = self.tiles(m); return T[M].transpose(0, 2, 1, 3, 4).reshape(M.shape[0] * 16, M.shape[1] * 16, 3)
    # ---- 鬼 ----
    NMON = 103
    def mon(self, i): return list(self.at(13, 0x969B + i * 16, 16))
    def monpic(self, i):
        """戦いの画面の絵．背景の絵（0x90〜）と，行ごとに混ざる人物の絵（0x90 より小さい）を重ねる"""
        p = self.w(5, 0x8000 + i * 2); h = self.at(5, p, 5); n = h[2] & 0x7F; g = np.zeros((256, 8, 8), np.uint8); g[0x90:0x90 + n] = pics(self.at(6 if h[2] & 0x80 else 5, h[0] | h[1] << 8, n * 16))[:0x70]; w, hh = h[3] & 15, h[4] & 15
        pal = self.at(11, 0xA888 + i * 16, 16); ox, oy = self._org(h[3], 6, 14, 10), self._org(h[4], 4, 6, 6); m = self.at(5, p + 5, w * hh); aw, ah = ((h[3] & 127) + 1 + (h[3] >> 7)) >> 1, ((h[4] & 127) + 1 + (h[4] >> 7)) >> 1; at = self.at(5, p + 5 + w * hh, aw * ah); o = np.zeros((hh * 8, w * 8, 4), np.uint8); sp = False
        for y in range(hh):
            if m[y * w] < 0x90 and m[y * w] != 0x20:        # 人物の絵で描く行（えんま大王の足もと）
                sp = True; s2 = pics(self.at(6 if h[2] & 0x80 else 5, (h[0] | h[1] << 8) + 0x700, 0x200))
                for x in range(w):
                    t = m[y * w + x]
                    if not t or t + 0x70 < 0xA0 or t + 0x70 >= 0xC0: continue
                    c = 1 if t + 0x70 >= 0xB0 else 2; q = s2[t + 0x70 - 0xA0]; r = o[y * 8:y * 8 + 8, x * 8:x * 8 + 8]; r[..., :3] = RGB[np.array(list(pal[c * 4:c * 4 + 4])) & 63][q]; r[..., 3] = (q > 0) * 255
                continue
            for x in range(w):
                c = at[((y + (oy & 1)) >> 1) * aw + ((x + (ox & 1)) >> 1)] if aw * ah else 0; q = g[m[y * w + x]] if m[y * w + x] >= 0x90 else np.zeros((8, 8), np.uint8); r = o[y * 8:y * 8 + 8, x * 8:x * 8 + 8]; r[..., :3] = RGB[np.array(list(pal[(c & 3) * 4:(c & 3) * 4 + 4])) & 63][q]; r[..., 3] = (q > 0) * 255
        if i == 0x53:                       # えんま大王の すそと足：まわりに足す 8×8（番号，色，横，縦）
            a = 0xE2AC
            while self.at(15, a)[0]:
                t, c, x, y = self.at(15, a, 4); a += 4
                if y < hh and x < w and 0xA0 <= t < 0xC0: q = s2[t - 0xA0]; r = o[y * 8:y * 8 + 8, x * 8:x * 8 + 8]; k = q > 0; r[k, :3] = RGB[np.array(list(pal[(c & 3) * 4:(c & 3) * 4 + 4])) & 63][q][k]; r[k, 3] = 255
        return o, (ox, oy), sp
    @staticmethod
    def _org(v, a, big, small):
        d = max(0, a - ((v & 0x7C) >> 1)); x = small + (v >> 7) + d; return x if a == 4 or x >= 14 else 14 + (v >> 7)
    def npc(self, k):
        """村の人の絵（種類 k，16×16）．None なら桃太郎"""
        g = pics(self.at(3, 0x8020, 0x1000)); pal = bytes.fromhex("0f3603300f350f150f3006260f360824"); o = np.zeros((16, 16, 4), np.uint8)
        b, f = self.at(14, 0xBCFD + k * 2, 2) if k is not None else (0, 0)      # 桃太郎は 28〜31 番（下向き）
        for i in range(4):
            v = self.at(14, 0x8920 + (f & 0x7F) * 4 + i)[0] if k is not None else 28 + i; q = g[((b & 0xFC) + (v & 0x3F)) & 255]; q = q[:, ::-1] if v & 0x40 else q; q = q[::-1] if v & 0x80 else q; c = (b & 3) if k is not None else 3; r = o[(i >> 1) * 8:(i >> 1) * 8 + 8, (i & 1) * 8:(i & 1) * 8 + 8]
            r[..., :3] = RGB[np.array(list(pal[c * 4:c * 4 + 4])) & 63][q]; r[..., 3] = (q > 0) * 255
        return o
    # ---- 出入り口・人・店 ----
    def rows(self, b, a, n, mx=200):
        o = []
        while self.at(b, a)[0] != 0xFF and len(o) < mx: o.append(list(self.at(b, a, n))); a += n
        return o
    def doors(self, m):
        """[x, y, 行き先の地図, 番号か出る所 …]"""
        if m >= 40: return self.rows(10, self.w(10, 0xB9CD + (m - 40) * 2), 5)
        return [[x, y, d, k] for x, y, k, d in self.rows(10, self.w(10, 0xB510 + m * 2), 4)] if m < 16 else []
    def people(self, m): return [[x & 127, y, t, i] for x, y, t, i in self.rows(10, self.w(10, 0xBBFF + m * 2), 4, 16)]
    def statues(self): return [[x, y, a | b << 8] for x, y, a, b in self.rows(10, 0xB7E8, 4)]
    def boxes(self):
        """つづら：同じ表を全部の洞窟で使い，（横，縦）だけで引く．[地図, x, y, 品, 何番目]"""
        t = self.rows(10, 0xBBC2, 3); o = []
        for m in range(40, 73):
            T = self.tiles(m)
            for y, x in zip(*np.nonzero(T == 0x24)):
                k = next((i for i, r in enumerate(t) if r[0] == x and r[1] == y), None); o.append([m, int(x), int(y), t[k][2] if k is not None else 0, -1 if k is None else k])
        return o
    def price(self, i): return self.w(14, 0x9D48 + i * 2)
    def shop(self, v): p = self.w(14, 0x9E02 + v * 2); return list(self.at(14, p + 1, self.at(14, p)[0]))
    def zones(self): return list(self.at(13, 0xB63C, 1024))
    def lists(self, b, a, n):
        o = []
        for _ in range(n): k = self.at(b, a)[0]; o.append(list(self.at(b, a + 1, k))); a += k + 1
        return o
    def portrait(self, q):
        """「つよさ」の画面の桃太郎．q＝[x, y, 絵の番号, 色, …]（sprites.json．数字だけ）"""
        q = [q[i:i + 4] for i in range(0, len(q), 4)]; g = pics(self.P[0x131F2:0x131F2 + 0x560]); pal = bytes.fromhex("0f1736300f173c300f1733300f252830"); o = np.zeros((max(a[1] for a in q) + 8, max(a[0] for a in q) + 8, 4), np.uint8)
        for x, y, t, c in q[::-1]: v = g[t]; v = v[:, ::-1] if c & 64 else v; k = v > 0; r = o[y:y + 8, x:x + 8]; r[k, :3] = RGB[np.array(list(pal[(c & 3) * 4:(c & 3) * 4 + 4])) & 63][v][k]; r[k, 3] = 255
        return o
    def pet(self, k):
        """お供の絵．0 イヌ，1 キジ，2 サル"""
        g = pics(self.P[0x13752:0x13832]); t, w, pal = (([10, 11, 12, 13], 2, "0f1b2c30"), ([4, 5, 6, 7, 8, 9], 3, "0f152830"), ([0, 1, 2, 3], 2, "0f162630"))[k]; o = np.zeros((16, w * 8, 4), np.uint8)
        for i, a in enumerate(t): r = o[i // w * 8:i // w * 8 + 8, i % w * 8:i % w * 8 + 8]; r[..., :3] = RGB[np.array(list(bytes.fromhex(pal))) & 63][g[a]]; r[..., 3] = (g[a] > 0) * 255
        return o
