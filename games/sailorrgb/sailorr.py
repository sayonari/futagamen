"""美少女戦士セーラームーンR（ゲームボーイ，CRC32 EA759875）の ROM を読む部品：場面（4096 ドット幅の大きな世界を切り出す），扉，人物，セリフ"""
import os, sys


class Rom:
    def __init__(s, r): s.r = r
    def b(s, k, a): return s.r[a if a < 0x4000 else (k - 1) * 0x4000 + a]
    def w(s, k, a): return s.b(k, a) | s.b(k, a + 1) << 8
    def unz(s, k, p):
        """絵や並びの圧縮（0:1242）"""
        n = s.b(k, p) + 1; q = p + (n - 1 >> 2) + 2; o = bytearray()
        for i in range(n):
            f = s.b(k, p + 1 + (i >> 2)) >> (6 - 2 * (i & 3)) & 3
            if f == 0: o += bytes(16); continue
            if f == 1: o += bytes(s.b(k, q + j) for j in range(16)); q += 16; continue
            m = s.w(k, q); q += 2; t = bytearray(16)
            for j in range(16):
                if m >> (15 - j) & 1: t[j] = s.b(k, q); q += 1
            if f == 3:
                for j in range(14): t[j + 2] ^= t[j]
            o += t
        return bytes(o)
    def level(s, i, action=False):
        """場面の設定 26 バイト → dict．action＝たたかいの場面 1〜8，そうでなければ歩く場面 0〜22"""
        p = 0x4F3E + 26 * (i - 1) if action else 0x5052 + 26 * i; w = lambda j: s.w(3, p + j)
        return dict(gb=s.b(3, p), gfx=w(1), cb=s.b(3, p + 3), quad=w(4), chunk=w(6), at=w(8), attr=w(10), x0=w(12), x1=w(14), y0=w(16), y1=w(18), door=w(20), man=w(22), foot=s.b(3, p + 24), base=s.b(3, p + 25))
    def cells(s, L, x0, y0, x1, y1):
        """世界の (x0, y0)〜(x1, y1) の 16×16 マスの番号"""
        o = []
        for y in range(y0 >> 4, y1 + 15 >> 4):
            row = []
            for x in range(x0 >> 4, x1 + 15 >> 4):
                p = s.w(3, 0x4000 + (y >> 3) * 64 + (x >> 3 & 31) * 2)
                if not 0x4000 <= p < 0x8000: row.append(255); continue
                c = s.b(L["cb"], p + (y >> 1 & 3) * 4 + (x >> 1 & 3)); row.append(s.b(L["cb"], L["chunk"] + c * 4 + (y & 1) * 2 + (x & 1)))
            o.append(row)
        return o
    def text(s, k, p):
        """セリフ → [字の列, 進みの新しい値（無ければ 0）, たたかい（無ければ −1）, いなくなる人]．改ページ \\f，顔が変わる所 \\v"""
        o = ""; to = 0; act = -1; gone = []; game = None
        for _ in range(6000):
            c = s.b(k, p); p += 1
            if c == 0xFF: break
            if c in (0xE0, 0xE3): o += "\n"
            elif c == 0xE2: o += "\f"
            elif c == 0xEB: to = -1
            elif c == 0xEE:
                a = s.b(k, p); p += 1; f = 0x7C41 if a > 127 else s.w(10, 0x7C21 + 2 * a); v = s.b(k, p)
                if f == 0x7C7B: to = v
                elif f == 0x7C67: act = v
                elif f == 0x7CBA: gone.append(v)
                elif f == 0x7C4D: game = [v, s.b(k, p + 1)]
                p += {0x7C41: 0, 0x7C37: 0, 0x7C4D: 2}.get(f, 1)
            elif c == 0xEF: o += "\v"
            elif c >= 0xE1: o += "\f" if c == 0xF0 else ""
            else: o += s.one(c)
        return o, to, act, gone, game
    def pages(s, k, p):
        """セリフを 2 行ずつの画面に：[[頭からの位置, 何人めの顔か, 字], …]"""
        o = []; f = 0; cur = ""; at = p0 = p
        while True:
            c = s.b(k, p)
            if c == 0xFF or c in (0xE2, 0xF0, 0xEF):
                if cur.strip("　\n"): o.append([at - p0, f, cur.strip("\n")])
                cur = ""; at = p; f += c == 0xEF
                if c == 0xFF: return o
                p += 1; continue
            if c == 0xEE: a = s.b(k, p + 1); f2 = 0x7C41 if a > 127 else s.w(10, 0x7C21 + 2 * a); p += {0x7C41: 2, 0x7C37: 2, 0x7C4D: 4}.get(f2, 3); continue
            if c == 0xE3 and cur.count("\n"): o.append([at - p0, f, cur]); cur = cur.split("\n", 1)[1]; at = p
            x = s.one(c); cur += x; p += 1
    def one(s, c):
        if c in (0xE0, 0xE3): return "\n"
        if c >= 0xE1: return ""
        m = 0
        if 0x7F <= c < 0xC8:
            if c < 0xA0: c -= 0x70; m = 1
            elif c < 0xB9: c -= 0x5A; m = 1
            elif c < 0xBE: c -= 0x95; m = 2
            elif c < 0xC3: c -= 0x64; m = 2
            elif c == 0xC7: c = 0x43; m = 1
            else: c -= 0x37
        f = FONT[c & 127]; return "ヴ" if c == 0x43 and m else chr(ord(f) + m) if m else f
    def talk(s, t, ch, pr):
        """章 ch・進み pr のときの話 t → [字の列, 進み, たたかい, いなくなる人, ミニゲーム, 顔の番号の列]．選び方は 0:2F4B と同じ"""
        a = s.w(10, 0x4904 + 2 * t)
        if a < 0x4904: return None
        for _ in range(60):
            if s.b(10, a) == ch and pr <= s.b(10, a + 1):
                x = s.text({3: 7, 5: 7}.get(ch, 10), s.w(10, a + 2)); p = s.w(10, a + 4); return [*x, [s.b(10, p + j) for j in range(x[0].count("\v") + 1)]]
            a += 6
        return None
    def doors(s, i):
        """歩く場面 i の出入口：[おす向き（$40 上，$80 下，それより小さい数＝進みがその数の時に自動）, 左, 幅, 行き先, 着く位置の番号, 話]"""
        p = s.level(i)["door"]; o = []
        while s.b(3, p) and len(o) < 20: o.append([s.b(3, p), s.w(3, p + 1), s.b(3, p + 3), s.b(3, p + 4), s.b(3, p + 5), s.b(3, p + 6)]); p += 7
        return o
    def men(s, i):
        """歩く場面 i の人：[進みの条件 2 つ, 左, 右, だれ（話の番号）, 立つ所, 動き]"""
        p = s.level(i)["man"]; o = []
        while s.b(3, p) != 255 and len(o) < 20: o.append([s.b(3, p), s.b(3, p + 1), s.w(3, p + 2), s.w(3, p + 4), s.b(3, p + 6), s.w(3, p + 7), s.b(3, p + 9)]); p += 10
        return o
    def start(s, n):
        """章 n（1〜5）の始まり：[姿, 章, 場面, 位置の番号, だれ]"""
        return [s.b(0, 0x443 + 5 * (n - 1) + j) for j in range(5)]
    def pos(s, i): p = 0x52A8 + 4 * i; return s.w(3, p), s.w(3, p + 2)


def shown(m, p):
    """人の条件（3:5C57 と同じ）"""
    d, a = m[0], m[1]
    if d == 0: return True
    if a == 0: return p == d
    if a >= 128: return d >= p
    return p >= d and (a & 63 == 0 or p <= a & 63)

FONT = "　0123456789あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをんっゃゅょ゛。・ーアイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲンァィッュャェョ？！ＡＢ▼＆、。　■"
