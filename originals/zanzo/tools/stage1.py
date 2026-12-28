# -*- coding: utf-8 -*-
"""ステージ1「暁の雲海」とボス「天輪機ガランドウ」の原画"""
import numpy as np
from art import *
from scene import Scene, StageMap, opt_pals, F_ANIM, F_WAVE, F_BOSS, F_NEAR
import gfxlib as G

HZ = C(236, 180, 176); WH = C(236, 214, 226); CS = C(150, 150, 236); MIST = C(214, 226, 240)
NCOLS = 304


def sky():
    img = vgrad(256, 56, [(0, C(48, 50, 200)), (0.45, C(120, 124, 236)), (0.8, C(212, 178, 236)), (1, HZ)])
    X, Y = grid(256, 56)
    d = np.sqrt((X - 188) ** 2 + (Y - 27) ** 2)      # 丸い底が，下の桃色の帯（色の組が違う）にかからない高さ
    img = over(img, np.zeros_like(img) + C(188, 188, 236), np.clip(1.5 - d / 26, 0, 1) * 0.9 * (Y < 48))          # ひかりの輪
    img = over(img, np.zeros_like(img) + C(236, 238, 236), np.clip((19 - d) / 2.5, 0, 1))
    n = fbm(256, 56, 64, 11, 3, celly=6)
    img = over(img, np.zeros_like(img) + C(236, 200, 230), np.clip((n - 0.58) * 5, 0, 1) * (Y < 34) * 0.8)
    return img


def peaks():
    img = np.zeros((32, 256, 3), dtype=np.float32) + HZ
    m2, k2 = mountains(256, 32, 21, 36, 6, 30, (C(150, 110, 200), C(176, 130, 220), C(212, 160, 230)), sharp=0.9)
    img = over(img, m2, k2 * 0.9)
    m1, k1 = mountains(256, 32, 22, 24, 2, 36, (C(60, 10, 110), C(100, 50, 190), C(236, 150, 180)), sharp=1.3)
    img = over(img, m1, k1)
    Y = np.arange(32, dtype=np.float32)[:, None] * np.ones((1, 256))
    img = over(img, np.zeros_like(img) + WH, np.clip((Y - 20) / 11, 0, 1))
    return img


def far_clouds():
    img = np.zeros((32, 256, 3), dtype=np.float32) + WH
    c, m = clouds(256, 32, 31, 9, 10, 20, 20, 8, (C(130, 130, 230), C(200, 196, 240), C(255, 250, 250)))
    img = over(img, c, m)
    Y = np.arange(32, dtype=np.float32)[:, None] * np.ones((1, 256))
    return over(img, np.zeros_like(img) + CS, np.clip((Y - 25) / 6, 0, 1))


def mid_clouds(phase):
    img = np.zeros((24, 256, 3), dtype=np.float32) + CS
    c, m = clouds(256, 24, 41, 6, 14, 24, 16, 5, (C(110, 120, 230), C(190, 200, 240), C(255, 255, 255)), tex=0.2 + 0.12 * np.sin(phase))
    sh = int(round(2 * np.sin(phase)))
    c = np.roll(c, sh, 1); m = np.roll(m, sh, 1)
    img = over(img, c, m)
    Y = np.arange(24, dtype=np.float32)[:, None] * np.ones((1, 256))
    return over(img, np.zeros_like(img) + MIST, np.clip((Y - 17) / 6, 0, 1))


def island_profile(ncols, seed):
    w = ncols * 8
    p = profile(w, seed, 220, 4, tile=False)
    p2 = profile(w, seed + 3, 40, 3, tile=False)
    h = np.clip((p - 0.47) * 260, 0, 46) + (p2 - 0.5) * 14 * (p > 0.47)
    X = np.arange(w)
    spire = np.zeros(w, dtype=np.float32)
    for cx, hh, ww in ((700, 58, 26), (1180, 62, 22), (1500, 50, 30), (1900, 64, 24), (2080, 56, 20)):
        spire = np.maximum(spire, hh * np.clip(1 - np.abs(X - cx) / ww, 0, 1) ** 0.7)
    h = np.maximum(h, spire)
    h[:300] *= np.clip((X[:300] - 150) / 150, 0, 1)
    h[-320:] *= np.clip((w - 200 - X[-320:]) / 120, 0, 1)
    return np.where(h > 34, 34 + (h - 34) * 0.38, h).clip(0, 46)      # 雲の帯（上の 3 行）に岩が入ると色の組が足りず四角い縁が出るので，その下に収める


def near(ncols):
    w = ncols * 8; H = 72
    img = vgrad(w, H, [(0, MIST), (0.45, C(196, 198, 238)), (1, C(170, 170, 236))])
    hgt = island_profile(ncols, 51)
    surf = H - hgt
    r, m = rock(w, H, surf, 52, (C(44, 44, 46), C(100, 100, 102), C(178, 176, 176)), cap=(C(20, 110, 40), C(140, 220, 60)), cap_h=3)
    m = m * (hgt[None, :] > 1.5)
    img = over(img, r, m)
    Y = np.arange(H, dtype=np.float32)[:, None] * np.ones((1, w))
    n = fbm(w, H, 40, 53, 3, tilex=False, celly=10)
    img = over(img, np.zeros_like(img) + C(236, 238, 250), np.clip((Y - 52) / 16 + (n - 0.5) * 0.9, 0, 1) * 0.95)
    floor = np.full(ncols, 240, dtype=np.int32)
    hh = hgt.reshape(ncols, 8)
    top = np.sort(hh, 1)[:, 5]                     # 列内の高めの値
    floor = np.where(top > 6, 240 - 72 + (72 - top) + 2, 240).astype(np.int32)
    floor = np.minimum(floor, 222)                 # 雲の底より下には行けない
    return img, np.zeros(ncols, dtype=np.int32), floor


