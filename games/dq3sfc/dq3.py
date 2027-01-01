"""ドラゴンクエストIII（SFC）の ROM の表を読む部品．どこに何があるかは NOTES.md．番地は HiROM（銀行 $C0〜$FF）"""
import numpy as np


def off(a): return a & 0x3FFFFF


def tiles(b):
    """4bpp の 8×8 → (枚数, 8, 8)"""
    a = np.frombuffer(bytes(b), np.uint8).reshape(-1, 2, 8, 2); o = np.zeros((len(a), 8, 8), np.uint8)
    for p in range(2):
        for k in range(2): o |= np.unpackbits(a[:, p, :, k, None], axis=2) << (p * 2 + k)
    return o


def rgb(b): v = np.frombuffer(bytes(b), "<u2").astype(np.int32); c = np.stack([v & 31, v >> 5 & 31, v >> 10 & 31], -1); return (c << 3 | c >> 2).astype(np.uint8)


class Rom:
    def __init__(s, rom): s.d = rom; s.sets = {}; s.meta = {}
    def b(s, a, n=1): o = off(a); return s.d[o:o + n]
    def w(s, a): o = off(a); return s.d[o] | s.d[o + 1] << 8
    def l(s, a): o = off(a); return s.d[o] | s.d[o + 1] << 8 | s.d[o + 2] << 16
    def f(s, tab, width, i, at, mask):
        """表 tab の i 番目（1 件 width バイト）の at バイト目の語から，mask の所を取り出す（ゲームの $C90572 と同じ）"""
        v = s.w(tab + width * i + at) & mask
        while mask and not mask & 1: mask >>= 1; v >>= 1
        return v
    def lz(s, a, n):
        """$C04923：1024 バイトの輪の LZSS．n 語"""
        d = s.d; p = off(a); ring = bytearray(1024); r = 0x3BE; out = bytearray(); n *= 2; fl = 0
        while len(out) < n:
            fl >>= 1
            if not fl & 0x100: fl = d[p] | 0xFF00; p += 1
            if fl & 1: v = d[p]; p += 1; ring[r] = v; r = r + 1 & 1023; out.append(v)
            else:
                q = d[p] | (d[p + 1] & 0xC0) << 2; k = (d[p + 1] & 63) + 3; p += 2
                for _ in range(k):
                    v = ring[q]; q = q + 1 & 1023; ring[r] = v; r = r + 1 & 1023; out.append(v)
                    if len(out) == n: break
        return np.frombuffer(bytes(out), "<u2").astype(int)
    # ---- 地図の絵 ----
    def tileset(s, k, tab=0xC510A6, base=0xE406CE):
        if (tab, k) not in s.sets:
            p = base + 2 * s.w(tab + 7 * k); n = s.f(tab, 7, k, 2, 0x3FF); ix = np.frombuffer(s.b(p, 2 * n), "<u2"); s.sets[tab, k] = np.stack([tiles(s.b(0xCE0080 + 32 * int(i), 32))[0] for i in ix]) if n else np.zeros((0, 8, 8), np.uint8)
        return s.sets[tab, k]
    def metas(s, k, tab=0xC51450, base=0xE543A0):
        """16×16 のマスの組 k → (タイルの組, [マス, 4] の語．左上・右上・左下・右下)"""
        if (tab, k) not in s.meta:
            p = base + 8 * ((s.l(tab + 8 * k + 1) & 0x3FFFC) >> 2); n = s.f(tab, 8, k, 3, 0x0FFC); s.meta[tab, k] = s.f(tab, 8, k, 0, 0x3FF), np.frombuffer(s.b(p, 8 * n), "<u2").reshape(n, 4)[:, [0, 1, 2, 3]].astype(int)
        return s.meta[tab, k]
    def layout(s, k, tab=0xC5187D):
        """並び k → (幅, 高さ, 横のずれ, 縦のずれ, マスの組, 語の配列)"""
        e = s.b(tab + 9 * k, 9); w, h = e[0], e[1]; return w, h, e[2], e[3], s.f(tab, 9, k, 4, 0x3FF), s.lz(e[6] | e[7] << 8 | e[8] << 16, w * h).reshape(h, w)
    def palset(s, k): return np.stack([rgb(s.b(0xF6602C + 32 * s.w(0xF5EB45 + 16 * k + 2 * i), 32)) for i in range(8)])


class Maps:
    """地図ごとの準備の手順を動かして，どの並び・色・出入り口・宝を使うかを聞き取る"""
    REG = {0xC614BB: ("w", 0), 0xC614D5: ("w", 1), 0xC614EF: ("w", 2), 0xC61509: ("w", 3), 0xC61523: ("w", 4), 0xC6153D: ("w", 5), 0xC66696: ("t", 0), 0xC666AF: ("t", 1), 0xC666C8: ("t", 2), 0xC666E1: ("t", 3), 0xC666FA: ("t", 4), 0xC62407: ("o", 0)}

    def __init__(s, R):
        from mini65816 import Cpu
        s.R = R; h = {}; s.c = Cpu(R.d, h); s.log = None
        for a, (k, t) in s.REG.items(): h[a] = lambda c, at, k=k, t=t: (s.log[k].append((t, c.x)), 0)[1]
        h[0xC758DE] = lambda c, at: 0      # 終わるのを待つだけの所
        h[0xC568C2] = lambda c, at: (s.log["b"].append(c.ram[0x99C7]), 0)[1]      # すごろくのマスを並べる所．$99C7＝盤の番号
        h[0xC75828] = lambda c, at: (s.log["n"].append(c.a), 0)[1]
        for a in (0xC691AD, 0xC69234, 0xC6928E): h[a] = lambda c, at, a=a: (s.log["r"].append((a, bytes(R.b(at, 5)))), 5)[1]
    def run(s, m, ram=(), night=False, hs=(0x987F,)):
        c = s.c; c.reset(); c.ram[:] = bytes(0x20000); c.ram[0x352C] = 0x98 if night else 0x20; s.log = {k: [] for k in "wtonrb"}
        for a, v in ram: c.ram[a] = v
        c.call(s.R.l(0xC804A3 + 3 * m)); r = c.ram; g = lambda a: r[a] | r[a + 1] << 8; o = {"pal": g(0x996F), "lay": [], "zone": g(0x98AF)}
        for cat, a, n in (("A", 0x98B3, 2), ("B", 0x98C7, 2), ("C", 0x98DB, 4), ("D", 0x9903, 6), ("E", 0x993F, 2)):
            for i in range(n):
                if g(a + 2 * i): o["lay"].append((cat, g(a + 2 * i), g(a + 2 * (n + i)), g(a + 2 * (2 * n + i)), g(a + 2 * (3 * n + i))))
        for h in hs:
            if r[h] == 0x5C:
                p = r[h + 1] | r[h + 2] << 8 | r[h + 3] << 16; c.reset()
                try: c.call(p, 60000)
                except Exception as e: o["err"] = str(e)
        o.update(s.log); return o


