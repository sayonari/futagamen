# -*- coding: utf-8 -*-
"""原画を描くための部品 (空・雲・山・岩・立体物の陰影)．すべて numpy で手続き的に生成する"""
import numpy as np
from gfxlib import vnoise, fbm, lerp, ramp, nes, NESRGB


def C(*rgb):
    return np.array(rgb, dtype=np.float32)


def vgrad(w, h, stops):
    t = np.linspace(0, 1, h, dtype=np.float32)[:, None] * np.ones((1, w), dtype=np.float32)
    return ramp(t, stops)


def profile(w, seed, cell, octaves=4, tile=True):
    """1 次元の起伏 (0..1)"""
    return fbm(w, 1, cell, seed, octaves, tilex=tile, celly=1e9)[0]


def over(dst, src, mask):
    """mask (0..1) で src を dst に重ねる"""
    m = np.clip(mask, 0, 1)[..., None]
    return dst * (1 - m) + src * m


def bumps(w, h, seed, n, rmin, rmax, base_y, jitter, tile=True):
    """半球を並べた雲の高さ場 (0..1) と，雲の内側マスク"""
    rs = np.random.RandomState(seed)
    X = np.arange(w, dtype=np.float32)[None, :]; Y = np.arange(h, dtype=np.float32)[:, None]
    hf = np.zeros((h, w), dtype=np.float32)
    for i in range(n):
        cx = (i + rs.rand() * 0.8) * w / n; r = rmin + rs.rand() * (rmax - rmin)
        cy = base_y + (rs.rand() - 0.5) * jitter
        for ox in ((-w, 0, w) if tile else (0,)):
            d2 = ((X - cx - ox) ** 2 + ((Y - cy) * 1.25) ** 2) / (r * r)
            hf = np.maximum(hf, np.sqrt(np.clip(1 - d2, 0, 1)))
    below = (Y > base_y)
    hf = np.maximum(hf, below * 0.55)
    return hf


def light_hf(hf, light=(-0.55, -0.75), k=6.0):
    """高さ場を簡易ライティング (-1..1)"""
    gx = np.zeros_like(hf); gy = np.zeros_like(hf)
    gx[:, 1:-1] = hf[:, 2:] - hf[:, :-2]; gx[:, 0] = hf[:, 1] - hf[:, -1]; gx[:, -1] = hf[:, 0] - hf[:, -2]
    gy[1:-1] = hf[2:] - hf[:-2]
    return np.clip(-(gx * light[0] + gy * light[1]) * k, -1, 1)


def clouds(w, h, seed, n, rmin, rmax, base_y, jitter, cols, above=None, tex=0.25):
    """cols = (影, 中, 明) の 3 色．above は雲の上に見える絵 (None なら透明扱いで mask を返す)"""
    hf = bumps(w, h, seed, n, rmin, rmax, base_y, jitter)
    hf = hf + (fbm(w, h, 12, seed + 9, 3) - 0.5) * tex * (hf > 0)
    mask = (hf > 0.02).astype(np.float32)
    l = light_hf(hf, k=7.0) * 0.5 + 0.5
    Y = np.arange(h, dtype=np.float32)[:, None] / h
    l = np.clip(l * 0.75 + hf * 0.35 - np.clip((Y * h - base_y) / max(h - base_y, 1), 0, 1) * 0.35, 0, 1)
    img = ramp(l, [(0.0, cols[0]), (0.45, cols[1]), (0.85, cols[2])])
    return img, mask


def mountains(w, h, seed, cell, top, bottom, cols, haze=None, sharp=1.6):
    """稜線つきの山並み．cols = (影, 中, 明)．(img, mask)"""
    p = profile(w, seed, cell, 5)
    p = (p - p.min()) / (p.max() - p.min())
    p = p ** sharp
    ridge = bottom - p * (bottom - top)                      # y 座標
    Y = np.arange(h, dtype=np.float32)[:, None]
    mask = (Y >= ridge[None, :]).astype(np.float32)
    slope = np.roll(ridge, -2) - np.roll(ridge, 2)           # 正 = 右下がり
    depth = (Y - ridge[None, :])
    tex = fbm(w, h, 10, seed + 5, 3)
    l = np.clip(0.5 + slope[None, :] * 0.22 + (tex - 0.5) * 0.5 - depth * 0.004, 0, 1)
    img = ramp(l, [(0.0, cols[0]), (0.5, cols[1]), (1.0, cols[2])])
    if haze is not None:
        k = np.clip((Y - (h - 14)) / 14.0, 0, 1) * np.ones((1, w))
        img = over(img, np.zeros_like(img) + haze, k)
        mask = np.maximum(mask, k)
    return img, mask


