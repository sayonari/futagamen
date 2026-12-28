# -*- coding: utf-8 -*-
"""ステージ4「潮流回廊」とボス「潮母ウミツキ」"""
import numpy as np
from art import *
from stagelib import *
NCOLS = 280


def water(h, y0, seed, rays=True):
    Y = (np.arange(h, dtype=np.float32)[:, None] + y0) / 216.0 * np.ones((1, 256))
    img = ramp(Y, [(0, C(60, 180, 204)), (0.25, C(8, 76, 196)), (0.6, C(0, 30, 116)), (1, C(0, 10, 50))])
    if rays:
        X, Yp = grid(256, h)
        r = np.sin((X + (Yp + y0) * 0.6) * 2 * np.pi / 64) * 0.5 + 0.5
        r = r ** 6 * np.clip(1 - (Yp + y0) / 140.0, 0, 1)
        img = over(img, np.zeros_like(img) + C(160, 230, 250), r * 0.55)
    return img


def kelp(h, y0, seed, phase):
    img = water(h, y0, seed, rays=False)
    img *= np.linspace(1, 0.45, h, dtype=np.float32)[:, None, None] ** 0.8      # 根もとを暗くして，海藻のマスの色と地の色をそろえる
    rs = np.random.RandomState(seed)
    X, Y = grid(256, h)
    for i in range(18):
        cx = i * 256 / 18 + rs.randint(-5, 5); L = rs.randint(20, h - 4); wd = 2 + rs.rand() * 2
        sway = np.sin((h - Y) * 0.12 + phase * 1.57 + i) * (h - Y) * 0.06
        for ox in (-256, 0, 256):
            m = (np.abs(X - cx - ox - sway) < wd) & (Y > h - L)
            img[m] = lerp(C(0, 60, 40), C(40, 150, 80), np.clip((X - cx - ox - sway) / wd * 0.5 + 0.5, 0, 1))[m]
    mt, mk = mountains(256, h, seed + 5, 50, h - 26, h + 6, (C(0, 10, 40), C(0, 30, 80), C(10, 60, 120)), sharp=1.3)
    return over(img, mt, mk * 0.9)


def build(chr_):
    w = NCOLS * 8; X = np.arange(w)
    farA = water(64, 0, 401)
    farB = [kelp(64, 64, 402, k) for k in range(4)]
    env = np.clip((X - 200) / 200, 0, 1) * np.clip((w - 260 - X) / 160, 0, 1)
    p = profile(w, 411, 160, 4, tile=False); p2 = profile(w, 412, 24, 3, tile=False)
    cbot = np.clip(14 + (p - 0.35) * 90 + (p2 - 0.5) * 14, 8, 60)
    for cx, hh in ((600, 76), (980, 80), (1400, 70), (1750, 82)):                    # 遺跡の柱
        cbot = np.where(np.abs(X - cx) < 12, hh, cbot)
    cbot = cbot * (0.25 + 0.75 * env)
    q = profile(w, 413, 140, 4, tile=False)
    ctop = np.clip((q - 0.45) * 90, 0, 30) * env
    sand = (C(20, 30, 70), C(60, 90, 150), C(190, 200, 180))
    bimg, bm = strip_from(cbot, 88, 414, sand, False, cap=(C(120, 60, 100), C(236, 120, 180)), tile=False, strata=0.15)
    timg, tm = strip_from(ctop, 32, 415, (C(0, 20, 60), C(20, 70, 140), C(120, 180, 230)), True, tile=False)
    bgw = np.tile(water(88, 128, 0, rays=False)[:, :8], (1, w // 8, 1))
    bimg = np.where(bm[..., None], bimg, bgw)
    tgw = np.tile(water(32, 0, 0, rays=False)[:, :8], (1, w // 8, 1))
    timg = np.where(tm[..., None], timg, tgw)
    # ボス: クラゲの傘
    Xb, Yb = grid(128, 96)
    dome = h_sphere(Xb, Yb, 62, 50, 50, 0.85) * (Yb < 54)
    frill = np.maximum.reduce([h_sphere(Xb, Yb, 20 + i * 14, 56, 9) for i in range(7)]) * 0.9
    hf = np.maximum(dome * 0.8, frill)
    mask = hf > 1.0
    tex = fbm(128, 96, 12, 421, 3, tilex=False)
    img, l = shade3d(hf + tex * 3, mask, [(0, C(40, 0, 80)), (0.35, C(136, 20, 176)), (0.65, C(236, 88, 180)), (0.9, C(255, 200, 240)), (1, C(255, 255, 255))], spec=0.8)
    spots = mask & (np.sin(Xb * 0.5) * np.sin(Yb * 0.45 + Xb * 0.1) > 0.75) & (Yb < 44)
    img[spots] = C(160, 230, 250)
    boss = masked(img, mask)
    top = np.tile(water(16, 0, 0, rays=False)[:, :8], (1, 32, 1)); c, m = clouds(256, 16, 431, 8, 6, 12, 2, 3, (C(0, 30, 116), C(8, 76, 196), C(160, 230, 250)))
    top = over(top, c[::-1], m[::-1] * 0.9)
    bt, btm = strip_from(np.clip(10 + profile(256, 432, 50, 3) * 16, 6, 24), 24, 433, sand, False, cap=(C(120, 60, 100), C(236, 120, 180)))
    bt = np.where(btm[..., None], bt, np.tile(water(24, 190, 0, rays=False)[:, :8], (1, 32, 1)))
    return build_stage(chr_, 4, 0x01, [[0x11, 0x21, 0x2C], [0x0C, 0x1C, 0x1A], [0x02, 0x12, 0x25], [0x0F, 0x11, 0x30]], (0x30, 0x25, 0x05),
                       far=[(7, farA, 0.08, F_WAVE)], anim=(15, farB[:1] * 0 + farB, 0.25, F_WAVE) if False else (15, [f[:32] for f in farB], 0.25, F_WAVE),
                       top=(timg, tm), bot=(bimg, bm), fixed=[[0x00, 0x25, 0x10], [0x2C, 0x11, 0x21], [0x00, 0x2D, 0x0C], [0x0F, 0x1B, 0x30]], speed=0.6,
                       arena=dict(bg=0x01, init=[[0x04, 0x14, 0x25], [0x14, 0x25, 0x35], [0x11, 0x21, 0x2C], [0x0F, 0x11, 0x30]],
                                  boss=boss, top=top, bot=bt, tspd=0.8, bspd=1.4, tfl=F_WAVE))
