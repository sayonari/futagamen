# -*- coding: utf-8 -*-
"""ステージ2「結晶洞」とボス「晶蛇ミズチ」"""
import numpy as np
from art import *
from stagelib import *
NCOLS = 280


def crystals(img, seed, n, w, h, base_y, cols, up=True, size=(8, 22)):
    """結晶の柱を描き足す．戻り値は足した部分のマスク"""
    rs = np.random.RandomState(seed)
    X, Y = grid(w, h)
    mask = np.zeros((h, w), dtype=bool)
    for i in range(n):
        cx = rs.randint(0, w); L = rs.randint(*size); wd = L * (0.22 + rs.rand() * 0.15); ang = (rs.rand() - 0.5) * 0.9
        by = base_y[cx % len(base_y)] if hasattr(base_y, '__len__') else base_y
        dx = np.sin(ang); dy = -np.cos(ang) if up else np.cos(ang)
        u = (X - cx) * dx + (Y - by) * dy
        v = (X - cx) * dy - (Y - by) * dx
        halfw = wd * np.clip(1 - np.clip(u / L, 0, 1) ** 2.5, 0, 1)
        m = (u > -2) & (u < L) & (np.abs(v) < halfw)
        t = np.clip(v / (wd + 1e-3) * 0.5 + 0.5, 0, 1)
        c = ramp(t + (rs.rand() - 0.5) * 0.2, [(0, cols[2]), (0.45, cols[1]), (0.55, cols[0]), (1, cols[1])])
        img[m] = c[m]; mask |= m
    return mask


def cave_wall(h, seed, dark, mid, glow_cols, n_cr):
    t = fbm(256, h, 40, seed, 4, celly=14)
    t2 = fbm(256, h, 9, seed + 3, 2)
    img = ramp(np.clip(t * 0.9 + t2 * 0.25 - 0.05, 0, 1), [(0, C(0, 0, 0)), (0.35, dark * 0.5), (0.6, dark), (0.85, mid), (1, mid * 1.2)])
    crystals(img, seed + 9, n_cr, 256, h, h * 0.75, glow_cols, True, (6, 16))
    return img


def build(chr_):
    w = NCOLS * 8
    X = np.arange(w)
    p = profile(w, 201, 180, 4, tile=False); p2 = profile(w, 202, 30, 3, tile=False)
    q = profile(w, 203, 200, 4, tile=False); q2 = profile(w, 204, 26, 3, tile=False)
    ramp_in = np.clip((X - 200) / 200, 0, 1) * np.clip((w - 260 - X) / 160, 0, 1)
    ctop = np.clip(10 + (p - 0.35) * 70 + (p2 - 0.5) * 16, 6, 44) * (0.3 + 0.7 * ramp_in)
    cbot = np.clip(12 + (q - 0.35) * 80 + (q2 - 0.5) * 18, 6, 50) * (0.3 + 0.7 * ramp_in)
    rc = (C(20, 10, 50), C(70, 50, 130), C(150, 130, 220))
    timg, tm = strip_from(ctop, 48, 211, rc, True, tile=False)
    bimg, bm = strip_from(cbot, 56, 212, rc, False, tile=False)
    timg = masked(timg, tm); bimg = masked(bimg, bm)
    cy = (C(200, 255, 255), C(56, 180, 204), C(0, 80, 120)); mg = (C(255, 220, 255), C(228, 84, 236), C(100, 0, 120))
    tm |= crystals(timg, 213, 46, w, 48, ctop - 3, cy, up=False, size=(8, 20)) & (X[None, :] > 240)
    bm |= crystals(bimg, 214, 50, w, 56, 56 - cbot + 3, mg, up=True, size=(8, 24)) & (X[None, :] > 240)
    timg = masked(timg, tm); bimg = masked(bimg, bm)
    lav = (C(236, 210, 255), C(176, 98, 236), C(60, 0, 120))          # 奥の壁の結晶は壁と同じ色相にする (8x8 ごとの色割り当てが割れないように)
    farA = cave_wall(48, 221, C(48, 0, 136), C(92, 30, 228), lav, 8)
    farB = [None] * 4
    base = cave_wall(64, 222, C(48, 0, 136), C(92, 30, 228), lav, 12)
    gl = fbm(256, 64, 6, 223, 2)
    farA *= np.clip(np.arange(48, dtype=np.float32) / 26, 0, 1)[:, None, None]; base *= np.clip((63 - np.arange(64, dtype=np.float32)) / 24, 0, 1)[:, None, None]      # 奥の壁の上下を闇へ溶かす
    for k in range(4):
        f = base.copy()
        tw = (np.roll(gl, k * 3, 1) > 0.72) & (base.sum(-1) > 250)
        f[tw] = np.clip(f[tw] * 1.6 + 40, 0, 255)
        farB[k] = f
    # ボス: 結晶の大蛇の頭
    Xb, Yb = grid(128, 96)
    hf = np.maximum(h_poly(Xb, Yb, [(20, 40), (60, 8), (118, 14), (126, 50), (112, 86), (58, 90), (26, 60)], 10) * 1.3,
                    h_poly(Xb, Yb, [(60, 2), (84, 0), (100, 16), (70, 20)], 5) * 1.5)
    hf = np.maximum(hf, h_poly(Xb, Yb, [(86, 78), (118, 70), (124, 94), (96, 96)], 5) * 1.5)
    facet = fbm(128, 96, 18, 231, 2, tilex=False)
    hf2 = hf + np.floor(facet * 5) * 2.2 * (hf > 0)
    mask = hf > 0.5
    img, _ = shade3d(hf2, mask, [(0, C(20, 0, 50)), (0.3, C(100, 20, 160)), (0.6, C(228, 84, 236)), (0.85, C(255, 200, 255)), (1, C(255, 255, 255))], spec=0.9)
    jaw = (np.abs(Yb - 44 - (Xb - 20) * 0.1) < (Xb - 16) * 0.16) & (Xb < 52) & mask
    img[jaw] = C(10, 0, 20)
    teeth = jaw & ((Xb.astype(int) % 6) < 2) & (np.abs(Yb - 44) > (Xb - 16) * 0.10)
    img[teeth] = C(255, 255, 255)
    boss = masked(img, mask)
    top = masked(*strip_from(np.clip(8 + profile(256, 241, 60, 3) * 10, 4, 16), 16, 242, rc, True))
    bot = masked(*strip_from(np.clip(10 + profile(256, 243, 50, 3) * 16, 6, 24), 24, 244, rc, False))
    return build_stage(chr_, 2, 0x0F, [[0x03, 0x13, 0x23], [0x1C, 0x2C, 0x3C], [0x14, 0x24, 0x34], [0x0F, 0x12, 0x30]], (0x30, 0x2A, 0x0A),
                       far=[(9, farA, 0.15, 0)], anim=(15, farB, 0.33, 0), top=(timg, tm), bot=(bimg, bm), fixed=[[0x03, 0x00, 0x22], [0x2D, 0x00, 0x22], [0x03, 0x23, 0x34], [0x0F, 0x2C, 0x30]], speed=0.6,
                       arena=dict(bg=0x0F, init=[[0x04, 0x14, 0x24], [0x14, 0x24, 0x34], [0x03, 0x13, 0x23], [0x0F, 0x12, 0x30]],
                                  boss=boss, top=top, bot=bot, tspd=1.2, bspd=2.0))