def rock(w, h, surface, seed, cols, cap=None, cap_h=3, strata=0.35, from_top=False, tile=False):
    """地形．surface[x] = 地表の y (from_top なら天井の下端 y)．cols = (暗, 中, 明) の岩色，cap = (暗, 明) の表層色
    戻り値 (img, mask)"""
    Y = np.arange(h, dtype=np.float32)[:, None]
    s = surface[None, :].astype(np.float32)
    depth = (s - Y) if from_top else (Y - s)
    mask = (depth >= 0).astype(np.float32)
    tex = fbm(w, h, 14, seed, 4, tilex=tile)
    tex2 = fbm(w, h, 5, seed + 77, 2, tilex=tile)
    slope = np.roll(surface, -3) - np.roll(surface, 3)
    if from_top: slope = -slope
    band = np.sin((Y + tex * 30) * 0.55) * 0.5 + 0.5
    l = 0.52 + (tex - 0.5) * 0.9 + (tex2 - 0.5) * 0.35 + (band - 0.5) * strata + np.clip(slope[None, :], -4, 4) * 0.045
    l = l + np.clip(1 - depth / 5.0, 0, 1) * 0.28 - np.clip(depth / 60.0, 0, 1) * 0.3
    img = ramp(np.clip(l, 0, 1), [(0.0, cols[0]), (0.5, cols[1]), (1.0, cols[2])])
    if cap is not None:
        ch = cap_h + (tex2 * 3).astype(np.float32)
        k = (depth < ch) & (depth >= 0)
        capimg = ramp(np.clip(0.9 - depth / (cap_h + 2) + (tex2 - 0.5) * 0.6, 0, 1), [(0, cap[0]), (1, cap[1])])
        img[k] = capimg[k]
    return img, mask


def shade3d(hf, mask, stops, light=(-0.45, -0.6, 0.66), spec=0.5, amb=0.25, k=1.0):
    """高さ場 hf (px 単位) を立体的に陰影づけして色へ．stops は明るさ -> 色の折れ線"""
    gx = np.zeros_like(hf); gy = np.zeros_like(hf)
    gx[:, 1:-1] = (hf[:, 2:] - hf[:, :-2]) * 0.5; gy[1:-1] = (hf[2:] - hf[:-2]) * 0.5
    nx, ny, nz = -gx * k, -gy * k, np.ones_like(hf)
    n = np.sqrt(nx * nx + ny * ny + nz * nz)
    L = np.array(light, dtype=np.float32); L = L / np.linalg.norm(L)
    d = (nx * L[0] + ny * L[1] + nz * L[2]) / n
    hx, hy, hz = L[0], L[1], L[2] + 1.0
    hn = np.sqrt(hx * hx + hy * hy + hz * hz)
    s = np.clip((nx * hx + ny * hy + nz * hz) / (n * hn), 0, 1) ** 18
    l = np.clip(amb + np.clip(d, 0, 1) * (1 - amb) * 0.85 + s * spec, 0, 1)
    return ramp(l, stops), l


def grid(w, h):
    X = np.arange(w, dtype=np.float32)[None, :] + 0.5; Y = np.arange(h, dtype=np.float32)[:, None] + 0.5
    return X + 0 * Y, Y + 0 * X


def h_sphere(X, Y, cx, cy, r, squash=1.0):
    d2 = (X - cx) ** 2 + ((Y - cy) / squash) ** 2
    return np.sqrt(np.clip(r * r - d2, 0, None))


def h_torus(X, Y, cx, cy, R, r, squash=1.0):
    d = np.sqrt((X - cx) ** 2 + ((Y - cy) / squash) ** 2)
    return np.sqrt(np.clip(r * r - (d - R) ** 2, 0, None))


def h_box(X, Y, x0, y0, x1, y1, bevel=3.0, height=None):
    d = np.minimum(np.minimum(X - x0, x1 - X), np.minimum(Y - y0, y1 - Y))
    return np.clip(d, 0, bevel) * ((height or bevel) / bevel)


def h_capsule(X, Y, x0, y0, x1, y1, r):
    vx, vy = x1 - x0, y1 - y0
    t = np.clip(((X - x0) * vx + (Y - y0) * vy) / (vx * vx + vy * vy), 0, 1)
    d2 = (X - (x0 + t * vx)) ** 2 + (Y - (y0 + t * vy)) ** 2
    return np.sqrt(np.clip(r * r - d2, 0, None))


def h_cone(X, Y, cx, cy, r, height):
    d = np.sqrt((X - cx) ** 2 + (Y - cy) ** 2)
    return np.clip(1 - d / r, 0, None) * height


def h_poly(X, Y, pts, bevel=3.0):
    """凸多角形 (時計回り) の面取りつき高さ"""
    d = np.full(np.broadcast(X, Y).shape, 1e9, dtype=np.float32)
    n = len(pts)
    for i in range(n):
        x0, y0 = pts[i]; x1, y1 = pts[(i + 1) % n]
        ex, ey = x1 - x0, y1 - y0; ln = (ex * ex + ey * ey) ** 0.5
        d = np.minimum(d, ((X - x0) * -ey + (Y - y0) * ex) / ln)
    return np.clip(d, 0, bevel)


def stars(w, h, seed, n, cols):
    img = np.zeros((h, w, 3), dtype=np.float32)
    rs = np.random.RandomState(seed)
    for i in range(n):
        x, y = rs.randint(0, w), rs.randint(0, h)
        img[y, x] = cols[rs.randint(0, len(cols))]
        if rs.rand() < 0.15 and 0 < x < w - 1 and 0 < y < h - 1:
            c = img[y, x] * 0.55
            img[y, x - 1] = c; img[y, x + 1] = c; img[y - 1, x] = c; img[y + 1, x] = c
    return img
