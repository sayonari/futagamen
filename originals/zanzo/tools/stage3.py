# -*- coding: utf-8 -*-
"""ステージ3「溶鉱都市」とボス「炉心ヘパイトス」"""
import numpy as np
from art import *
from stagelib import *
NCOLS = 300


def skyline(h, seed, n, wmin, wmax, hmin, hmax, body, lit, sky):
    img = sky.copy(); rs = np.random.RandomState(seed)
    X, Y = grid(256, h)
    for i in range(n):
        x0 = int(i * 256 / n + rs.randint(-6, 6)); bw = rs.randint(wmin, wmax); bh = rs.randint(hmin, hmax)
        for ox in (-256, 0, 256):
            m = (X >= x0 + ox) & (X < x0 + ox + bw) & (Y >= h - bh)
            shade = np.clip((X - x0 - ox) / bw, 0, 1)
            img[m] = (body * (0.7 + 0.5 * shade[..., None]))[m]
            win = m & ((X.astype(int) - x0) % 5 == 2) & ((Y.astype(int)) % 6 < 2) & (rs.rand(h, 256) < 0.55)
            img[win] = lit
            if rs.rand() < 0.5:
                ch = (X >= x0 + ox + bw // 2 - 2) & (X < x0 + ox + bw // 2 + 2) & (Y >= h - bh - 10) & (Y < h - bh)
                img[ch] = body * 0.8
    return img


def lava(phase):
    h = 24
    n = fbm(256, h, 22, 331, 3, celly=6)
    n = np.roll(n, int(phase * 6), 1)
    n2 = fbm(256, h, 9, 332, 2, celly=4); n2 = np.roll(n2, -int(phase * 4), 1)
    t = np.clip(n * 0.8 + n2 * 0.4 - 0.1 + 0.12 * np.sin(phase * 1.57), 0, 1)
    return ramp(t, [(0, C(60, 0, 0)), (0.35, C(152, 34, 32)), (0.7, C(236, 106, 90)), (1, C(255, 150, 120))])


def machinery(w, h, seed):
    """配管と鉄骨の地形．(img, mask, 高さ)"""
    rs = np.random.RandomState(seed)
    X, Y = grid(w, h)
    hf = np.zeros((h, w), dtype=np.float32); prof = np.zeros(w, dtype=np.float32)
    x = 220
    while x < w - 300:
        bw = rs.randint(24, 72); bh = rs.randint(14, 62) if rs.rand() < 0.75 else rs.randint(60, 74)
        gap = rs.randint(0, 40)
        hf = np.maximum(hf, h_box(X, Y, x, h - bh, x + bw, h + 8, 3, 5))
        if rs.rand() < 0.6:
            hf = np.maximum(hf, h_capsule(X, Y, x - 6, h - bh * 0.5, x + bw + 6, h - bh * 0.5, 3.5) * 1.5)
        prof[x:x + bw] = np.maximum(prof[x:x + bw], bh)
        x += bw + gap
    hf = np.maximum(hf, h_box(X, Y, -8, h - 10, w + 8, h + 8, 2, 4))
    prof = np.maximum(prof, 10)
    mask = hf > 0.3
    riv = ((X.astype(int) % 12 == 3) & (Y.astype(int) % 12 == 3)) & mask
    img, _ = shade3d(hf + riv * 1.5 + (fbm(w, h, 6, seed + 1, 2, tilex=False) - 0.5) * 1.2, mask,
                     [(0, C(10, 6, 6)), (0.35, C(70, 50, 44)), (0.65, C(150, 120, 100)), (0.9, C(236, 190, 150)), (1, C(255, 240, 220))], spec=0.6)
    glow = mask & (Y > h - 6)
    img[glow] = lerp(C(236, 106, 60), C(255, 220, 80), np.clip((Y - (h - 6)) / 6, 0, 1))[glow]
    return masked(img, mask), mask


def build(chr_):
    sky = vgrad(256, 56, [(0, C(20, 0, 10)), (0.6, C(92, 0, 48)), (1, C(160, 40, 30))])
    sm = fbm(256, 56, 50, 301, 3, celly=12)
    sky = over(sky, np.zeros_like(sky) + C(60, 20, 30), np.clip((sm - 0.5) * 3, 0, 1) * 0.8)
    farA = skyline(56, 302, 9, 14, 30, 10, 34, C(40, 10, 24), C(236, 140, 60), sky)
    sky2 = np.zeros((56, 256, 3), dtype=np.float32) + C(160, 40, 30)
    sky2 = vgrad(256, 56, [(0, C(160, 40, 30)), (1, C(200, 70, 30))])
    farB = skyline(56, 303, 6, 24, 46, 20, 50, C(24, 6, 12), C(255, 220, 100), sky2)
    lv = [lava(k) for k in range(4)]
    w = NCOLS * 8
    bimg, bm = machinery(w, 80, 311)
    Xb, Yb = grid(128, 96)
    hf = h_box(Xb, Yb, 34, 6, 126, 92, 6, 9)
    hf = np.maximum(hf, h_box(Xb, Yb, 60, 0, 78, 12, 3, 8)); hf = np.maximum(hf, h_box(Xb, Yb, 92, 0, 110, 12, 3, 8))
    hf = np.maximum(hf, h_torus(Xb, Yb, 42, 48, 20, 6) * 1.6)
    hf = np.maximum(hf, h_capsule(Xb, Yb, 6, 20, 40, 22, 6)); hf = np.maximum(hf, h_capsule(Xb, Yb, 6, 76, 40, 74, 6))
    riv = ((Xb.astype(int) % 10 == 2) & (Yb.astype(int) % 10 == 2) & (Xb > 66))
    mask = hf > 0.4
    img, _ = shade3d(hf + riv * 2, mask, [(0, C(16, 6, 0)), (0.35, C(100, 50, 10)), (0.65, C(200, 130, 40)), (0.9, C(255, 220, 140)), (1, C(255, 255, 255))], spec=0.7)
    d = np.sqrt((Xb - 42) ** 2 + (Yb - 48) ** 2)
    img[d < 15] = lerp(C(255, 240, 120), C(160, 20, 0), np.clip(d / 15, 0, 1))[d < 15]
    grille = mask & (Xb > 84) & (Xb < 120) & (Yb > 30) & (Yb < 70) & (Yb.astype(int) % 6 < 2)
    img[grille] = C(255, 140, 40)
    boss = masked(img, mask)
    tp, tmk = machinery(256, 16, 321); top = tp[::-1]
    bt, bmk = machinery(256, 24, 322)
    return build_stage(chr_, 3, 0x0F, [[0x06, 0x16, 0x27], [0x05, 0x15, 0x06], [0x07, 0x17, 0x37], [0x0F, 0x10, 0x30]], (0x30, 0x10, 0x00),
                       far=[(3, farA, 0.08, F_WAVE), (10, farB, 0.25, 0)], anim=(17, lv, 0.5, 0), top=None, bot=(bimg, bm), speed=0.8,
                       arena=dict(bg=0x0F, init=[[0x07, 0x17, 0x27], [0x17, 0x27, 0x37], [0x06, 0x16, 0x26], [0x0F, 0x10, 0x30]],
                                  boss=boss, top=top, bot=bt, tspd=1.5, bspd=2.5))
