"""魔界村の素材を，手元の ROM の表から作る（撮影はしない）．
  tiles.png … 7面ぶんのマスの絵（色の組ごとに 16×16 を 256 枚＝256×256 を縦に12）
  art.png・art.js … 主人公・武器・敵・ボスの絵（kit.js の K.spr で描く）と，window.MK＝{grid: 面の画面の並びをマスの番号の文字列に, obj: 置いてある物の表}"""
import json, os, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import romdata, gamelib
# 名前: (絵の番号, 色の組 $053B, 絵を読む面, 差しかえる絵の場所) … 番号と色は，動かした時の $0522・$053B から写した
ART = {"hero": (0, 8, 0, 0), "naked": (0x20, 2, 0, 0), "spear": (0x40, 0, 0, 0), "dagger": (0x42, 0, 0, 0), "torch": (0x44, 2, 0, 0), "axe": (0x36, 1, 0, 0), "cross": (0x4F, 0, 0, 0), "armor": (0x48, 0, 0, 0), "pot": (0x49, 2, 0, 0), "bag": (0x4A, 1, 0, 0), "king": (0x4B, 0, 0, 0), "key": (0x47, 0, 0, 0),
       "zombie": (0x54, 11, 0, 0), "red": (0x5D, 1, 0, 0), "knight": (0x89, 1, 0, 0), "plant": (0xCD, 3, 0, 0), "uni": (0xC0, 1, 0, 0x2000), "big": (0xD0, 2, 1, 0x2400), "dragon": (0x97, 1, 2, 0), "satan": (0xD8, 1, 4, 0x2C00), "maou": (0xEA, 20, 6, 0), "ghost": (0x74, 0, 0, 0), "bat": (0x79, 0, 2, 0), "tower": (0x7A, 1, 2, 0), "eye": (0x72, 2, 4, 0), "skull": (0xB7, 0, 4, 0), "skull0": (0xB5, 0, 4, 0), "window": (0x93, 0, 1, 0), "crow": (0xBB, 0, 0, 0), "ball": (0x95, 0, 1, 0), "raft": (0x60, 0, 0, 0), "princess": (0xF1, 14, 6, 0)}


def atlas(spr, path_png, width=256):
    x = y = row = 0; pos = {}; items = sorted(spr.items(), key=lambda k: -k[1].shape[0])
    for n, q in items:
        h, w = q.shape[:2]
        if x + w > width: x, y, row = 0, y + row + 1, 0
        pos[n] = [x, y, w, h]; x += w + 1; row = max(row, h)
    s = np.zeros((y + row + 1, width, 4), np.uint8)
    for n, q in items: x, y, w, h = pos[n]; s[y:y + h, x:x + w] = q
    Image.fromarray(s).save(path_png, optimize=True); return pos


def build(g, theme, rom):
    a = os.path.join(theme, "assets"); R = romdata.Rom(gamelib.prg(rom)); T = {s: R.obj(s) for s in (0, 1, 2, 4, 6)}; art = {}
    for n, (sp, k, s, o) in ART.items():
        t = T[s]
        if o: t = t.copy(); t[0xD0:] = R.tiles(o, 0x30)
        q = R.sprite(t, sp, k); im = q[0]; ys, xs = np.nonzero(im[..., 3]); art[n] = im[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    pos = atlas(art, os.path.join(a, "art.png")); W = np.zeros((12 * 256, 256, 3), np.uint8); G = []
    for k, area in enumerate((0, 1, 2, 3, 4, 6, 8, 9, 10, 11, 12, 13)):       # 同じ面でも，再開地点の前と後ろで色の表がちがう
        s = romdata.AREA_STAGE[area]; t, p = R.bg(s), R.pal(area)
        for i in range(256): W[k * 256 + i // 16 * 16:k * 256 + i // 16 * 16 + 16, i % 16 * 16:i % 16 * 16 + 16] = R.maptile(s, t, p, i)
    for s in range(7):
        G.append(["".join(chr(0x100 + int(v)) for v in row) for row in np.vstack([np.hstack([R.screen(s, i) for i in line]) for line in R.grid(s)])])
    Image.fromarray(W).quantize(256, dither=0).save(os.path.join(a, "tiles.png"), optimize=True)
    with open(os.path.join(a, "art.js"), "w", encoding="utf-8") as f: f.write("window.ART=" + json.dumps(pos, separators=(",", ":")) + ";window.MK=" + json.dumps({"grid": G, "obj": [R.objects(i) for i in range(14)]}, ensure_ascii=False, separators=(",", ":")) + ";")
