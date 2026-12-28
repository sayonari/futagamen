"""絵の土台．NES の色番号で自由に描き，あとで 16x16 ごとに色の組を選んで 4 色に落とす．絵はすべてこの道具と手打ちの点で描いた自作（GPL-3.0-or-later）"""
import math
import numpy as np
from PIL import Image
_P = """666666 002A88 1412A7 3B00A4 5C007E 6E0040 6C0600 561D00 333500 0B4800 005200 004F08 00404D 000000 000000 000000
ADADAD 155FD9 4240FF 7527FE A01ACC B71E7B B53120 994E00 6B6D00 388700 0C9300 008F32 007C8D 000000 000000 000000
FFFEFF 64B0FF 9290FF C676FF F36AFF FE6ECC FE8170 EA9E22 BCBE00 88D800 5CE430 45E082 48CDDE 4F4F4F 000000 000000
FFFEFF C0DFFF D3D2FF E8C8FF FBC2FF FEC4EA FECCC5 F7D8A5 E4E594 CFEF96 BDF4AB B3F3CC B5EBF2 B8B8B8 000000 000000""".split()
RGB = np.array([[int(h[i:i + 2], 16) for i in (0, 2, 4)] for h in _P], np.uint8)
K, W = 0x0F, 0x20
BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16.


def bez(p, n=14):
    """2次／3次の曲線をつないだ点の列．p=[(x,y),…]．通る点を Catmull-Rom でなめらかに"""
    q = [p[0]] + list(p) + [p[-1]]; o = []
    for i in range(1, len(q) - 2):
        a, b, c, d = q[i - 1], q[i], q[i + 1], q[i + 2]
        for k in range(n):
            t = k / n; f = lambda u: .5 * (2 * b[u] + (c[u] - a[u]) * t + (2 * a[u] - 5 * b[u] + 4 * c[u] - d[u]) * t * t + (3 * b[u] - a[u] - 3 * c[u] + d[u]) * t ** 3)
            o.append((f(0), f(1)))
    return o + [p[-1]]


