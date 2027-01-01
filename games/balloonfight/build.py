"""バルーンファイトの素材：字の字，プレイヤー・敵・火花・風船の絵（スプライトの組は，動かした時の人物の表 $0200 から）．手元の ROM の CHR から作る"""
import json, os
import numpy as np
from PIL import Image
import gamelib


def atlas(spr, path_png, path_js, width=256):
    """{名前: (h,w,4) の配列} を1枚に詰める → art.png と位置の表 art.js"""
    x = y = row = 0; pos = {}; items = sorted(spr.items(), key=lambda k: -k[1].shape[0])
    for n, q in items:
        h, w = q.shape[:2]
        if x + w > width: x, y, row = 0, y + row + 1, 0
        pos[n] = [x, y, w, h]; x += w + 1; row = max(row, h)
    s = np.zeros((y + row + 1, width, 4), np.uint8)
    for n, q in items: x, y, w, h = pos[n]; s[y:y + h, x:x + w] = q
    Image.fromarray(s).save(path_png, optimize=True)
    with open(path_js, "w") as f: f.write("window.ART=" + json.dumps(pos, separators=(",", ":")) + ";")


def rgba(q, col):
    o = np.zeros(q.shape + (4,), np.uint8)
    for v in (1, 2, 3):
        if col[v - 1]: o[q == v] = col[v - 1] + (255,)
    return o


def build(g, theme, rom):
    a = os.path.join(theme, "assets"); T = gamelib.chr_tiles(rom)
    gamelib.font_png([T[i] for i in range(0x100, 0x124)], os.path.join(a, "font.png"))
    man = lambda c, col: rgba(np.hstack([np.vstack([T[t] for t in q]) for q in c]), col)
    P1 = ((226, 60, 40), (60, 110, 240), (255, 224, 200)); W = (255, 255, 255); s = {"man": man(((0x00, 0x34, 0x35), (0x03, 0x36, 0x37)), P1), "man1": man(((0x09, 0x3A, 0x35), (0x0B, 0x3B, 0x37)), P1)}
    for n, col in (("bird", ((240, 120, 60), (60, 110, 240), (255, 170, 214))), ("birdg", ((240, 120, 60), (60, 110, 240), (130, 230, 120))), ("birdy", ((240, 120, 60), (60, 110, 240), (255, 226, 80)))): s[n] = man(((0x4E, 0x4F, 0x50), (0x51, 0x5E, 0x5D)), col)
    for i in range(4): s["sp%d" % i] = rgba(T[0x9D + i], ((255, 240, 120), (120, 220, 255), W))
    z = np.zeros((8, 4), np.uint8); s["bal"] = rgba(np.vstack([np.hstack([T[0xA8], T[0xA9]]), np.hstack([z, T[0xAA], z])]), ((240, 60, 60), (255, 180, 180), W)); s["mini"] = rgba(T[0x12A], ((240, 90, 90), (120, 160, 255), W))
    atlas(s, os.path.join(a, "art.png"), os.path.join(a, "art.js"))
