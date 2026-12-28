# -*- coding: utf-8 -*-
"""ステージ5「虚数宙域」とボス「虚核ゼロ」"""
import numpy as np
from art import *
from stagelib import *
NCOLS = 400


def streaks(h, seed, n, length, cols):
    img = np.zeros((h, 256, 3), dtype=np.float32); rs = np.random.RandomState(seed)
    for i in range(n):
        x, y = rs.randint(0, 256), rs.randint(0, h); L = rs.randint(length // 2, length + 1); c = cols[rs.randint(0, len(cols))]
        for k in range(L):
            img[y, (x + k) % 256] = c * (1 - k / L * 0.7)
    return img


def nebula(h, seed, phase):
    n = fbm(256, h, 60, seed, 4, celly=20)
    n2 = np.roll(fbm(256, h, 16, seed + 2, 2), int(phase * 5), 1)
    t = np.clip(n * 0.9 + n2 * 0.3 - 0.35 + 0.05 * np.sin(phase * 1.57), 0, 1)
    img = ramp(t, [(0, C(0, 0, 0)), (0.3, C(48, 0, 136)), (0.55, C(136, 20, 176)), (0.8, C(236, 88, 180)), (1, C(255, 220, 240))])
    return img + streaks(h, seed + 7, 20, 3, [C(236, 238, 236)])


def planet(h):
    img = streaks(h, 541, 30, 2, [C(236, 238, 236), C(120, 124, 236)])
    X, Y = grid(256, h)
    hf = h_sphere(X, Y, 150, h + 40, 70)
    m = hf > 0
    tex = fbm(256, h, 30, 542, 4, celly=6)
    pl, _ = shade3d(hf + tex * 6, m, [(0, C(0, 10, 30)), (0.4, C(0, 60, 100)), (0.7, C(56, 180, 204)), (1, C(200, 255, 255))], light=(-0.6, -0.6, 0.5), spec=0.2)
    img[m] = pl[m]
    return img


def lattice(w, h, prof, seed, from_top):
    """幾何学的な格子状の要塞"""
    X, Y = grid(w, h)
    depth = (prof[None, :] - Y) if from_top else (Y - (h - prof[None, :]))
    mask = depth >= 0
    cell = 16
    u = (X % cell) - cell / 2; v = (Y % cell) - cell / 2
    hf = np.minimum(np.abs(u), np.abs(v)) * 1.2 + np.clip(4 - depth, 0, 4) * -0.5 + 3
    img, _ = shade3d(hf, mask, [(0, C(10, 0, 40)), (0.4, C(60, 30, 140)), (0.7, C(120, 124, 236)), (0.92, C(200, 220, 255)), (1, C(255, 255, 255))], spec=0.8, k=1.4)
    edge = mask & (depth < 2.5)
    img[edge] = C(255, 220, 120)
    node = mask & (np.abs(u) < 2) & (np.abs(v) < 2)
    img[node] = C(236, 88, 180)
    return masked(img, mask), mask


def build(chr_):
    w = NCOLS * 8; X = np.arange(w)
    env = np.clip((X - 240) / 160, 0, 1) * np.clip((w - 280 - X) / 160, 0, 1)
    rs = np.random.RandomState(551)
    ptop = np.zeros(w, dtype=np.float32); pbot = np.zeros(w, dtype=np.float32)
    x = 0
    while x < w:
        L = rs.randint(40, 120)
        ptop[x:x + L] = rs.choice([0, 0, 10, 16, 24, 30]); pbot[x:x + L] = rs.choice([8, 16, 24, 40, 56])
        x += L
    ptop *= env; pbot = np.maximum(pbot * env, 0)
    timg, tm = lattice(w, 32, ptop, 552, True)
    bimg, bm = lattice(w, 64, pbot, 553, False)
    tm &= ptop[None, :] > 2; bm &= pbot[None, :] > 2
    timg = masked(timg, tm); bimg = masked(bimg, bm)
    sA = streaks(24, 561, 40, 10, [C(236, 238, 236), C(120, 124, 236), C(60, 180, 204)])
    neb = [nebula(32, 562, k) for k in range(4)]
    pl = planet(32)
    sD = streaks(32, 563, 60, 18, [C(236, 238, 236), C(236, 174, 236), C(60, 180, 204)])
    # ボス: 虚核
    Xb, Yb = grid(128, 96)
    hf = h_sphere(Xb, Yb, 64, 48, 30)
    for a in range(8):
        ang = a * np.pi / 4 + 0.39
        hf = np.maximum(hf, h_capsule(Xb, Yb, 64 + 26 * np.cos(ang), 48 + 26 * np.sin(ang), 64 + 46 * np.cos(ang), 48 + 44 * np.sin(ang), 4.5 - a % 2))
    hf = np.maximum(hf, h_torus(Xb, Yb, 64, 48, 40, 3.5, 0.55) * 1.4)
    mask = hf > 0.5
    tex = fbm(128, 96, 10, 571, 3, tilex=False)
    img, _ = shade3d(hf + tex * 3, mask, [(0, C(0, 0, 0)), (0.3, C(40, 20, 90)), (0.6, C(120, 60, 200)), (0.85, C(220, 180, 255)), (1, C(255, 255, 255))], spec=0.9)
    d = np.sqrt((Xb - 64) ** 2 + (Yb - 48) ** 2)
    crack = mask & (np.abs(np.sin(np.arctan2(Yb - 48, Xb - 64) * 5 + d * 0.3)) < 0.12) & (d < 28) & (d > 10)
    img[crack] = C(255, 120, 60)
    img[d < 11] = lerp(C(255, 240, 200), C(120, 0, 20), np.clip(d / 11, 0, 1))[d < 11]
    boss = masked(img, mask)
    tp, _ = lattice(256, 16, np.full(256, 12.0), 581, True)
    bt, _ = lattice(256, 24, np.full(256, 18.0), 582, False)
    return build_stage(chr_, 5, 0x0F, [[0x03, 0x13, 0x22], [0x04, 0x14, 0x25], [0x1C, 0x2C, 0x30], [0x0F, 0x27, 0x30]], (0x30, 0x28, 0x08),
                       far=[(7, sA, 2.2, 0), (14, pl, 0.12, 0), (18, sD, 3.0, 0)], anim=(10, neb, 0.3, F_WAVE2),
                       top=(timg, tm), bot=(bimg, bm), speed=1.0,
                       arena=dict(bg=0x0F, init=[[0x03, 0x13, 0x23], [0x13, 0x23, 0x30], [0x06, 0x16, 0x27], [0x0F, 0x24, 0x30]],
                                  boss=boss, top=tp, bot=bt, tspd=3.0, bspd=4.0))
