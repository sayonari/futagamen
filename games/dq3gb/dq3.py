"""ゲームボーイ版 ドラゴンクエストIII の ROM の表を読む部品（NOTES.md に形の説明）"""
import struct, unicodedata
import numpy as np
class Rom:
    def __init__(s, rom): s.r = rom; s.memo = {}
    def o(s, b, a): return a if a < 0x4000 else b * 0x4000 + a - 0x4000
    def b(s, b, a, n): o = s.o(b, a); return s.r[o:o + n]
    def w(s, b, a): return struct.unpack("<H", s.b(b, a, 2))[0]
    def unpack(s, bk, a):
        """LZ：長さ 2 バイト，8 個ぶんの印（下から．1＝そのまま1バイト），0＝2 バイトで（下 4 ビット＝長さ−3，残り 12 ビット＝何バイト前か）．頭より前は 0"""
        if (bk, a) in s.memo: return s.memo[bk, a]
        p = s.o(bk, a); r = s.r; n = r[p] | r[p + 1] << 8; p += 2; out = bytearray(); f = k = 0
        while len(out) < n:
            if not k: f = r[p]; p += 1; k = 8
            k -= 1; m = f & 1; f >>= 1
            if m: out.append(r[p]); p += 1; continue
            v = r[p] | r[p + 1] << 8; p += 2; q = len(out) - (v >> 4)
            for _ in range((v & 15) + 3): out.append(out[q] if 0 <= q < len(out) else 0); q += 1
        s.memo[bk, a] = bytes(out[:n]); return s.memo[bk, a]
    AREA = 0x4AD3
    def areas(s):
        """場所の番号（0〜127）→ [(番地, バンク)]"""
        P = [s.w(3, s.AREA + 2 * i) for i in range(128)]; ends = sorted(set(P)) + [0x4FE7]; out = {}
        for i, p in enumerate(P):
            e = ends[ends.index(p) + 1]; out[i] = [(s.w(3, p + 3 * j), s.b(3, p + 3 * j + 2, 1)[0]) for j in range((e - p) // 3)]
        return out
    def head(s, a, bk):
        q = s.b(bk, a, 28); w = lambda i: q[i] | q[i + 1] << 8
        return dict(w=q[0] * 16, h=q[1] * 16, x=list(q[2:6]), pal=w(6), cell=w(8), hi=w(10), lo=w(12), ohi=w(14), olo=w(16), gb=q[18], g0=w(19), g1=w(21), ea=w(23), ec=w(25), ee=q[27], bank=bk)
    def layers(s, h):
        n = h["w"] * h["h"]; L = [np.frombuffer(s.unpack(h["bank"], h[k])[:n].ljust(n, b"\0"), np.uint8).reshape(h["h"], h["w"]).astype(int) for k in ("hi", "lo", "ohi", "olo")]
        return (L[0] & 1) << 8 | L[1], L[0] >> 1 & 15, L[2], L[3]
    # ---- 文 ----
    def text(s, b, a, end=0xF0, n=200):
        o = ""; i = s.o(b, a); e = i + n
        while i < e:
            c = s.r[i]; i += 1
            if c == end: break
            if c == 0xE5: o += KANJI[s.r[i]] if s.r[i] < len(KANJI) else "?"; i += 1; continue
            o += FONT[c] if c < len(FONT) else "<%02X>" % c
        return o, a + i - s.o(b, a)
    def names(s, b, a, n):
        o = []
        for _ in range(n): t, a = s.text(b, a); o.append(t)
        return o, a
    # ---- マスの出来事（種類 b，番号 c）：1＝移動，12＝宝箱，33〜37・40＝調べると出る物 ----
    def events(s, h):
        g, rm, b, c = s.layers(h); ys, xs = np.nonzero(b); return [(int(b[y, x]), int(c[y, x]), int(x), int(y)) for y, x in zip(ys, xs)]
    def warp(s, a, i):
        """移動 i の行き先：(旗, 場所, 階, 4 バイト)"""
        t = s.w(0xC, 0x46D2 + 2 * a); q = s.b(0xC, s.w(0xC, t + 2 * i), 7); return tuple(q)
    # ---- 敵 ----
    def lzm(s, bk, a):
        """もう1つの LZ（I・II と同じ形）：長さ 2，目印 1，目印のあとは 位置 12 ビットと長さ−4"""
        p = s.o(bk, a); r = s.r; n = r[p] | r[p + 1] << 8; m = r[p + 2]; p += 3; out = bytearray()
        while len(out) < n:
            c = r[p]; p += 1
            if c != m: out.append(c); continue
            q = r[p] | (r[p + 1] >> 4) << 8; k = (r[p + 1] & 15) + 4; p += 2
            if q >= n: q -= 0x1000
            if k == 0x13: k = r[p] + 0x13; p += 1
            for _ in range(k):
                if len(out) >= n: break
                out.append(out[q] if 0 <= q < len(out) else 0); q += 1
        return bytes(out)
    MONS = 176
    def mon(s, k):
        q = s.b(0x10, 0x6A99 + 26 * k + 1, 26); p = s.b(0x12, 0x49CB + k, 1)[0]; d = s.b(0x12, 0x4A75 + 3 * p, 3)
        return dict(atk=q[0] | (q[6] & 3) << 8, df=q[1] | (q[6] >> 2 & 3) << 8, agi=q[2], hp=q[3] | q[4] << 8, mp=q[5], ex=q[21] | q[22] << 8, g=q[23], drop=q[24], raw=q, pic=p, w=d[0], h=d[1])
    def monpic(s, k, m): return s.lzm(0xE0, s.w(0xE0, 0x4001 + 2 * m["pic"])), s.b(0xE0, s.w(0xE0, 0x7931 + 2 * k), 32)
FONT = ("0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZあいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをんぁぃぅぇぉっゃゅょアイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲンァィゥェォッャュョ゛゜＊「」？！…。～ー／●★☾♥◆・：  "
        "がぎぐげござじずぜぞだぢづでどばびぶべぼガギグゲゴザジズゼゾダヂヅデドバビブベボぱぴぷぺぽパピプペポ")
KANJI = ""
