"""ドラゴンクエストV（SFC）の ROM の表を読む部品．どこに何があるかは NOTES.md．番地は 銀行<<16|番地（LoROM）"""
import unicodedata
import numpy as np
KATA = "アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン"; HIRA = "あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん"
CHARS = {i + 2: c for i, c in enumerate("0123456789HMPG")}; CHARS.update({16 + i: c for i, c in enumerate(HIRA)}); CHARS.update({66 + i: c for i, c in enumerate(KATA)})
CHARS.update({0x3E: "っ", 0x3F: "ゃ", 0x40: "ゅ", 0x41: "ょ", 0x70: "ッ", 0x71: "ャ", 0x72: "ュ", 0x73: "ョ", 0x74: "ァ", 0x75: "ィ", 0x76: "ェ", 0x77: "ォ", 0x78: "ー", 0x79: "？", 0x7A: "！", 1: "　"})
FLOORS = [13, 13, 11, 17, 13, 3, 9, 5, 4, 5, 12, 4, 5, 5, 5, 1, 5, 2, 10, 1, 4, 15, 7, 5, 4, 8, 5, 8, 3, 8, 5, 11, 10, 14, 4, 8, 2, 2, 2, 1, 3, 2, 1, 3, 1, 1, 1, 2, 1, 17, 26, 5, 10, 4]
NOMAP = {(21, 1)}; SPECIAL = {80: 1, 81: 8, 82: 1, 83: 3, 84: 4}      # 場所 80 から：表の置き場所が別．階も 80 から数える
WORLD = [(0x2A8D3E, 0x179A59), (0x2AC310, 0x2AB722), (0x2AD299, 0x2AC51A)]


def off(a): return (a >> 16 & 0x7F) << 15 | a & 0x7FFF


def tiles(b):
    """4bpp の 8×8 → (枚数, 8, 8)"""
    a = np.frombuffer(bytes(b), np.uint8).reshape(-1, 2, 8, 2); o = np.zeros((len(a), 8, 8), np.uint8)
    for p in range(2):
        for k in range(2): o |= np.unpackbits(a[:, p, :, k, None], axis=2) << (p * 2 + k)
    return o


def rgb(b): v = np.frombuffer(bytes(b), "<u2").astype(np.int32); c = np.stack([v & 31, v >> 5 & 31, v >> 10 & 31], -1); return (c << 3 | c >> 2).astype(np.uint8)