# ---- 名前の字 ----
HIRA = "あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん"; KATA = "アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン"
CHARS = {0x0C + i: c for i, c in enumerate(HIRA)}; CHARS.update({0x43 + i: c for i, c in enumerate(KATA)}); CHARS.update({0x3A + i: c for i, c in enumerate("ぁぃぅぇぉっゃゅょ")}); CHARS.update({0x71 + i: c for i, c in enumerate("ァィゥェォッャュョ")}); CHARS.update({0x87 + i: c for i, c in enumerate("0123456789")})
CHARS.update({0xC9 + i: c for i, c in enumerate("がぎぐげござじずぜぞだぢづでどばびぶべぼ")}); CHARS.update({0xDE + i: c for i, c in enumerate("ガギグゲゴザジズゼゾダヂヅデドバビブベボぱぴぷぺぽパピプペポ")}); CHARS.update({0x7D: "ー"})


def names(R, a=0xFECFDA, n=930):
    """$FECFDA から続けて並ぶ名前（$AC で終わる）"""
    return ["".join(CHARS.get(c, "<%02X>" % c) for c in s) for s in R.b(a, 0x3000).split(b"\xac")[:n]]


def frame(R, p):
    """OBJ の1コマ（$C47CAD と同じ読み方）→ [(横, 縦, 8×8 か 16×16 の色番号, 属性)]"""
    n0 = R.w(p); T = []; L = R.b(p + n0, 1)[0]; out = []
    for i in range(4, n0, 2): v = R.w(p + i); T += [-1] * (v & 255) if v >= 0xFF00 else [v]      # $FFnn＝nn 枚とばす
    def tile(t): return tiles(R.b(0xCE0080 + 32 * T[t], 32))[0] if t < len(T) and T[t] >= 0 else np.zeros((8, 8), np.uint8)
    for j in range(L):
        x, y, t, a = R.b(p + n0 + 1 + 4 * j, 4); x -= 256 if x > 127 else 0; y -= 256 if y > 127 else 0
        im = np.vstack([np.hstack([tile(t), tile(t + 1)]), np.hstack([tile(t + 16), tile(t + 17)])]) if a & 0x10 else tile(t)
        if a & 0x40: im = im[:, ::-1]
        if a & 0x80: im = im[::-1]
        out.append((x, y, im, a))
    return out


def join(L):
    """→ 色番号の1枚（まわりの空きは切る）"""
    if not L: return np.zeros((8, 8), np.uint8)
    x0 = min(q[0] for q in L); y0 = min(q[1] for q in L); W = max(q[0] + q[2].shape[1] for q in L) - x0; H = max(q[1] + q[2].shape[0] for q in L) - y0; o = np.zeros((H, W), np.uint8)
    for x, y, im, a in reversed(L): g = o[y - y0:y - y0 + im.shape[0], x - x0:x - x0 + im.shape[1]]; g[im > 0] = im[im > 0]
    ys, xs = np.nonzero(o)
    return o[ys.min():ys.max() + 1, xs.min():xs.max() + 1] if len(ys) else o[:8, :8]


def anim(R, k, d=0):
    """動きの組 k（$C542A6．14 バイト）の，d 番目のコマの番地"""
    return R.l(R.l(0xC542A6 + 14 * k + 3) + 4 * d)


def monpic(R, i):
    q = R.b(0xC20000 + 37 * i, 37); k = R.w(0xC54F80 + 9 * q[13]); return join(frame(R, anim(R, k))), rgb(R.b(0xF7294C + 32 * ((q[8] | q[9] << 8) >> 6), 32))


def person(R, k, fr=0):
    """歩く人の姿 k（$C893D4）の，fr 番目のコマ → (24×16 の色番号, 色)．$F5BA71 に 1 人 100 バイト（タイルの組，大きさ，8 コマ×6 タイル）"""
    g = R.f(0xC893D4, 9, k, 0, 0x1FF); pl = R.f(0xC893D4, 9, k, 1, 0xFE); q = 0xF5BA71 + 100 * g; T = R.tileset(R.w(q)); o = np.zeros((24, 16), np.uint8)
    for i in range(6):
        v = R.w(q + 4 + 12 * fr + 2 * i); t = T[v & 0x3FF]; t = t[:, ::-1] if v & 0x4000 else t; t = t[::-1] if v & 0x8000 else t; x, y = divmod(i, 3); o[y * 8:y * 8 + 8, x * 8:x * 8 + 8] = t
    return o, rgb(R.b(0xF6602C + 32 * (pl - 0x4A), 32))
