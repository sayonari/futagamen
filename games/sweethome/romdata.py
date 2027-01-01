"""スウィートホームの ROM の中の表を読む（番地の意味は NOTES.md）．b(組, 番地, 長さ)／w(組, 番地)"""
import numpy as np

RGB = np.array([int(x, 16) for x in """666666 002A88 1412A7 3B00A4 5C007E 6E0040 6C0600 561D00 333500 0B4800 005200 004F08 00404D 000000 000000 000000
ADADAD 155FD9 4240FF 7527FE A01ACC B71E7B B53120 994E00 6B6D00 388700 0C9300 008F32 007C8D 000000 000000 000000
FFFEFF 64B0FF 9290FF C676FF F36AFF FE6ECC FE8170 EA9E22 BCBE00 88D800 5CE430 45E082 48CDDE 4F4F4F 000000 000000
FFFEFF C0DFFF D3D2FF E8C8FF FBC2FF FEC4EA FECCC5 F7D8A5 E4E594 CFEF96 BDF4AB B3F3CC B5EBF2 B8B8B8 000000 000000""".split()])
RGB = np.stack([RGB >> 16 & 255, RGB >> 8 & 255, RGB & 255], -1).astype(np.uint8)
NROOM = 0x60


def tile(b):
    a = np.frombuffer(bytes(b), np.uint8).reshape(-1, 16)
    return (np.unpackbits(a[:, :8, None], axis=2) | np.unpackbits(a[:, 8:, None], axis=2) << 1).astype(np.uint8)