def boss_ring():
    """天輪機ガランドウ: 輪と中心核．128x96"""
    X, Y = grid(128, 96)
    hf = h_torus(X, Y, 66, 48, 33, 11) * 1.1
    hub = h_sphere(X, Y, 66, 48, 17) * 0.9
    for a in (0.5, 2.1, 3.65, 5.25):
        hf = np.maximum(hf, h_capsule(X, Y, 66 + 14 * np.cos(a), 48 + 14 * np.sin(a), 66 + 30 * np.cos(a), 48 + 30 * np.sin(a), 4.5))
    hf = np.maximum(hf, hub)
    plate = np.maximum(h_poly(X, Y, [(84, 2), (124, 8), (126, 22), (96, 20)], 3.5), h_poly(X, Y, [(96, 76), (126, 74), (124, 88), (84, 94)], 3.5)) * 1.6
    hf = np.maximum(hf, plate)
    hf = np.maximum(hf, h_capsule(X, Y, 8, 30, 40, 34, 4.2)); hf = np.maximum(hf, h_capsule(X, Y, 8, 66, 40, 62, 4.2))
    hf = np.maximum(hf, h_box(X, Y, 100, 38, 127, 58, 4, 6))
    mask = hf > 0.4
    groove = (np.abs(np.sqrt((X - 66) ** 2 + (Y - 48) ** 2) - 33) < 1.0) | ((np.sin(np.arctan2(Y - 48, X - 66) * 12) > 0.93) & (np.abs(np.sqrt((X - 66) ** 2 + (Y - 48) ** 2) - 33) < 9))
    hf2 = hf - groove * 2.0
    img, l = shade3d(hf2, mask, [(0, C(0, 10, 60)), (0.35, C(8, 60, 170)), (0.65, C(76, 154, 236)), (0.9, C(200, 230, 250)), (1, C(255, 255, 255))], spec=0.7)
    d = np.sqrt((X - 66) ** 2 + (Y - 48) ** 2)
    glow = (d < 10.5)
    img[glow] = lerp(C(40, 0, 10), C(160, 30, 20), np.clip(1 - d / 10.5, 0, 1))[glow]
    lamp = (((X - 112) % 8 < 4) & (np.abs(Y - 48) < 2.2) & (X > 104) & (X < 124))
    img[lamp] = C(255, 200, 60)
    out = np.zeros((96, 128, 3), dtype=np.float32)
    out[mask] = img[mask]
    return out, mask


def build(chr_, sprites_pal=None):
    far = [sky(), peaks(), far_clouds()]
    anim = [mid_clouds(i * np.pi / 2) for i in range(4)]
    nimg, ceil, floor = near(NCOLS)
    bg = 0x22
    pals = [[0x00, 0x10, 0x32], [0x12, 0x04, 0x36], [0x32, 0x00, 0x2A], [0x0F, 0x32, 0x30]]      # opt_pals の答えをもとに，岩と霧が混ざるマスの色を手で決めた
    sc = Scene('stage1', chr_, bg, pals, (0x30, 0x16, 0x06))
    sc.hud(1)
    sc.put(3, 0, far[0], ban=(0, 2)); sc.put(10, 0, far[1], ban=(0, 2)); sc.put(14, 0, far[2], ban=(0, 2))
    sc.put_anim(18, anim)
    m = StageMap(sc, None, nimg, ceil, floor)
    sc.band(3, 0.03); sc.band(10, 0.09); sc.band(14, 0.2); sc.band(18, 0.42, F_ANIM); sc.band(21, 0.75, F_NEAR)
    sc.save_preview()

    # ---- ボス戦の舞台: 成層圏
    bimg, bmask = boss_ring()
    top, tm = clouds(256, 16, 61, 7, 8, 14, 2, 4, (C(20, 20, 90), C(60, 60, 170), C(150, 150, 236)))
    top = top[::-1]; tm = tm[::-1]
    topimg = over(np.zeros((16, 256, 3), dtype=np.float32), top, tm)
    bot, bm = clouds(256, 24, 62, 6, 12, 22, 14, 5, (C(30, 30, 120), C(90, 90, 200), C(200, 200, 250)))
    botimg = over(np.zeros((24, 256, 3), dtype=np.float32), bot, bm)
    bg2 = 0x0F
    pals2 = opt_pals([bimg, bimg, topimg, botimg], bg2, [[0x01, 0x11, 0x21], [0x11, 0x21, 0x30], [0x06, 0x16, 0x27], [0x0F, 0x12, 0x30]], log='arena1')
    ar = Scene('arena1', chr_, bg2, pals2, (0x30, 0x16, 0x06), page=0)
    ar.hud(1)
    ar.put(3, 0, topimg); ar.put(27, 0, botimg); ar.put(10, 8, bimg, dither=14)
    ar.textarea(5); ar.textarea(7)
    ar.band(3, 1.5); ar.bands.append((40, 40, 0, F_BOSS)); ar.band(27, 2.5)
    ar.save_preview()
    return sc, ar, m, 0.75
