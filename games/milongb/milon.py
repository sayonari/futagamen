"""ミロンの迷宮組曲（ゲームボーイ）の ROM を読む部品"""
BANK = 0x4000


def unpack(r, q):
    """絵の圧縮をほどく：はじめの1バイトが合図 e．e n v＝v を n 個，e 0＝終わり，ほかはそのまま"""
    e = r[q]; q += 1; o = bytearray()
    while True:
        c = r[q]; q += 1
        if c != e: o.append(c); continue
        k = r[q]; q += 1
        if not k: return bytes(o), q
        o += bytes([r[q]]) * k; q += 1


class Rom:
    def __init__(s, r): s.r = r
    def b(s, bank, a): return s.r[a if a < BANK else (bank - 1) * BANK + a]
    def w(s, bank, a): return s.b(bank, a) | s.b(bank, a + 1) << 8
    def room(s, k):
        """部屋 k の升目：画面（13×13）を並べた物．[幅, 高さ, [[番号]]]"""
        p = s.w(6, 0x41D5 + 2 * k); w, h = s.b(6, p), s.b(6, p + 1); g = [[0] * (13 * w) for _ in range(13 * h)]
        for i in range(w * h):
            q = s.w(6, 0x4247 + 2 * s.b(6, p + 2 + i))
            for y in range(13):
                for x in range(13): g[i // w * 13 + y][i % w * 13 + x] = s.b(6, q + y * 13 + x)
        return g
    def hidden(s, k):
        """かくれた物の升目：([お金…], はちみつ, ハチ, 音符の箱)．無い物は None"""
        g = s.room(k); w = len(g[0]); q = s.w(1, 0x4309 + 2 * k); n = s.b(1, q); L = [s.w(1, q + 1 + 2 * i) for i in range(n + 3)] if n else [0] * 3
        L = [[o % w, o // w] if o and o // w < len(g) else None for o in L]; return L[:n], L[n], L[n + 1], L[n + 2]
    def doors(s, k):
        """かくし扉：[列, 段, 0 出口（鍵がいる）／1 店]"""
        q = 0x42BC + 2 * k; q = s.b(1, q) | s.b(1, q + 1) << 8; n = s.b(1, q); g = s.room(k); out = []
        for i in range(n if k < 7 else 0):
            c = (s.b(1, q + 1 + 2 * i) | s.b(1, q + 2 + 2 * i) << 8) >> 4; out.append([c, [(y, "%02X" % r[c]) for y, r in enumerate(g) if r[c] in (0x0B, 0x0E, 0x0F, 0x1A)], i])
        return out
    def key(s, k): q = s.w(1, 0x44B2 + 2 * k); return [s.w(1, q), s.w(1, q + 2)]
    def castle(s):
        """城の外の扉：[列, 段, 0 部屋／1 番人／2 店, 番号]"""
        g = [[0] * 26 for _ in range(52)]
        for i in range(8):
            q = s.w(6, 0x42C7 + 2 * s.b(6, 0x41CD + i))
            for y in range(13):
                for x in range(13): g[i // 2 * 13 + y][i % 2 * 13 + x] = s.b(6, q + y * 13 + x)
        out = []
        for y in range(26):
            for x in range(26):
                n = g[26 + y][x]
                if 0 < n < 31 and not (y == 3 and n in (22, 23)):
                    v = s.b(1, 0x583C + n)
                    if v < 0xC0: out.append([x, y, v >> 6, v & 63])
        return out
