"""ドラゴンクエストI・II（SFC）の ROM の表を読む部品．どこに何があるかは NOTES.md．番地は 銀行<<16|番地（LoROM）"""
import unicodedata
import numpy as np
KATA = "アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン"; HIRA = "あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん"
CHARS = {i + 1: c for i, c in enumerate("0123456789HMPG")}; CHARS.update({0x0F + i: c for i, c in enumerate(HIRA)}); CHARS.update({0x41 + i: c for i, c in enumerate(KATA)})
CHARS.update({0: "　", 0x3D: "っ", 0x3E: "ゃ", 0x3F: "ゅ", 0x40: "ょ", 0x6F: "ッ", 0x70: "ャ", 0x71: "ュ", 0x72: "ョ", 0x73: "ァ", 0x74: "ィ", 0x75: "ェ", 0x76: "ォ", 0x77: "ー", 0x78: "？", 0x79: "！", 0x82: "゚", 0x83: "゙", 0x89: "。"})
NMAP = 189


def off(a): return (a >> 16 & 0x7F) << 15 | a & 0x7FFF


def tiles(b, bpp=4):
    a = np.frombuffer(bytes(b), np.uint8).reshape(-1, bpp // 2, 8, 2); o = np.zeros((len(a), 8, 8), np.uint8)
    for p in range(bpp // 2):
        for k in range(2): o |= np.unpackbits(a[:, p, :, k, None], axis=2) << (p * 2 + k)
    return o


def rgb(b): v = np.frombuffer(bytes(b), "<u2").astype(np.int32); c = np.stack([v & 31, v >> 5 & 31, v >> 10 & 31], -1); return (c << 3 | c >> 2).astype(np.uint8)


class Rom:
    def __init__(s, rom): s.d = bytes(rom); s.T = {}
    def b(s, a, n=1): o = off(a); return s.d[o:o + n]
    def w(s, a): o = off(a); return s.d[o] | s.d[o + 1] << 8
    def l(s, a): o = off(a); return s.d[o] | s.d[o + 1] << 8 | s.d[o + 2] << 16
    def text(s, b): return unicodedata.normalize("NFC", "".join(CHARS.get(c, "") for c in b))
    def names(s, a, n):
        o = []; p = off(a)
        for _ in range(n): q = s.d.index(b"\xff", p); o.append(s.text(s.d[p:q])); p = q + 1
        return o
    def lz(s, a):
        """先頭 2 バイト＝出来あがりの長さ（上の桁が先）．そのあと LZSS（4096 の輪，はじめの位置 $FEE，印は下のビットから，1＝そのまま）"""
        d = s.d; p = off(a); n = d[p] << 8 | d[p + 1]; p += 2; ring = bytearray(4096); r = 0xFEE; o = bytearray(); f = 0
        while len(o) < n:
            f >>= 1
            if not f & 0x100: f = d[p] | 0xFF00; p += 1
            if f & 1: c = d[p]; p += 1; o.append(c); ring[r] = c; r = r + 1 & 4095
            else:
                q = d[p] | (d[p + 1] & 0xF0) << 4; k = (d[p + 1] & 15) + 3; p += 2
                for i in range(k): c = ring[q + i & 4095]; o.append(c); ring[r] = c; r = r + 1 & 4095
        return bytes(o[:n])
    # ---- 町・洞くつの地図 ----
    def info(s, m):
        """地図 m → (幅, 高さ（16 マスの画面の数）, 絵の組 41, 絵の組 42, 重ねの組 43)"""
        z = s.b(0x05BF3B + m)[0]; return z >> 4, z & 15, s.b(0x05BB82 + m)[0], s.b(0x05BC3F + m)[0], s.b(0x05C75A + m)[0]
    def grid(s, t, m, W, H):
        b = s.lz(s.l(t + 3 * m)); b = np.frombuffer(b.ljust(256 * W * H, b"\0")[:256 * W * H], np.uint8).reshape(H, W, 16, 16); return b.transpose(0, 2, 1, 3).reshape(H * 16, W * 16)
    def map(s, m):
        """→ 1 枚目の並び，2 枚目（無ければ None），重ね（無ければ None）．どれも 1 バイト＝16×16 ドットのマスの番号"""
        W, H, a, b, c = s.info(m); return s.grid(0x05C172, m, W, H), None if b & 0x80 else s.grid(0x05C3A9, m, W, H), s.grid(0x05C8BF, c & 127, W, H) if c & 127 else None
    def pal(s, m):
        P = np.zeros((8, 16, 3), np.uint8); P[:2] = rgb(s.b(0x05D454, 64)).reshape(2, 16, 3); P[2:7] = rgb(s.b(0x050000 | s.w(0x05C5E0 + 2 * m), 160)).reshape(5, 16, 3); b = s.info(m)[3]
        if not b & 0x80: P[6:8] = rgb(s.b(0x050000 | s.w(0x05BE37 + 2 * b), 64)).reshape(2, 16, 3)
        return P
    def chr(s, m):
        """背景 1 の絵（VRAM の頭から）と背景 2 の絵"""
        _, _, a, b, _ = s.info(m)
        if a not in s.T: s.T[a] = tiles(s.lz(s.l(0x05BCFC + 3 * a)).ljust(0x8000, b"\0")[:0x8000])
        if not b & 0x80 and ("b", b) not in s.T: s.T["b", b] = tiles(s.b(s.l(0x05BE07 + 3 * b), 0x2000))
        return s.T[a], s.T.get(("b", b))
    def cells(s, T, P, t, ids):
        """マスの番号 → 16×16 の絵（色, 透けない所）"""
        o = {}
        for i in ids:
            im = np.zeros((16, 16, 3), np.uint8); mk = np.zeros((16, 16), bool)
            for k in range(4):
                v = s.w(t + 8 * int(i) + 2 * k); q = T[(v & 1023) % len(T)]
                if v & 0x4000: q = q[:, ::-1]
                if v & 0x8000: q = q[::-1]
                y, x = k >> 1, k & 1; im[y * 8:y * 8 + 8, x * 8:x * 8 + 8] = P[v >> 10 & 7][q]; mk[y * 8:y * 8 + 8, x * 8:x * 8 + 8] = q > 0
            o[int(i)] = im, mk
        return o
    # ---- 敵 ----
    def monpic(s, two, i):
        """敵 i（1 から）の絵 → 色番号の配列と 16 色．形の表 0B:C321（I）・C399（II）：幅・高さ（8 ドット），絵．絵は 16×16 のかたまりが頭から順"""
        W, H, k = s.b((0x0BC399 if two else 0x0BC321) + 3 * i - 3, 3); T = tiles(s.lz(s.l(0x0BC8CB + 3 * k)).ljust(0x4000, b"\0")); w, h = W + 1 >> 1, H + 1 >> 1; o = np.zeros((h * 16, w * 16), np.uint8)
        for n in range(w * h):
            y, x = divmod(n, w); t = (n >> 3) * 32 + (n & 7) * 2; o[y * 16:y * 16 + 16, x * 16:x * 16 + 16] = np.vstack([np.hstack([T[t], T[t + 1]]), np.hstack([T[t + 16], T[t + 17]])])
        ys, xs = np.nonzero(o); return o[ys.min():ys.max() + 1, xs.min():xs.max() + 1], rgb(s.b(0x118000 + 32 * (i - 1 + 40 * two), 32))
    # ---- 行き来・物 ----
    def entries(s):
        """移動の表（6 バイトずつ：地図，画面，横，縦，行き先の番号 2）．I＝05:A6BC，II＝05:A97B"""
        return [[s.b(a + 6 * i, 6) for i in range(n)] for a, n in ((0x05A6BC, 118), (0x05A97B, 620))]
    def place(s, m, sub, x, y):
        """画面の番号と，画面の左上の位置 → (地図，横，縦)．主人公は，左上から 8 マス右・7 マス下"""
        if m == 0x21: return m, (sub & 15) * 16 + (x >> 4) + 8 & 255, (sub >> 4) * 16 + (y >> 4) + 7 & 255
        W = 8 if m in (0x20, 0x22) else s.info(m)[0]; sub &= 127; return m, (sub % (W + 2) - 1) * 16 + (x >> 4) + 8, (sub // (W + 2) - 1) * 16 + (y >> 4) + 7
    def warps(s, two):
        L = s.entries()[two]; o = []
        for e in L:
            v = e[4] | e[5] << 8
            if v and v < len(L) and (e[0] or not two): o.append((s.place(*e[:4]), s.place(*L[v][:4])))
        return o
    def objects(s, m):
        """人と宝箱（13 バイトずつ：横・縦（半マス），手順か印 2，種類，絵 2，…，出る条件 2，…）"""
        p = s.w(0x1C86D4 + 2 * m) if m < 0x24 else s.w(0x1CAB39 + 2 * (m - 0x24)); o = []
        while p >= 0x8000 and p != 0xFFFF and s.b(0x1C0000 | p)[0] != 255 and len(o) < 90: o.append(s.b(0x1C0000 | p, 13)); p += 13
        return o
