"""グラディウスの素材を手元の ROM から作る（撮影はしない）．
  font.png … 数字と，CHR にある英字だけ／ art.png・art.js … 自機・カプセル・敵の絵
  tiles.png … 面で使うマス（32×32）の絵／ map.js … window.GR_ROM＝{len: 面の長さ, page: 面ごとの画面の並び, tile: 画面→マス, wave: 出てくる敵の台本}"""
import json, os, sys
import numpy as np
from PIL import Image
import gamelib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import grrom

FONT = list(range(1584, 1594)) + list(range(1537, 1554)) + [1564, 1565, 1567]     # 0-9, GAMEOVRLYSCTDKNHI, U W X
FONT_US = list(range(560, 570)) + FONT[10:]       # 米国版は数字だけ別の場所
# 名前: (絵のバンク, 8×16 の絵の組み立て [x, y, 番号, 色と向き])．組み立ては，動かした時の人物の表 $0200 から写した
ART = {"ship": (0, [(8, 0, 13, 32), (-8, 0, 9, 33), (0, 0, 11, 32)]), "04": (0, [(0, 0, 29, 35), (8, 0, 31, 35)]), "84": (0, [(0, 0, 37, 34), (8, 0, 39, 34)]), "85": (0, [(0, 0, 25, 34), (8, 0, 27, 34)]), "86": (0, [(0, 0, 71, 34), (8, 0, 71, 98)]), "87": (0, [(0, 0, 61, 34), (8, 0, 63, 34)]),
       "88": (0, [(0, 0, 49, 34), (8, 0, 51, 34)]), "89": (0, [(0, 0, 243, 162), (8, 0, 243, 226)]), "8c": (0, [(0, 0, 247, 34), (8, 0, 247, 98)]), "8d": (0, [(0, 0, 231, 34), (8, 0, 233, 34)]), "8f": (0, [(0, 0, 209, 33)]), "91": (0, [(0, 0, 215, 34), (8, 0, 207, 34)]), "92": (0, [(0, 0, 215, 162), (8, 0, 207, 162)]),
       "93": (0, [(0, 0, 59, 226), (8, 0, 57, 226)]), "94": (1, [(0, 8, 65, 3), (8, 0, 67, 3), (16, 0, 71, 3)]), "9a": (2, [(0, 0, 237, 33), (8, 0, 239, 33)]), "9d": (1, [(0, 0, 240, 33), (8, 0, 244, 33)])}
SPAL = [0x0F, 0x0C, 0x26, 0x30, 0x0F, 0x0C, 0x2C, 0x30, 0x0F, 0x21, 0x26, 0x30, 0x0F, 0x06, 0x26, 0x30]
RED = {"84", "85", "86", "87", "88", "89", "91", "92", "93"}        # 赤いとき（カプセルを持つ）の絵も作る


def atlas(spr, path_png, width=128):
    x = y = row = 0; pos = {}; items = sorted(spr.items(), key=lambda k: -k[1].shape[0])
    for n, q in items:
        h, w = q.shape[:2]
        if x + w > width: x, y, row = 0, y + row + 1, 0
        pos[n] = [x, y, w, h]; x += w + 1; row = max(row, h)
    s = np.zeros((y + row + 1, width, 4), np.uint8)
    for n, q in items: x, y, w, h = pos[n]; s[y:y + h, x:x + w] = q
    Image.fromarray(s).save(path_png, optimize=True); return pos


def build(g, theme, rom):
    T = np.stack(gamelib.chr_tiles(rom)); prg = gamelib.prg(rom); a = os.path.join(theme, "assets"); R = grrom.Rom(prg); us = g.get("tag") == "us"
    gamelib.font_png([T[i] for i in (FONT_US if us else FONT)], os.path.join(a, "font.png")); art = {}
    for n, (b, L) in ART.items():
        for red in ([0, 1] if n in RED else [0]):
            im = np.zeros((40, 40, 4), np.uint8)
            for x, y, t, f in L:
                f = f & ~3 | 3 if red else f; k = b * 512 + 256 * (t & 1) + (t & 0xFE); v = np.vstack([T[k], T[k + 1]]); v = v[:, ::-1] if f & 64 else v; v = v[::-1] if f & 128 else v; r = im[y + 8:y + 24, x + 12:x + 20]; m = v > 0; r[m, :3] = grrom.RGB[np.array(SPAL)[(f & 3) * 4 + v[m]]]; r[m, 3] = 255
            ys, xs = np.nonzero(im[..., 3]); art[n + ("r" if red else "")] = im[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    pos = atlas(art, os.path.join(a, "art.png"))
    lens = list(prg[R.len:R.len + 7]); assert max(lens) == 14, "面の長さの表が想定の場所にない"
    # マス：同じ (絵, 色) の 32×32 をまとめる
    idx, sheet, page, tile = {}, [], [], []; names = {}
    for s in range(7):
        pal = R.palette(s); row = []
        for p in range(lens[s] + 1):
            o, q = R.page(s, p); cells = []
            for r in range(7):
                for c in range(8):
                    im = np.zeros((32, 32, 3), np.uint8)
                    for y in range(4):
                        for x in range(4):
                            k = q[r * 2 + (y >> 1), c * 2 + (x >> 1)]; im[y * 8:y * 8 + 8, x * 8:x * 8 + 8] = grrom.RGB[np.array([0x0F] + pal[k * 4 + 1:k * 4 + 4])[T[R.bank(s) * 512 + o[r * 4 + y, c * 4 + x]]]]
                    key = im.tobytes()
                    if key not in idx: idx[key] = len(sheet); sheet.append(im)
                    cells.append(chr(0x100 + idx[key]))
            row.append(names.setdefault("".join(cells), len(names)))
        page.append(row)
    n = len(sheet); W = np.zeros((-(-n // 16) * 32, 512, 3), np.uint8)
    for i, im in enumerate(sheet): W[i // 16 * 32:i // 16 * 32 + 32, i % 16 * 32:i % 16 * 32 + 32] = im
    Image.fromarray(W).quantize(64, dither=0).save(os.path.join(a, "tiles.png"), optimize=True)
    with open(os.path.join(a, "map.js"), "w", encoding="utf-8") as f:
        f.write("window.ART=" + json.dumps(pos, separators=(",", ":")) + ";window.GR_ROM=" + json.dumps({"len": lens, "page": page, "tile": list(names), "wave": [R.forecast(s) for s in range(7)]}, ensure_ascii=False, separators=(",", ":")) + ";")