class Rom:
    def __init__(s, prg):
        s.P = bytes(prg); s.cache = {}
    def b(s, k, a, n=1):
        if a >= 0xC000: k = 15
        o = k * 0x4000 + (a & 0x3FFF); return s.P[o:o + n]
    def u(s, k, a): return s.b(k, a)[0]
    def w(s, k, a): q = s.b(k, a, 2); return q[0] | q[1] << 8
    # ---- 部屋 ----
    def size(s, r): v = s.u(2, s.w(2, 0x8002) + r); return (v >> 4) + 1, (v & 15) + 1
    def screens(s, r):
        """画面（8×8 のかたまり）の並び．[高さ][幅]＝(組, 番地)"""
        W, H = s.size(r); t = s.w(2, s.w(2, 0x8000) + r * 2); o = []
        for y in range(H):
            row = []
            for x in range(W):
                i = s.u(2, 0x8010 + (W - 1) * 16 + y) + x; v = s.b(2, t + i * 2, 2); row.append((v[1] >> 6 & 1, v[0] | (v[1] & 0x3F | 0x80) << 8))
            o.append(row)
        return o
    def cells(s, r):
        """16×16 のマスの番号（0〜0xFFF）の並び [縦 16×高さ][横 16×幅]"""
        if ("c", r) in s.cache: return s.cache["c", r]
        S = s.screens(r); W, H = s.size(r); B = s.w(3, s.w(3, 0x8004) + r * 2); o = np.zeros((H * 16, W * 16), np.int32)
        for sy in range(H):
            for sx in range(W):
                k, a = S[sy][sx]; d = s.b(k, a, 64)
                for i, v in enumerate(d):
                    q = s.b(3, B + v * 6, 6); y, x = sy * 16 + i // 8 * 2, sx * 16 + i % 8 * 2
                    o[y, x] = q[0] | (q[4] >> 4) << 8; o[y + 1, x] = q[1] | (q[4] & 15) << 8; o[y, x + 1] = q[2] | (q[5] >> 4) << 8; o[y + 1, x + 1] = q[3] | (q[5] & 15) << 8
        s.cache["c", r] = o; return o
    def meta(s, n): return s.b(3, s.w(3, 0x8000) + n * 2, 2)                 # [絵の先頭, 色 2 ビット＋性質 6 ビット]
    def alt(s, n): return n + 0x1C0 if 0x440 <= n < 0x600 else n               # $62C2 の印が立ったときの番号
    def bit(s, n): return n - 0x440 if 0x440 <= n < 0x600 else -1
    def chr(s, r):
        """その部屋の背景の絵 256 枚（$1000〜$1FFF）"""
        if ("h", r) in s.cache: return s.cache["h", r]
        out = bytearray(0x1000); cl = 0 if r < 0x60 else 1 if r < 0x90 else 2; dst = [0, 0, 0x800][cl]; n = [0x28, 0x40, 0x20][cl]; base = [8, 4, 4][cl]
        p = s.w(2, s.w(2, 0x8004) + r * 2)
        for i in range(n):
            lo = s.u(2, p + i); q = s.u(2, p + n + (i >> 1)); q = q & 15 if i & 1 else q >> 4; a = lo << 6; bank = base + (q & 3); t = bytearray(s.b(bank, 0x8000 | a & 0x3FFF, 64))
            if q & 4:
                for y in range(0x20): t[y], t[y + 0x20] = int("{:08b}".format(t[y + 0x20])[::-1], 2), int("{:08b}".format(t[y])[::-1], 2)
            if q & 8:
                for e in (0, 8, 0x20, 0x28):
                    for j in range(8): t[e + j], t[e + 0x17 - j] = t[e + 0x17 - j], t[e + j]
            out[dst + i * 64:dst + i * 64 + 64] = t
        s.cache["h", r] = bytes(out); return s.cache["h", r]
    def pal(s, r):
        """背景の色 16"""
        o = []; t = s.w(2, 0x8006); a = t + 0; i = s.u(2, t + r)
        return s._pal(r, 0x8006, 0x800A, 4)
    def _pal(s, r, tab, dat, n):
        i = s.u(2, s.w(2, tab) + r); p = s.w(2, dat) + i * 12; o = []
        for k in range(n): o += [0x0F] + [v & 63 for v in s.b(2, p + k * 3, 3)]
        return o
    def objpal(s, r): return s._pal(r, 0x800C, 0x800E, 4)
    def picture(s, r, flags=None):
        """部屋の全体図．flags＝$62C2 の印（ビット番号の集合）"""
        C = s.cells(r); T = tile(s.chr(r)); p = RGB[np.array(s.pal(r))]; h, w = C.shape; o = np.zeros((h * 16, w * 16, 3), np.uint8); memo = {}
        for n in np.unique(C):
            m = n + 0x1C0 if flags and s.bit(n) in flags else n; t, at = s.meta(m); c = p[(at >> 6) * 4:(at >> 6) * 4 + 4]; q = np.vstack([np.hstack([T[t], T[(t + 2) & 255]]), np.hstack([T[(t + 1) & 255], T[(t + 3) & 255]])]); memo[n] = c[q]
        for y in range(h):
            for x in range(w): o[y * 16:y * 16 + 16, x * 16:x * 16 + 16] = memo[C[y, x]]
        return o
    def kind(s, r, flags=None):
        """マスの性質（下 6 ビット）"""
        C = s.cells(r); f = np.vectorize(lambda n: s.meta(n + 0x1C0 if flags and s.bit(n) in flags else n)[1] & 63); return f(C)


# ---- 文 ----
KANA = {}
for base, t in ((0xA0, "あいうえおかきくけこさしすせそたちつてとなにぬねの"), (0xB9, "まみむめもやゆよらりるれろわをんっゃょ"), (0xF0, "はひふへほ"), (0xE4, "0123456789")):
    for i, c in enumerate(t): KANA[base + i] = c
KANA.update({0xD1: "ゅ", 0xCC: "。", 0xCD: "゛", 0xCE: "？", 0xCF: "！", 0xFF: "　", 0xFA: "゛", 0xF9: "゜", 0xD0: "イ", 0xEE: "ー", 0xEF: "‥", 0xF5: "ハ", 0xF6: "ヒ", 0xF7: "フ", 0xF8: "ホ"})
for i, c in enumerate("カキクケコスソタットナマメラルレロン"): KANA[0xD2 + i] = c
DAKU = {}
import unicodedata
NAMES = ["かずお", "あきこ", "たぐち", "あすか", "えみ"]


def deco(c, m): return unicodedata.normalize("NFC", c + m)


