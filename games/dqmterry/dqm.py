"""テリーのワンダーランド（GB）の ROM の読み方．番地は バンク<<16|番地．V1.0 と V1.1 は，ここで読む表がすべて同じ"""
import unicodedata
import numpy as np
S = "　0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZあいうえおかきくけこさしすせそたちつってとなにぬねのはひふへほまみむめもやゃゆゅよょらりるれろわをんアァイィウゥエェオォカキクケコサシスセソタチツッテトナニヌネノハヒフヘホマミムメモヤャユュヨョラリルレロワヲン"
CH = {i - 1: c for i, c in enumerate(S) if i}; CH.update({0x8D: "゙", 0x8E: "゚", 0x8F: "。", 0x90: "　", 0x91: "ぁ", 0x92: "ぃ", 0x93: "ぅ", 0x94: "ぇ", 0x95: "ぉ", 0x96: "「", 0x97: "」", 0x98: "？", 0x99: "！", 0x9A: "、", 0x9B: "・", 0x9C: "ー", 0x9D: "～", 0x9E: "／"})
def off(a): b, p = a >> 16, a & 0xFFFF; return b * 0x4000 + p - 0x4000 if p >= 0x4000 else p
def text(b): return unicodedata.normalize("NFC", "".join(CH.get(c, "") for c in b))
class Rom:
    def __init__(s, d): s.d = d; s.N = s.strs(0x40404E, 1324)
    def b(s, a, n=1): return s.d[off(a):off(a) + n]
    def w(s, a): return s.d[off(a)] | s.d[off(a) + 1] << 8
    def strs(s, a, n):
        """40:404E から：文の番地が並ぶ表．文は $F0 で終わる"""
        o = []; bk = a >> 16 << 16
        for i in range(n):
            p = off(bk | s.w(a + 2 * i)); e = s.d.index(0xF0, p); o.append(text(s.d[p:e]))
        return o
    def lz(s, bank, idx):
        """00:195C の展開．頭 3 バイト（長さ 2，しるし 1）．しるしの次は 位置 12 ビットと長さ 4 ビット（出した物の中の番地で指す）"""
        d = s.d; b = bank * 0x4000; p = b + ((d[b + 1 + 2 * idx] | d[b + 2 + 2 * idx] << 8) & 0x3FFF); n = d[p] | d[p + 1] << 8; mk = d[p + 2]; p += 3; o = bytearray()
        while len(o) < n:
            c = d[p]; p += 1
            if c != mk: o.append(c); continue
            q = d[p] | (d[p + 1] >> 4) << 8; l = (d[p + 1] & 15) + 4; p += 2
            if l == 0x13: l = d[p] + 0x13; p += 1
            for _ in range(l):
                v = q if q < len(o) else q - 0x1000; o.append(o[v] if v >= 0 else 0); q += 1
                if len(o) >= n: break
        return bytes(o)
    def pic(s, i):
        """まものの戦いの絵 48×48（00:2F6E の表 → 絵の番号とバンク，色は 17:62FD）→ RGBA．外がわの白だけを透かす"""
        q = off(0x2F6E) + 2 * i; b = s.lz(s.d[q + 1], s.d[q]).ljust(576, b"\0")[:576]; a = np.frombuffer(b, np.uint8).reshape(36, 8, 2); u = np.unpackbits(a[:, :, 0:1], 2) | np.unpackbits(a[:, :, 1:2], 2) << 1; u = u.reshape(6, 6, 8, 8).transpose(0, 2, 1, 3).reshape(48, 48)
        v = [s.w(0x1762FD + 8 * i + 2 * k) for k in range(4)]; P = np.array([[(x >> k & 31) * 255 // 31 for k in (0, 5, 10)] for x in v], np.uint8); bg = np.zeros((50, 50), bool); fr = np.zeros((50, 50), bool); m = np.ones((50, 50), bool); m[1:49, 1:49] = u == 1; fr[0, 0] = True
        while fr.any():
            bg |= fr; g = np.zeros_like(fr); g[1:] |= fr[:-1]; g[:-1] |= fr[1:]; g[:, 1:] |= fr[:, :-1]; g[:, :-1] |= fr[:, 1:]; fr = g & m & ~bg
        return np.dstack([P[u], np.where(bg[1:49, 1:49], 0, 255).astype(np.uint8)])