class Rom:
    def __init__(s, rom): s.d = rom; s.T = {}; s.chips = [None, None]
    def b(s, a, n=1): o = off(a); return s.d[o:o + n]
    def w(s, a): o = off(a); return s.d[o] | s.d[o + 1] << 8
    def text(s, b):
        o = m = ""
        for c in b:
            if c in (0x83, 0x84): m = "゚" if c == 0x83 else "゙"; continue
            o += CHARS.get(c, "") + m; m = ""
        return unicodedata.normalize("NFC", o)
    def names(s, a, n):
        o = []; p = off(a)
        for _ in range(n): k = s.d[p]; o.append(s.text(s.d[p + 1:p + 1 + k])); p += 1 + k
        return o
    def rle(s, a, at=False):
        """$80 より小さい数 n＝あとの n+1 バイトをそのまま，$80 は終わり，それより大きい数＝次の1バイトを (n&$7F)+1 回"""
        o = bytearray(); p = off(a) if not at else a; d = s.d
        while True:
            c = d[p]
            if c == 0x80: return bytes(o), p + 1
            if c & 0x80: o += d[p + 1:p + 2] * ((c & 0x7F) + 1); p += 2
            else: o += d[p + 1:p + 2 + c]; p += 2 + c
    # ---- 町・洞くつの地図 ----
    # タイルの番号は，場所 80 からの分を 4096 からにする（絵も，色の組の表も，チップの表も別にある）
    def tile(s, i):
        if i not in s.T: s.T[i] = tiles(s.b(((0x1F if i & 4096 else 0x13) + (i >> 10 & 3)) << 16 | 0x8000 + (i & 1023) * 32, 32))[0]
        return s.T[i]
    def tilepal(s, i): v = s.b((0x0FCF83 if i & 4096 else 0x2A8781) + ((i & 4095) >> 1))[0]; return ((v & 15) if i & 1 else v >> 4) + 1
    def chip(s, k, sp=0):
        """チップ k → (幅, 高さ, 奥の段数, 属性, [タイルの語])．並びは頭から順に詰まっている"""
        if not s.chips[sp]:
            p = off(0x178369 if sp else 0x168000); s.chips[sp] = {}
            for i in range(2048):
                if p + 200 > len(s.d): break
                h = (s.d[p] & 7) + 1; w = (s.d[p] >> 3 & 7) + 1; s.chips[sp][i] = (w, h, s.d[p + 1] >> 4, s.d[p + 2], np.frombuffer(s.d[p + 3:p + 3 + 2 * w * h], "<u2")); p += 3 + 2 * w * h
        return s.chips[sp][k]
    def pal(s, a, f, night=0):
        p = off(0x2A8690); n = None
        while s.d[p] != 0xFF:
            q = s.d[p:p + 5]
            if q[0] == a and q[1] in (0xFF, f) and (q[2] == 0xFF or q[2] & 0x80): n = q[4]; break
            p += 5
        if n is None:
            p = off(0x10DEBC); n = 0
            while s.d[p] != 0xFF:
                if s.d[p] == a:
                    n = s.d[p + 1]; p += 2
                    while s.d[p] != 0xFF:
                        if s.d[p] == f: n = s.d[p + 1]; break
                        p += 2
                    break
                while s.d[p] != 0xFF: p += 1
                p += 1
        t = s.w(0x10DFE4 + 4 * n + 2 * night); P = np.zeros((8, 16, 3), np.uint8); idx = [s.w((0x100000 | t) + 2 * i) for i in range(7)]
        for i, k in enumerate(idx): P[i + 1] = rgb(s.b(0x100000 + ((0xE5C8 + 32 * k) & 0xFFFF), 32))
        return P
    def map(s, a, f):
        """場所 a の階 f → (幅, 高さ, タイルの語 [奥, 手前]（0＝無し，それ以外＝番号＋1）, 属性 [奥, 手前])．1 マス 8 ドット"""
        sp = a >= 80; q = off(0x1F0000 | s.w(0x1FCEB6 + 2 * (a - 80))) + 3 * (f - 80) if sp else off(0x0F0000 | s.w(0x0F8ED7 + 2 * a)) + 3 * f; p = off(s.d[q + 2] << 16 | s.d[q] | s.d[q + 1] << 8); d = s.d
        W, H, nb = d[p + 1], d[p + 2], d[p + 6]; p += 7; n = W * H; L = np.zeros((2, n), np.int32); A = np.zeros((2, n), np.uint8)
        def put(c, at):
            w, h, top, at0, t = c
            for y in range(h):
                l = 1 if y < top else 0
                for x in range(w):
                    k = at + y * W + x
                    if k < n: v = int(t[y * w + x]); L[l, k] = (v & 0xC000) << 2 | (v & 0xFFF) + (4097 if sp else 1); A[l, k] = at0 | (0x80 if y == h - 1 and x == w - 1 else 0)
        if d[p] & 0x80:
            c = s.chip((d[p] & 7) << 8 | d[p + 1], sp); p += 2
            for y in range(0, H, c[1]):
                for x in range(0, W, c[0]): put(c, y * W + x)
        else: p += 2
        pos = p * 8
        def bits(k):
            nonlocal pos
            b = pos >> 3; v = int.from_bytes(d[b:b + 4], "big") >> (32 - k - (pos & 7)) & (1 << k) - 1; pos += k; return v
        c = None
        while True:
            if not bits(1): put(c, bits(nb))
            elif not bits(1): c = s.chip(bits(11), sp)
            elif not bits(1):
                a0, a1 = bits(nb), bits(nb); w, h = c[:2]
                for y in range(a0 // W, a1 // W + 1, h):
                    for x in range(a0 % W, a1 % W + 1, w): put(c, y * W + x)
            else: break
        return W, H, L.reshape(2, H, W), A.reshape(2, H, W)
    def draw(s, m, P):
        """→ 絵（高さ×8, 幅×8, 3）"""
        W, H, L, _ = m; o = np.zeros((H * 8, W * 8, 3), np.uint8)
        for l in range(2):
            for y, x in zip(*np.nonzero(L[l])):
                v = int(L[l, y, x]); t = (v & 0x3FFF) - 1; q = s.tile(t)
                if v & 0x10000: q = q[:, ::-1]
                if v & 0x20000: q = q[::-1]
                g = o[y * 8:y * 8 + 8, x * 8:x * 8 + 8]; k = q > 0; g[k] = P[s.tilepal(t)][q[k]]
        return o