class Art:
    def __init__(s, w, h, bg=K):
        s.w, s.h = w, h; s.a = np.full((h, w), bg, np.uint8); s.Y, s.X = np.mgrid[0:h, 0:w]
    # 形（真偽の表を返す）
    def R(s, x, y, w, h): return (s.X >= x) & (s.X < x + w) & (s.Y >= y) & (s.Y < y + h)
    def E(s, x, y, rx, ry=None): ry = ry or rx; return ((s.X - x) / rx) ** 2 + ((s.Y - y) / ry) ** 2 <= 1
    def P(s, pts):
        m = np.zeros((s.h, s.w), bool); n = len(pts)
        for i in range(n):
            (x0, y0), (x1, y1) = pts[i], pts[(i + 1) % n]
            if y0 == y1: continue
            m ^= ((y0 > s.Y + .01) != (y1 > s.Y + .01)) & (s.X < (x1 - x0) * (s.Y + .01 - y0) / (y1 - y0) + x0)
        return m
    def C(s, pts, n=14): return s.P(bez(list(pts) + [pts[0]], n))
    def L(s, pts, w=1.2, w2=None):
        """筆の線．w→w2 と太さが変わる"""
        m = np.zeros((s.h, s.w), bool); n = max(1, len(pts) - 1)
        for i in range(n):
            (x0, y0), (x1, y1) = pts[i], pts[i + 1]; ww = w if w2 is None else w + (w2 - w) * (i + .5) / n
            dx, dy = x1 - x0, y1 - y0; L = dx * dx + dy * dy or 1e-9; t = np.clip(((s.X - x0) * dx + (s.Y - y0) * dy) / L, 0, 1)
            m |= np.hypot(s.X - x0 - t * dx, s.Y - y0 - t * dy) <= ww / 2
        return m
    def B(s, pts, w=2, w2=None, n=8): return s.L(bez(pts, n), w, w2)
    def grow(s, m, d=1, diag=False):
        for _ in range(d):
            o = m.copy(); o[1:] |= m[:-1]; o[:-1] |= m[1:]; o[:, 1:] |= m[:, :-1]; o[:, :-1] |= m[:, 1:]
            if diag: o[1:, 1:] |= m[:-1, :-1]; o[:-1, :-1] |= m[1:, 1:]; o[1:, :-1] |= m[:-1, 1:]; o[:-1, 1:] |= m[1:, :-1]
            m = o
        return m
    # 塗り
    def f(s, m, c, o=None, d=1):
        """形を塗る．o があれば外側を d 画素で縁取る"""
        if o is not None: s.a[s.grow(m, d)] = o
        s.a[m] = c; return m
    def dith(s, m, c, lv):
        lv = lv if np.ndim(lv) else np.full((s.h, s.w), lv); s.a[m & (BAYER[s.Y % 4, s.X % 4] < lv)] = c
    def bokashi(s, m, c, y0, y1, bands=True):
        """錦絵の一文字ぼかし：y0 で濃く y1 で消える"""
        lv = np.clip((y1 - s.Y) / (y1 - y0), 0, 1); s.dith(m, c, np.round(lv * 5) / 5 if bands else lv)
    # 文様（形の中に）
    def seigaiha(s, m, c, r=8, t=(1., .55)):
        for j in range(-1, int(s.h / (r / 2)) + 3):
            for i in range(-1, s.w // (2 * r) + 2):
                cx, cy = i * 2 * r + (r if j % 2 else 0), j * r / 2; d = np.hypot(s.X - cx, s.Y - cy); below = s.E(cx - r, cy + r / 2, r) | s.E(cx + r, cy + r / 2, r) | s.E(cx, cy + r, r)
                for q in t: s.a[m & (np.abs(d - r * q + .5) < .55) & (s.Y <= cy) & ~below] = c
    def asanoha(s, m, c, u=16):
        for (a, b) in ((0, 1), (1, .5), (1, -.5)):
            v = s.X * b * 1. + s.Y * a; s.a[m & (np.mod(v, u / 2 if a else u / 2) < 1)] = c
    def ichi(s, m, c, u=4): s.a[m & (((s.X // u) + (s.Y // u)) % 2 == 0)] = c
    def uroko(s, m, c, u=8): s.a[m & (np.abs(np.mod(s.X + (s.Y // u % 2) * u / 2, u) - u / 2 + .5) * 2 < np.mod(s.Y, u) + 1)] = c
    def shima(s, m, c, u=4, t=1, vert=True): s.a[m & (np.mod(s.X if vert else s.Y, u) < t)] = c
    def dots(s, m, c, u=6, r=1.2): s.a[m & (np.hypot(np.mod(s.X + (s.Y // u % 2) * u / 2, u) - u / 2 + .5, np.mod(s.Y, u) - u / 2 + .5) < r)] = c
    def pat(s, rows, x, y, cmap, clip=None):
        for j, r in enumerate(rows):
            for i, ch in enumerate(r):
                if ch in cmap and 0 <= y + j < s.h and 0 <= x + i < s.w and (clip is None or clip[y + j, x + i]): s.a[y + j, x + i] = cmap[ch]
    def tile(s, m, rows, cmap, ox=0, oy=0):
        t = np.array([[cmap.get(c, 255) for c in r] for r in rows]); v = t[(s.Y - oy) % t.shape[0], (s.X - ox) % t.shape[1]]; k = m & (v != 255); s.a[k] = v[k]
    def save(s, p, k=3): save(RGB[s.a], p, k)


def asc(txt, m={".": 0, " ": 0, "#": 1, "r": 2, "w": 3, "1": 1, "2": 2, "3": 3}):
    r = [l for l in txt.strip("\n").split("\n")]; w = max(map(len, r)); return np.array([[m[c] for c in l.ljust(w, ".")] for l in r], np.uint8)


def quant(a, pals, name="", force=None, rev=False):
    """色番号の絵 → (0〜3 の絵, 16x16 ごとの色の組)．合わない画素の数を知らせる"""
    h, w = a.shape; out = np.zeros((h, w), np.uint8); at = np.zeros(((h + 15) // 16, w // 16), np.uint8); bad = 0; rep = []
    rgb = RGB.astype(int); D = ((rgb[:, None] - rgb[None]) ** 2 * np.array([3, 5, 2])).sum(-1)
    for y in range(0, h, 16):
        for x in range(0, w, 16):
            c = a[y:y + 16, x:x + 16]; best = None
            for p, pl in enumerate(pals):
                if force is not None and force[y // 16, x // 16] != 255 and force[y // 16, x // 16] != p: continue
                d = D[c][:, :, pl]; k = d.argmin(-1); e = d.min(-1).sum() + (3 - p if rev else p) * .01
                if best is None or e < best[0]: best = (e, k, p, (d.min(-1) > 0).sum())
            out[y:y + 16, x:x + 16] = best[1]; at[y // 16, x // 16] = best[2]; bad += best[3]
            if best[3] > 24: rep.append((x, y, int(best[3])))
    if name: print("  色 %-10s 合わない画素 %d %s" % (name, bad, rep[:10]))
    return out, at


def quantn(frames, pals, name=""):
    """コマのある絵：全部のコマをならして，いちばん合う色の組を 16x16 ごとに選ぶ"""
    h, w = frames[0].shape; rgb = RGB.astype(int); D = ((rgb[:, None] - rgb[None]) ** 2 * np.array([3, 5, 2])).sum(-1); f = np.zeros(((h + 15) // 16, w // 16), np.uint8)
    for y in range(0, h, 16):
        for x in range(0, w, 16): f[y // 16, x // 16] = np.argmin([sum(np.sqrt(D[a[y:y + 16, x:x + 16]][:, :, pl].min(-1)).sum() for a in frames) + p * .01 for p, pl in enumerate(pals)])
    return f
def tiles_of(a):
    h, w = a.shape; return a.reshape(h // 8, 8, w // 8, 8).swapaxes(1, 2).reshape(-1, 64)
def enc(t): t = t.reshape(8, 8); return np.packbits(t & 1, axis=1).tobytes() + np.packbits(t >> 1, axis=1).tobytes()


def reduce(tl, cnt, limit, keep, name=""):
    """多すぎる絵を，似た物どうしまとめる → (残す番号の表)"""
    n = len(tl); to = np.arange(n)
    if n <= limit: return to, 0
    T = np.stack(tl).astype(np.int8); cnt = np.array(cnt, float); W_ = np.zeros((n, n), np.float32)
    lut = np.array([[0, 2, 2, 2], [2, 0, 1.2, 1.6], [2, 1.2, 0, 1.2], [2, 1.6, 1.2, 0]])
    for i in range(n): W_[i] = lut[T, T[i]].sum(1)
    np.fill_diagonal(W_, 1e9); D0 = W_.copy(); W_ *= cnt[:, None]; W_[:keep] = 1e9; alive = np.ones(n, bool); lost = 0
    for _ in range(n - limit):
        i, j = np.unravel_index(np.argmin(W_), W_.shape); lost += W_[i, j]; to[to == i] = j; cnt[j] += cnt[i]; alive[i] = False; W_[i] = 1e9; W_[:, i] = 1e9
        if j >= keep: r = D0[j] * cnt[j]; r[~alive] = 1e9; r[j] = 1e9; W_[j] = r
    return to, lost


def show(q, at, pals): p = np.repeat(np.repeat(at, 16, 0), 16, 1)[:q.shape[0], :q.shape[1]]; return RGB[np.array(pals)[p, q]]
def save(rgb, path, k=3): im = Image.fromarray(rgb.astype(np.uint8)); im.resize((im.width * k, im.height * k), Image.NEAREST).save(path)