def _ch(c):
    """文の中の1バイト → 字"""
    if c == 0x5F: return "　"
    if c < 0x80: return KANA.get(c + 0xA0, "{%02X}" % (c + 0xA0))
    if c < 0xE0: return deco(KANA.get(c - 0x80 + 0xA0, "?"), "\u3099")
    return deco(KANA.get(c - 0x90 + 0xA0, "?"), "\u309A")


def _string(s, a, k=12):
    o = ""
    while s.u(k, a) != 0xFF:
        if s.u(k, a) == 0xF4: o += NAMES[s.u(k, a + 1)]; a += 2; continue
        o += _ch(s.u(k, a)); a += 1
    return _kata(o)


def _item(s, i): return s.string(s.w(12, 0x8380 + i * 2))


def _text(s, n, pick=0, limit=400, raw=False):
    """文 n を読む．人や道具で変わる所は {…}．飛び先の分かれる所は pick 番めを読む"""
    base = s.w(12, 0x8000 + n * 2); return _kata(s.textat(base, pick, limit))


def _textat(s, base, pick=0, limit=400):
    cb = 0; o = ""; seen = 0
    while seen < limit:
        c = s.u(12, base + cb); cb += 1; seen += 1
        if c < 0xEB: o += _ch(c); continue
        if c == 0xEB: o += ""; continue
        if c in (0xEC, 0xF1, 0xF9, 0xFA): cb = s.u(12, base + ((cb + pick) & 255)); continue
        if c == 0xED: cb += 1; continue
        if c == 0xEE: base = s.w(12, base + cb); cb = 0; continue
        if c == 0xEF: o += "{呼ぶ}"; continue
        if c == 0xF0: o += "{数}"; continue
        if c == 0xF2: o += "{持ち物}"; continue
        if c == 0xF3: o += "{品}"; continue
        if c == 0xF4: o += NAMES[s.u(12, base + cb) % 5]; cb += 1; continue
        if c == 0xF5: base = s.w(12, base + cb + 1 + pick * 2); cb = 0; continue       # $614A＋次の1バイト の値で，続きの番地を選ぶ
        if c == 0xF6: o += "{道具%02X}" % s.u(12, base + cb); cb += 1; continue
        if c == 0xF7: o += "{人}"; continue
        if c == 0xF8: o += "{相手}"; continue
        if c == 0xFB: i = s.u(12, base + cb); cb += 1; o += s.string(s.w(12, s.w(12, 0x837C) + i)); continue
        if c == 0xFC: o += "\n"; continue
        if c == 0xFD: o += "\n▽\n"; continue
        if c == 0xFE: o += "\n"; continue
        return o
    return o + "…"


def _kata(t):
    """カタカナの語の中の「り」「へ」を直す（ゲームの字の形は同じ）"""
    import re
    K = "ァ-ヶー"; t = re.sub("(?<=[%s])り|り(?=[%s])" % (K, K), "リ", t); return re.sub("(?<=[%s])([へべぺ])|([へべぺ])(?=[%s])" % (K, K), lambda m: chr(ord(m[0]) + 0x60), t)


Rom.string = _string; Rom.item = _item; Rom.text = _text; Rom.textat = _textat


# ---- 出入り口・床の道具・置いてある物・敵 ----
def _xy(a, b): return (a >> 4) + (a & 15) * 16, (b >> 4) + (b & 15) * 16      # 詰めた座標（上 4 ビット＝マス，下 4 ビット＝画面）


def _exits(s, r):
    """[マス x, y, 行き先の部屋, 行き先のマス x, y]．行き先の部屋の表の長さは，次の表の先頭までで決める"""
    A = [s.w(13, 0xACDD + i * 2) for i in range(0x56)]; a = A[r]; nx = [v for v in A if v > a]; end = min(nx) if nx else a + 4; o = []
    for p in range(a, end, 4):
        x, y = _xy(*s.b(13, p, 2)); k, d = s.b(13, p + 2, 2)
        if d >= 0x56: continue
        q = A[d] + k * 4; dx, dy = _xy(*s.b(13, q, 2)); o.append([x, y, d, dx, dy])
    return o


