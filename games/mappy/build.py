"""マッピーの素材：マッピー・ニャームコ・ミューキーズ・ご先祖さま・盗品の絵（2×2 枚の組み．番号は $C480 と $E7B9 の表）と，屋敷の図を描くための背景の絵．手元の ROM の CHR から作る"""
import base64, json, os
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


SPR = {"map0": (0x100, 0), "map1": (0x104, 0), "mapj": (0x108, 0), "maps": (0x180, 0), "mapd": (0x190, 0), "nya0": (0x130, 1), "nya1": (0x134, 1), "nyaj": (0x140, 1), "nyah": (0x14C, 1), "mew0": (0x118, 2), "mew1": (0x11C, 2), "mewj": (0x120, 2), "mews": (0x12C, 2),
       "goro0": (0x174, 3), "goro1": (0x178, 3), "bell": (0x13C, 4), "it0": (0x8C, 5), "it1": (0x90, 6), "it2": (0x94, 5), "it3": (0x98, 7), "it4": (0x9C, 6)}
W = (255, 255, 255); COL = [((255, 120, 90), (50, 110, 240), W), ((224, 74, 30), (40, 110, 230), (255, 232, 206)), ((255, 90, 170), (250, 170, 40), (255, 236, 220)), ((230, 90, 40), (255, 200, 40), W), ((255, 200, 40), (255, 160, 20), (255, 224, 90)),
       ((222, 60, 40), (70, 140, 255), W), ((60, 90, 190), (40, 130, 240), (225, 238, 255)), ((40, 170, 80), (60, 130, 240), W)]


def build(g, theme, rom):
    a = os.path.join(theme, "assets"); T = gamelib.chr_tiles(rom); s = {}
    for n, (t, c) in SPR.items(): s[n] = rgba(np.vstack([np.hstack([T[t], T[t + 1]]), np.hstack([T[t + 2], T[t + 3]])]), COL[c])
    atlas(s, os.path.join(a, "art.png"), os.path.join(a, "art.js"))
    with open(os.path.join(a, "data.js"), "w") as f: f.write("window.MAPBG=%s;" % json.dumps(base64.b64encode(bytes(rom[16 + rom[4] * 0x4000:][:4096])).decode()))
