"""ツインビーの素材：ベルの色の表（PRG $E903 から 32 個．$07C6 を添字にして，撃たれたベルの種類が決まる）とボスの固さ（$E992）を romdata.js に，
自機とベルの絵を art.png に書く．ROM 由来なので git に入れない．"""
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
    prg = gamelib.prg(rom); a = os.path.join(theme, "assets"); T = gamelib.chr_tiles(rom)[512:]      # 2 つめの 8KB（遊んでいる間の絵）
    with open(os.path.join(a, "romdata.js"), "w") as f:
        f.write("window.TB_ROM={bell:%s,boss:%s};" % ([b - 0x19 for b in prg[0x6903:0x6923]], list(prg[0x6992:0x699B])))
    v = lambda t: np.vstack([T[0x100 + t], T[0x101 + t]]); z = np.zeros((16, 1), np.uint8); mir = lambda q: np.hstack([q, q[:, ::-1]])
    arm, body = v(0x60), v(0x40); s = {}
    s["ship"] = rgba(mir(np.hstack([arm, body])[:, :]), ((250, 110, 150), (90, 190, 255), (255, 255, 255)))
    for i, c in enumerate((((255, 196, 40), (255, 244, 170), (190, 120, 0)), ((40, 150, 250), (180, 230, 255), (10, 70, 170)), ((255, 255, 255), (214, 226, 240), (120, 140, 170)), ((240, 50, 50), (255, 180, 170), (150, 10, 20)), ((255, 120, 200), (255, 255, 255), (200, 30, 60)))): s["bell%d" % i] = rgba(mir(v(0x64)), c)
    atlas(s, os.path.join(a, "art.png"), os.path.join(a, "art.js"))