def _floor(s):
    """床の道具 157 個：[部屋, x, y, 道具, 隠れているか, 組の情報]（番号は $634A の並びと同じ）"""
    o = []
    for r in range(0x60):
        f, n = s.u(13, 0xB563 + r), s.u(13, 0xB5C3 + r)
        for i in range(f, f + n): q = s.b(13, 0xB2EF + i * 4, 4); o.append([r, *_xy(q[2], q[3]), q[0] & 127, q[0] >> 7, q[1]])
    return o


ONE = (0x1A, 0x38, 0x3F, 0x63, 0x61, 0x62, 0x00, 0x15, 0x1C, 0x0A, 0x17, 0x24, 0x39, 0x3A, 0x2B, 0x60)


def _objects(s, r):
    """置いてある物・人：[種類, x, y, 値, (範囲の幅, 高さ)]．並びは $6C−床の道具の数 と同じ"""
    a = s.w(11, 0xB06A + r * 2); o = []
    while s.u(11, a) != 0xFF:
        x, y = _xy(*s.b(11, a, 2)); t = s.u(11, a + 2); a += 3; v = None; w = None
        if t in (0x11, 0x14, 0x67):
            q = s.b(11, a, 2); w = (q[0] & 0xF0, (q[0] & 15) << 4); v = q[1]; a += 2
            if t == 0x11: v = (v, s.u(11, a)); a += 1
        elif t in ONE: v = s.u(11, a); a += 1
        o.append([t, x, y, v, w])
    return o


def _look(s, r, k):
    """部屋 r の k 番めの物を「しらべる・はなす」と出る文の番号"""
    i = k + s.u(13, 0xB622 + r); return s.w(13, 0xB6AA + 5 + i * 2), i


Rom.exits = _exits; Rom.floor = _floor; Rom.objects = _objects; Rom.look = _look


def _ename(s, e): b = s.w(12, 0x837E); return _string(s, b + s.u(12, b + e))


def _enemy(s, e):
    """敵 e：体力・守り・けいけんち・攻め（元＋くじの幅）・霊か・行動 [種類, 文, 外れるくじ]"""
    L = s.u(14, 0xBE0F + e * 2) | s.u(14, 0xBE10 + e * 2) << 8; n = s.u(14, L); act = []
    for i in range(n):
        v = s.u(14, L + 1 + i); act.append([v & 15, v >> 4, s.u(14, L + 1 + n + i)])
    return dict(name=s.ename(e), hp=(s.u(14, 0xBD65 + e) | s.u(14, 0xBD84 + e) << 8) + 1, df=s.u(14, 0xBD08 + e) | s.u(14, 0xBD27 + e) << 8, exp=s.u(14, 0xBD46 + e) + 1, at=s.u(14, 0xBCAB + e) | s.u(14, 0xBCCA + e) << 8, rnd=s.u(14, 0xBCE9 + e), ghost=s.u(14, 0xBDA3 + (e >> 3)) >> (e & 7) & 1, act=act)


def _zone(s, r):
    """敵の出る区域：(軸 1＝横 2＝縦, [画面ごとの並びの番号…])"""
    a = s.w(13, 0xBB64 + r * 2); k = s.u(13, a)
    if not k: return None
    n = s.size(r)[0 if k == 1 else 1]; return k, [s.u(13, a + 1 + i) for i in range(n)]


def _zlist(s, z): a = s.w(13, 0xBCD9 + z); n = s.u(13, a); return [s.u(13, a + 1 + i) for i in range(n)]


def _tool(s, i):
    """戦いで使う道具・武器の効き目：(強さ, [効く敵…（負なら全部）])"""
    a = s.w(13, 0xBEF9 + i * 2); n = s.u(13, a)
    if not n: return None
    L = [s.u(13, a + 1 + k) for k in range(n)]; return L, list(s.b(13, a + 1 + n, 2))


Rom.ename = _ename; Rom.enemy = _enemy; Rom.zone = _zone; Rom.zlist = _zlist; Rom.tool = _tool


