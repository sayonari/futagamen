# -*- coding: utf-8 -*-
"""ステージ組み立ての共通部"""
import numpy as np
from art import *
from scene import Scene, StageMap, opt_pals, F_ANIM, F_WAVE, F_BOSS, F_NEAR, F_WAVE2
import gfxlib as G


def coll_from_masks(ncols, top_mask, bot_mask):
    ceil = np.zeros(ncols, dtype=np.int32); floor = np.full(ncols, 240, dtype=np.int32)
    if top_mask is not None:
        h = top_mask.shape[0]
        depth = np.where(top_mask.any(0), h - np.argmax(top_mask[::-1], 0), 0)       # 最も下の岩の行 + 1
        d = np.sort(depth.reshape(ncols, 8), 1)[:, 5]
        ceil = np.where(d > 5, 24 + d - 2, 0)
    if bot_mask is not None:
        h = bot_mask.shape[0]
        hgt = np.where(bot_mask.any(0), h - np.argmax(bot_mask, 0), 0)
        d = np.sort(hgt.reshape(ncols, 8), 1)[:, 5]
        floor = np.where(d > 5, 240 - d + 2, 240)
    return ceil, floor


def build_stage(chr_, no, bg, init, sp2, far, anim, top, bot, speed, arena, page=None, dither=22.0, fixed=None):
    """far = [(row, img, speed, flags)], anim = (row, [4 frames], speed, flags) or None,
    top/bot = (img, mask) or None．arena = dict(bg, init, boss, top, bot, tspd, bspd)"""
    name = 'stage%d' % no
    imgs = [f[1] for f in far] + ([anim[1][0]] if anim else [])
    for t in (top, bot):
        if t is not None: imgs.append(t[0][:, :1600])
    pals = fixed or opt_pals(imgs, bg, init, log=name)
    sc = Scene(name, chr_, bg, pals, sp2, page=page)
    sc.hud(no)
    bands = []
    for row, img, spd, fl in far:
        sc.put(row, 0, img, dither); bands.append((row, spd, fl))
    if anim:
        sc.put_anim(anim[0], anim[1], dither); bands.append((anim[0], anim[2], anim[3] | F_ANIM))
    ncols = (bot or top)[0].shape[1] // 8
    ceil, floor = coll_from_masks(ncols, top[1] if top else None, bot[1] if bot else None)
    m = StageMap(sc, top[0] if top else None, bot[0] if bot else None, ceil, floor, dither)
    if top: bands.append((3, speed, F_NEAR))
    if bot: bands.append((30 - bot[0].shape[0] // 8, speed, F_NEAR))
    for row, spd, fl in sorted(bands):
        sc.band(row, spd, fl)
    assert len(sc.bands) <= 8
    sc.save_preview()
    # ボスの舞台
    a = arena
    pals2 = opt_pals([a['boss'], a['boss'], a['top'], a['bot']], a['bg'], a['init'], log='arena%d' % no)
    ar = Scene('arena%d' % no, chr_, a['bg'], pals2, sp2, page=0)
    ar.hud(no)
    bgc = G.NESRGB[a['bg']]
    fill = lambda im: np.where(im.sum(-1, keepdims=True) == 0, bgc, im).astype(np.float32)
    ar.put(3, 0, fill(a['top'])); ar.put(27, 0, fill(a['bot'])); ar.put(10, 8, fill(a['boss']), dither=14)
    ar.textarea(5); ar.textarea(7)
    ar.band(3, a['tspd'], a.get('tfl', 0)); ar.bands.append((40, 40, 0, F_BOSS)); ar.band(27, a['bspd'], a.get('bfl', 0))
    ar.save_preview()
    return sc, ar, m, speed


def masked(img, mask):
    out = np.zeros_like(img); out[mask] = img[mask]
    return out


def strip_from(profile_px, h, seed, cols, from_top, cap=None, tile=True, strata=0.35):
    """profile_px[x] = 岩の厚み (px)．(img, mask)"""
    w = len(profile_px)
    surf = profile_px if from_top else h - profile_px
    img, m = rock(w, h, surf.astype(np.float32), seed, cols, cap=cap, from_top=from_top, tile=tile, strata=strata)
    m = m * (profile_px[None, :] > 1.5)
    return img, m > 0.5
