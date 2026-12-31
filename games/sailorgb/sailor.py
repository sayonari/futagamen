"""美少女戦士セーラームーン（ゲームボーイ，CRC32 C2763E73）の ROM を読む部品：場面（16×16 マス，横 80×8 段），絵，人物・敵，セリフ"""
STN = [12, 24, 20, 18]      # 章ごとの場面の数


class Rom:
    def __init__(s, r): s.r = r
    def b(s, k, a): return s.r[a if a < 0x4000 else (k - 1) * 0x4000 + a]
    def w(s, k, a): return s.b(k, a) | s.b(k, a + 1) << 8
    def unz(s, k, p):
        """絵や並びの圧縮（0:04C0）：枚数−1，16 バイトごとの種類（2 ビットずつ），中身"""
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
    def scene(s, st, n):
        """章 st の場面 n → [絵の組, 地図, はじめの位置]"""
        p = s.w(0, s.w(0, 0x198E + 2 * st) + 2 * n); return [s.b(0, p + j) for j in range(3)]
    def tset(s, i): p = s.w(0, 0x1B08 + 2 * i); return s.unz(s.b(0, p), s.w(0, p + 1)), s.unz(s.b(0, p + 3), s.w(0, p + 4))
    def pos(s, i): p = s.w(0, 0x1DB2 + 2 * i); return s.w(0, p), s.w(0, p + 2)
    def map(s, i):
        """地図 i → (並び 640, 上の行き先, 下の行き先, 人物と敵の列)"""
        p = s.w(0, 0x1B28 + 2 * i); M = [s.b(0, p + j) for j in range(11)]; k = M[0]; w = lambda j: M[j] | M[j + 1] << 8
        return s.unz(k, w(1))[:640], [s.b(k, w(4) + j) for j in range(M[3])], [s.b(k, w(6) + j) for j in range(M[3])], [[s.b(7, w(9) + j + q) for q in range(8)] for j in range(0, M[8], 8)]
    def sprites(s, i):
        """地図 i で $8000 から使う人物の絵（変身後 f=1）"""
        v = bytearray(0x1000)
        def put(at, d): v[at - 0x8000:at - 0x8000 + len(d)] = d
        put(0x8000, s.unz(4, 0x4316 if i in FIGHT else 0x4000)); p = s.w(0, 0x1F6E + 2 * i)
        put(0x8C00, s.unz(3, 0x5D55))      # ようすの帯と，道具の絵
        for j in range(s.b(0, p)): q = p + 1 + 5 * j; put(s.w(0, q), s.unz(s.b(0, q + 2), s.w(0, q + 3)))
        return bytes(v[:0x1000])
    def talk(s, st, g):
        """話のまとまり：[[セリフの番号, 絵の番地（バンク，絵，並び），つぎの動き], …]"""
        a = s.w(1, s.w(1, 0x5897 + 2 * st) + 2 * g); o = []
        while True:
            r = [s.b(1, a + j) for j in range(9)]; a += 9; o.append([r[0], (r[1], r[2] | r[3] << 8, r[4], r[5] | r[6] << 8), r[7]])
            if not (r[7] & 127 == 1 or g == 0 and len(o) < (3 if st == 0 else 2)) or len(o) > 12: return o      # まとまり 0 の頭は，遊び方の選択（ステージ 1 だけ）と，ステージの題
    def text(s, i):
        a = s.w(1, 0x4027 + 2 * i); o = ""
        while True:
            c = s.b(1, a); a += 1
            if c == 0xF2: return o
            if c == 0xF3: o += "\f"
            elif c == 0xF4: o += "\n"
            elif c < 0xC0: o += FONT[c]
            elif c < 0xF2: o += chr(ord(FONT[s.b(1, 0x5E85 + c - 0xC0)]) + (1 if c < 0xE8 else 2))
            else: o += "\f"
FIGHT = {4, 5, 6, 15, 16, 17, 18, 19} | set(range(28, 50))
FONT = "　0123456789あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをんっゃゅょ゛゜　ーアイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲンァィッュャェョ、？！“”▼　・▶" + "□" * 80


def person(R, v, k):
    """動き k のさいしょの姿 → (左, 上, [[x, y, 絵 16 バイト, 向き]…])"""
    a = R.w(1, 0x6926 + 2 * k); p = R.w(1, a); n = R.b(1, p); o = []
    if not 0 < n < 24: return None
    s = lambda c: c - 256 if c > 127 else c
    for i in range(n): dy, dx, t = (R.b(1, p + 1 + 3 * i + j) for j in range(3)); o.append([s(dx) - 8, s(dy) - 16, t])
    x0 = min(q[0] for q in o); y0 = min(q[1] for q in o)
    return x0, y0, o