# ---- 人と物の絵（8×8 の組み合わせ） ----
def _schr(s, r):
    """その部屋の人物の絵 256 枚（$0000〜$0FFF）"""
    if ("s", r) in s.cache: return s.cache["s", r]
    pg = lambda v: s.b(s.u(15, 0xE7F1 + (v >> 6 & 1)), ((v & 0x3F) + s.u(15, 0xE7F3 + (v >> 6 & 1))) << 8, 256)
    L = list(range(11)) if r < 0x60 else []; p = s.w(2, s.w(2, 0x8008) + r * 2)
    while s.u(2, p) != 0xFF: L.append(s.u(2, p)); p += 1
    o = b"".join(pg(v) for v in L); s.cache["s", r] = (o + bytes(0x1000))[:0x1000]; return s.cache["s", r]


def _frames(s, an, t=0):
    """動き an（t≧0x55 は大きい番号の組）のコマ：[[(絵, 色と向き, x, y)…]…]"""
    hi = t >= 0x55; a = s.u(10, (0x80FF if hi else 0x8000) + an) | s.u(10, (0x8227 if hi else 0x8128) + an) << 8; k = s.u(10, (0x834F if hi else 0x8250) + an) & 127; off = s.u(10, 0x8378 + k) | s.u(10, 0x83A3 + k) << 8; return a, off, s.u(10, (0x834F if hi else 0x8250) + an)


def _sprite(s, r, an, fr=0, t=0, size=48, pal=None):
    """絵を (size×size の RGBA, 中心 size/2) に描く"""
    a, off, fl = s.frames(an, t); T = tile(s.schr(r)); P = RGB[np.array(pal or s.objpal(r))]; o = np.zeros((size, size, 4), np.uint8); y = fr; n = s.u(10, a + y); y += 1; c = size // 2
    for i in range(n):
        if fl & 0x80: dx, dy = [(v - 256 if v > 127 else v) for v in s.b(10, off + i * 2, 2)]
        else:
            q = s.b(10, off + i * 4, 4); dx, dy = [(v - 65536 if v > 32767 else v) for v in (q[0] | q[1] << 8, q[2] | q[3] << 8)]
        g, at = s.b(10, a + y, 2); y += 2
        if g == 0xFF: continue
        b = T[g]; b = b[:, ::-1] if at & 0x40 else b; b = b[::-1] if at & 0x80 else b; X, Y = c + dx, c + dy
        for j in range(8):
            for k in range(8):
                if b[j, k] and 0 <= Y + j < size and 0 <= X + k < size and not o[Y + j, X + k, 3]: o[Y + j, X + k] = [*P[(at & 3) * 4 + b[j, k]], 255]
    return o


def _icon(s, i):
    """道具の絵 16×16（絵の番号, 色の組 の並び）"""
    k = s.u(10, 0xB992 + i) if i >= 0x34 else i; T = tile(s.b(9, 0xA7C0 + k * 64, 64)); y = s.u(10, 0xB962 + k); return T, y, s.b(10, 0xB99A, 0x40), s.b(10, 0xB9BD, 8)


Rom.schr = _schr; Rom.frames = _frames; Rom.sprite = _sprite; Rom.icon = _icon


def _person(s, an, fr=0, r=0):
    """仲間の絵（an＝人×4＋向き．0 右 1 左 2 下 3 上）．16×16 に収まる"""
    a = s.u(10, 0x8000 + an) | s.u(10, 0x8128 + an) << 8
    for _ in range(fr): a += 2 + s.u(10, a) * 4
    T = tile(s.schr(r)); P = RGB[np.array(s.objpal(r))]; o = np.zeros((32, 32, 4), np.uint8); n = s.u(10, a)
    for i in range(n):
        g, dx, dy, at = s.b(10, a + 1 + i * 4, 4); dx, dy = [(v - 256 if v > 127 else v) for v in (dx, dy)]; b = T[g]; b = b[:, ::-1] if at & 0x40 else b; b = b[::-1] if at & 0x80 else b
        for j in range(8):
            for k in range(8):
                if b[j, k] and not o[16 + dy + j, 16 + dx + k, 3]: o[16 + dy + j, 16 + dx + k] = [*P[(at & 3) * 4 + b[j, k]], 255]
    return o


Rom.person = _person


