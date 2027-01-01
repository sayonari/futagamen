"""ドンキーコングの素材：3つの面の背景（PRG $C4A7 の表の先にある，画面へ書く命令の列から組み立てる），マリオ・樽・ハンマーなどの絵，字の絵．手元の ROM から作る"""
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


RGB = ["666666", "002a88", "1412a7", "3b00a4", "5c007e", "6e0040", "670600", "561d00", "333500", "0b4800", "005200", "004f08", "00404d", "000000", "000000", "000000", "adadad", "155fd9", "4240ff", "7527fe", "a01acc", "b71e7b", "b53120", "994e00", "6b6d00", "388700", "0c9300", "008f32", "007c8d", "000000", "000000", "000000", "fffeff", "64b0ff", "9290ff", "c676ff", "f36aff", "fe6ecc", "fe8170", "ea9e22", "bcbe00", "88d800", "5ce430", "45e082", "48cdde", "4f4f4f", "000000", "000000", "fffeff", "c0dfff", "d3d2ff", "e8c8ff", "fbc2ff", "fec4ea", "feccc5", "f7d8a5", "e4e594", "cfef96", "bdf4ab", "b3f3cc", "b5ebf2", "b8b8b8", "000000", "000000"]
PAL = np.array([[int(h[i:i + 2], 16) for i in (0, 2, 4)] for h in RGB], np.uint8)


def stripes(P, p):
    """画面へ書く命令の列（番地2バイト，長さ（bit7＝縦，bit6＝同じ絵のくり返し），中身）→ PPU の中身"""
    v = np.zeros(0x4000, np.uint8); v[0x2000:0x23C0] = 0x24
    while P(p):
        ad, c = P(p) << 8 | P(p + 1), P(p + 2); n = c & 63 or 64; p += 3
        for i in range(n): v[(ad + i * (32 if c & 0x80 else 1)) & 0x3FFF] = P(p if c & 0x40 else p + i)
        p += 1 if c & 0x40 else n
    return v


def build(g, theme, rom):
    a = os.path.join(theme, "assets"); T = gamelib.chr_tiles(rom); P = lambda x: rom[16 + x - 0xC000]
    gamelib.font_png([T[0x100 + i] for i in range(36)], os.path.join(a, "font.png"))
    for z, i in ((1, 0), (3, 2), (4, 3)):
        v = stripes(P, P(0xC4A7 + 2 * i) | P(0xC4A8 + 2 * i) << 8); o = np.zeros((240, 256, 4), np.uint8)
        for r in range(30):
            for c in range(32):
                t = T[256 + int(v[0x2000 + r * 32 + c])]; at = v[0x23C0 + r // 4 * 8 + c // 4] >> ((r & 2) * 2 + (c & 2)) & 3
                for k in (1, 2, 3): o[r * 8:r * 8 + 8, c * 8:c * 8 + 8][t == k] = tuple(int(x) for x in PAL[v[0x3F00 + int(at) * 4 + k] & 63]) + (255,)
        o[:40, :72] = 0; o[24:48, 112:] = 0      # 得点の枠は消す
        Image.fromarray(o).save(os.path.join(a, "st%d.png" % z), optimize=True)
    def q(n, col):
        return rgba(np.hstack([np.vstack([T[n + 2 * k], T[n + 2 * k + 1]]) for k in range(2)]), col)
    M = ((224, 40, 30), (60, 90, 240), (255, 200, 150)); B = ((236, 120, 30), (40, 70, 220), (255, 224, 90)); F = ((255, 90, 40), (255, 200, 60), (255, 240, 200))
    s = {"mario": q(0x04, M), "mario2": q(0x08, M), "marioj": q(0x28, M), "bar0": q(0x80, B), "bar1": q(0x84, B), "bar2": q(0x90, B), "fire": q(0x98, F), "spring": q(0xC0, ((255, 220, 60), (70, 140, 255), (255, 255, 255)))}
    s["hammer"] = rgba(np.vstack([T[0xF6], T[0xF7]]), ((200, 40, 40), (120, 60, 20), (255, 220, 180)))
    atlas(s, os.path.join(a, "art.png"), os.path.join(a, "art.js"))
