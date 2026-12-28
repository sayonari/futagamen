# -*- coding: utf-8 -*-
"""題名・ゲームオーバー・エンディングの画面 (すべてページ 0)"""
import numpy as np
from art import *
from scene import Scene, opt_pals, F_ANIM, F_WAVE
import gfxlib as G


def logo(text, scale, c_top, c_bot, edge):
    m = G.text_mask(text, scale).astype(np.float32)
    h, w = m.shape
    out = np.zeros((h + 8, w + 24, 3), dtype=np.float32); mask = np.zeros((h + 8, w + 24), dtype=bool)
    for y in range(h):                                  # 斜体にずらす
        sh = int((h - y) * 0.35)
        row = m[y] > 0
        t = y / max(h - 1, 1)
        col = lerp(c_top, c_bot, np.full(w, t, dtype=np.float32))
        if (y // scale) % 2 == 1 and t > 0.45: col = col * 0.82
        seg = out[y + 2, 4 + sh:4 + sh + w]; seg[row] = col[row]
        mask[y + 2, 4 + sh:4 + sh + w] |= row
    p = np.pad(mask, 2)
    grow = np.zeros_like(mask)
    for dy in range(5):
        for dx in range(5):
            grow |= p[dy:dy + mask.shape[0], dx:dx + mask.shape[1]]
    out[grow & ~mask] = edge
    return out, grow


def title(chr_):
    W, H = 256, 240
    img = vgrad(W, H, [(0, C(0, 0, 0)), (0.5, C(0, 10, 60)), (0.8, C(48, 0, 136)), (1, C(160, 20, 100))])
    img += stars(W, H, 5, 150, [C(236, 238, 236), C(120, 124, 236), C(60, 180, 204)])
    X, Y = grid(W, H)
    # 残像の筋
    for i, (y0, c) in enumerate(((118, C(60, 180, 204)), (124, C(120, 124, 236)), (130, C(176, 98, 236)))):
        k = np.clip(1 - np.abs(Y - y0 - (X - 128) * 0.02) / 2.2, 0, 1) * np.clip((X - 10) / 200, 0, 1)
        img = over(img, np.zeros_like(img) + c, k * 0.8)
    for txt, sc, y, ct, cb in (('ZANZO', 5, 30, C(255, 255, 255), C(60, 180, 204)), ('DRIVE', 4, 78, C(255, 240, 200), C(236, 106, 100))):
        lg, m = logo(txt, sc, ct, cb, C(0, 0, 40))
        h, w = m.shape; x0 = (W - w) // 2
        sub = img[y:y + h, x0:x0 + w]; sub[m] = lg[m]
    bg = 0x0F
    pals = opt_pals([img], bg, [[0x01, 0x11, 0x21], [0x2C, 0x30, 0x21], [0x16, 0x26, 0x36], [0x0F, 0x13, 0x30]], log='title')
    sc = Scene('title', chr_, bg, pals, (0x30, 0x16, 0x06), page=0)
    sc.put(0, 0, img, dither=18)
    sc.textarea(19, 12, 8, 'EASY'); sc.textarea(21, 12, 8, 'NORMAL'); sc.textarea(23, 12, 8, 'HARD')
    sc.textarea(26, 10, 12, 'PUSH  START')
    sc.textarea(16, 6, 20, 'MIRAGE SHOOTING 2026')
    sc.save_preview()
    return sc


def over(dst, src, mask):
    m = np.clip(mask, 0, 1)[..., None]
    return dst * (1 - m) + src * m


def gameover(chr_):
    img = vgrad(256, 240, [(0, C(0, 0, 0)), (0.7, C(30, 0, 40)), (1, C(92, 0, 48))])
    img += stars(256, 240, 9, 60, [C(120, 124, 236), C(84, 84, 84)])
    lg, m = logo('GAME OVER', 3, C(255, 255, 255), C(236, 106, 100), C(40, 0, 10))
    h, w = m.shape; x0 = (256 - w) // 2
    sub = img[56:56 + h, x0:x0 + w]; sub[m] = lg[m]
    bg = 0x0F
    pals = opt_pals([img], bg, [[0x05, 0x15, 0x26], [0x16, 0x26, 0x30], [0x04, 0x14, 0x24], [0x0F, 0x15, 0x30]], log='over')
    sc = Scene('over', chr_, bg, pals, (0x30, 0x16, 0x06), page=0)
    sc.put(0, 0, img, dither=18)
    sc.textarea(16, 12, 10, 'CONTINUE'); sc.textarea(18, 12, 10, 'END')
    sc.save_preview()
    return sc


def ending(chr_):
    import stage1
    W = 256
    img = vgrad(W, 240, [(0, C(48, 50, 200)), (0.35, C(120, 124, 236)), (0.6, C(236, 174, 212)), (0.75, C(255, 220, 160)), (1, C(255, 250, 230))])
    X, Y = grid(W, 240)
    d = np.sqrt((X - 128) ** 2 + (Y - 176) ** 2)
    img = over(img, np.zeros_like(img) + C(255, 250, 220), np.clip(1.2 - d / 60, 0, 1) ** 2)
    img = over(img, np.zeros_like(img) + C(255, 255, 255), (d < 26) * 1.0)
    c, m = clouds(W, 64, 71, 7, 14, 26, 40, 10, (C(150, 130, 220), C(236, 190, 220), C(255, 255, 255)))
    img[176:240] = over(img[176:240], c, m)
    lg, mk = logo('THANK YOU', 3, C(255, 255, 255), C(255, 230, 150), C(40, 30, 120))
    h, w = mk.shape; x0 = (W - w) // 2
    sub = img[36:36 + h, x0:x0 + w]; sub[mk] = lg[mk]
    bg = 0x22
    pals = opt_pals([img], bg, [[0x32, 0x35, 0x30], [0x23, 0x33, 0x30], [0x36, 0x37, 0x30], [0x0F, 0x12, 0x30]], log='ending')
    sc = Scene('ending', chr_, bg, pals, (0x30, 0x16, 0x06), page=0)
    sc.put(0, 0, img, dither=20)
    sc.textarea(10, 5, 22, 'THE DAWN IS YOURS.')
    sc.textarea(13, 5, 22, 'ALL ZONES CLEARED')
    sc.textarea(26, 10, 12, 'PUSH  START')
    sc.save_preview()
    return sc