def _bgpic(s, r, a, W, H, tx, ty, at0, an, atw):
    """戦い・大写しの絵：2×2 の絵の先頭の番号 W×H と，色の並び"""
    T = tile(s.chr(r)); P = RGB[np.array(s.pal(r))]; D = s.b(1, a, W * H + an); A = np.zeros((8, 8), np.uint8); p = at0
    for i in range(an):
        if atw: A[(at0 >> 3) + i // atw, (at0 & 7) + i % atw] = D[W * H + i]
        else: A[p >> 3, p & 7] = D[W * H + i]; p += 1
    o = np.zeros((H * 16, W * 16, 3), np.uint8); idx = np.zeros((H * 16, W * 16), np.uint8)
    for y in range(H):
        for x in range(W):
            t = D[y * W + x]
            for j, k, g in ((0, 0, t), (0, 1, t | 2), (1, 0, t + 1), (1, 1, t + 1 | 2)):
                Y, X = ty + y * 2 + j, tx + x * 2 + k; c = A[Y >> 2, X >> 2] >> ((Y & 2) * 2 + (X & 2)) & 3
                o[(y * 2 + j) * 8:(y * 2 + j) * 8 + 8, (x * 2 + k) * 8:(x * 2 + k) * 8 + 8] = P[c * 4 + T[g & 255]]; idx[(y * 2 + j) * 8:(y * 2 + j) * 8 + 8, (x * 2 + k) * 8:(x * 2 + k) * 8 + 8] = T[g & 255]
    return o, idx


def _foe(s, e): return s.bgpic(0x90 + e, s.w(1, s.w(1, 0x8004) + e * 2), 6, 6, 10, 6, 0x0A, 16, 4)
def _closeup(s, n): return s.bgpic(s.u(1, s.w(1, 0x8000) + n), s.w(1, s.w(1, 0x8002) + n * 2), 12, 7, 4, 4, 0x09, 30, 0)


Rom.bgpic = _bgpic; Rom.foe = _foe; Rom.closeup = _closeup


def _xchr(s, n):
    """大写し・戦いの絵の番号 n で，あとから読む絵（人物の側）"""
    V = bytearray(0x2000); a = s.w(13, s.w(13, 0xA509) + n * 2)
    while s.u(13, a) != 0xFF:
        t = s.u(13, a) | s.u(13, a + 1) << 8; d = s.u(13, a + 2) << 8 | s.u(13, a + 3); c = s.u(13, a + 4); a += 5
        for i in range(c): V[d + i * 16:d + i * 16 + 16] = s.b((t + i) >> 10, 0x8000 | ((t + i) << 4 & 0x3FFF), 16)
    return bytes(V)


def _overlay(s, im, ox, oy, chrs, pal, L):
    """絵 im（左上が画面の ox, oy）に，人物の側の絵 [(動き, 大きい番号か, x, y)…] を重ねる"""
    T = tile(chrs[:0x1000]); P = RGB[np.array(pal)]; done = np.zeros(im.shape[:2], bool)
    for an, hi, x, y in L:
        a, off, fl = s.frames(an, 0x55 if hi else 0); n = s.u(10, a)
        for i in range(n):
            if fl & 0x80: dx, dy = [(v - 256 if v > 127 else v) for v in s.b(10, off + i * 2, 2)]
            else: q = s.b(10, off + i * 4, 4); dx, dy = [(v - 65536 if v > 32767 else v) for v in (q[0] | q[1] << 8, q[2] | q[3] << 8)]
            g, at = s.b(10, a + 1 + i * 2, 2)
            if g == 0xFF: continue
            b = T[g]; b = b[:, ::-1] if at & 0x40 else b; b = b[::-1] if at & 0x80 else b
            for j in range(8):
                for k in range(8):
                    Y, X = y + dy + j - oy + 1, x + dx + k - ox
                    if b[j, k] and 0 <= Y < im.shape[0] and 0 <= X < im.shape[1] and not done[Y, X]: im[Y, X] = P[(at & 3) * 4 + b[j, k]]; done[Y, X] = True
    return im


def _closespr(s, n):
    a = s.w(13, 0xA06D + n * 2); o = []
    while s.u(13, a) != 0xFF: o.append(tuple(s.b(13, a, 3))); a += 3
    return o


Rom.xchr = _xchr; Rom.overlay = _overlay; Rom.closespr = _closespr
