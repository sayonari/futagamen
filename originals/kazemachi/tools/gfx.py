"""絵の土台：NES の色，4色の画布，8x8 への切り出し，図形．絵はすべてこの道具で描いた自作（GPL-3.0-or-later）．"""
import math, zlib
import numpy as np
from PIL import Image
_P = """666666 002A88 1412A7 3B00A4 5C007E 6E0040 6C0600 561D00 333500 0B4800 005200 004F08 00404D 000000 000000 000000
ADADAD 155FD9 4240FF 7527FE A01ACC B71E7B B53120 994E00 6B6D00 388700 0C9300 008F32 007C8D 000000 000000 000000
FFFEFF 64B0FF 9290FF C676FF F36AFF FE6ECC FE8170 EA9E22 BCBE00 88D800 5CE430 45E082 48CDDE 4F4F4F 000000 000000
FFFEFF C0DFFF D3D2FF E8C8FF FBC2FF FEC4EA FECCC5 F7D8A5 E4E594 CFEF96 BDF4AB B3F3CC B5EBF2 B8B8B8 000000 000000""".split()
RGB = np.array([[int(h[i:i + 2], 16) for i in (0, 2, 4)] for h in _P], np.uint8)


class Cv:
    """値 0〜3 の画布．pal は 16x16 ごとの色の組"""
    def __init__(s, w, h, fill=0):
        s.w, s.h = w, h; s.a = np.full((h, w), fill, np.uint8); s.pal = np.zeros((h // 16 + (h % 16 > 0), w // 16), np.uint8)
        s.Y, s.X = np.mgrid[0:h, 0:w]
    def rect(s, x, y, w, h, c): s.a[max(0, y):max(0, y + h), max(0, x):max(0, x + w)] = c
    def setpal(s, x, y, w, h, p): s.pal[y // 16:(y + h + 15) // 16, x // 16:(x + w + 15) // 16] = p
    def mask(s, m, c): s.a[m] = c
    def pat(s, rows, x, y, cmap, repx=None):
        """文字の絵を貼る．'.' と ' ' は透明．repx なら横に繰り返して画布の幅いっぱい"""
        rows = [r for r in rows if r != ""]
        w = len(rows[0]); xs = range(x, s.w, repx or w) if repx is not None else [x]
        for bx in xs:
            for j, r in enumerate(rows):
                for i, ch in enumerate(r):
                    if ch in cmap and 0 <= y + j < s.h: s.a[y + j, (bx + i) % s.w] = cmap[ch]
    def dist_seg(s, x0, y0, x1, y1, wrap=False):
        X = s.X
        dx, dy = x1 - x0, y1 - y0; L = dx * dx + dy * dy or 1e-9
        t = np.clip(((X - x0) * dx + (s.Y - y0) * dy) / L, 0, 1)
        return np.hypot(X - x0 - t * dx, s.Y - y0 - t * dy)
    def line(s, pts, w, c):
        for (a, b) in zip(pts, pts[1:]): s.a[s.dist_seg(a[0], a[1], b[0], b[1]) <= w / 2] = c
    def circ(s, x, y, r, c): s.a[(s.X - x) ** 2 + (s.Y - y) ** 2 <= r * r] = c
    def ell(s, x, y, rx, ry, c): s.a[((s.X - x) / rx) ** 2 + ((s.Y - y) / ry) ** 2 <= 1] = c
    def poly(s, pts, c): s.a[s.pmask(pts)] = c
    def pmask(s, pts):
        m = np.zeros((s.h, s.w), bool); n = len(pts)
        for i in range(n):
            (x0, y0), (x1, y1) = pts[i], pts[(i + 1) % n]
            if y0 == y1: continue
            cond = (y0 > s.Y + .01) != (y1 > s.Y + .01)
            m ^= cond & (s.X < (x1 - x0) * (s.Y + .01 - y0) / (y1 - y0) + x0)
        return m
    def outline(s, m, c, diag=False):
        """形 m の外側 1 画素を c で縁取る"""
        o = np.zeros_like(m); o[1:] |= m[:-1]; o[:-1] |= m[1:]; o[:, 1:] |= m[:, :-1]; o[:, :-1] |= m[:, 1:]
        s.a[o & ~m] = c
    def spiral(s, x, y, r, turns, w, c, a0=0., d=1, squash=1.):
        pts = []; n = int(turns * 20)
        for i in range(n + 1):
            t = i / n; q = a0 + d * t * turns * 2 * math.pi; rr = r * (1 - t * .93)
            pts.append((x + rr * math.cos(q), y + squash * rr * math.sin(q)))
        s.line(pts, w, c)
    def paste(s, o, x, y, trans=None):
        for j in range(o.h):
            for i in range(o.w):
                if trans is None or o.a[j, i] != trans:
                    if 0 <= y + j < s.h: s.a[y + j, (x + i) % s.w] = o.a[j, i]
    def paste_mask(s, a, m, x, y):
        h, w = a.shape; ys, xs = np.nonzero(m)
        ok = (ys + y >= 0) & (ys + y < s.h); ys, xs = ys[ok], xs[ok]
        s.a[ys + y, (xs + x) % s.w] = a[ys, xs]


def tiles_of(a):
    h, w = a.shape
    return a.reshape(h // 8, 8, w // 8, 8).swapaxes(1, 2).reshape(-1, 64)


def enc(t):
    t = t.reshape(8, 8); return np.packbits(t & 1, axis=1).tobytes() + np.packbits(t >> 1, axis=1).tobytes()


def tileset(arrs, limit, fixed=None, name="", quiet=False):
    """画布の列から共通の絵の表を作る．0〜3 番は無地．多すぎるときは一番似た絵をまとめる（失われた画素数を表示）"""
    base = [np.full(64, i, np.uint8) for i in range(4)] + list(fixed or [])
    uniq = {b.tobytes(): i for i, b in enumerate(base)}; tl = list(base); cnt = [10 ** 6] * len(base); maps = []
    for a in arrs:
        ix = []
        for t in tiles_of(a):
            k = t.tobytes()
            if k not in uniq: uniq[k] = len(tl); tl.append(t.copy()); cnt.append(0)
            cnt[uniq[k]] += 1; ix.append(uniq[k])
        maps.append(np.array(ix))
    n0 = len(tl); lost = 0
    if n0 > limit:
        T = np.stack(tl).astype(np.int8); cnt = np.array(cnt, float); alive = np.ones(n0, bool); to = np.arange(n0); keep = len(base)
        D = np.zeros((n0, n0), np.float32)
        for i in range(n0): D[i] = (T != T[i]).sum(1)
        np.fill_diagonal(D, 1e9)
        W = D * np.minimum(cnt[:, None], 1e5)      # i を j に置き換える損
        W[:keep] = 1e9
        for _ in range(n0 - limit):
            i, j = np.unravel_index(np.argmin(W), W.shape); lost += W[i, j]; to[to == i] = j; cnt[j] += cnt[i]
            alive[i] = False; W[i] = 1e9; W[:, i] = 1e9
            if j >= keep: r = D[j] * cnt[j]; r[~alive] = 1e9; r[j] = 1e9; W[j] = r
        new = np.cumsum(alive) - 1; maps = [new[to[m]] for m in maps]; tl = [t for t, k in zip(tl, alive) if k]
    if not quiet: print("  絵 %-12s %3d 種 → %3d / %d（まとめで失った画素 %d）" % (name, n0, len(tl), limit, lost))
    return tl, maps


def chrdata(tl, size): return b"".join(enc(t) for t in tl).ljust(size, b"\0")


def show(a, pal, pals):
    """画布を NES の色で RGB に．pals は 4 組×4 色"""
    p = np.repeat(np.repeat(pal, 16, 0), 16, 1)[:a.shape[0], :a.shape[1]]
    return RGB[np.array(pals)[p, a]]


def save(rgb, path, k=3):
    im = Image.fromarray(rgb); im.resize((im.width * k, im.height * k), Image.NEAREST).save(path)
