"""パックマンの素材：主人公・モンスター・フルーツの絵（スプライトの組み合わせ表 PRG $DB59・向きの表 $DC8D から組む），迷路の壁の線（PRG $EC78．$FFF8 に書いてある番地と同じ），面ごとの表（$EB42）．どれも手元の ROM から作る"""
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


W, K = (255, 255, 255), (30, 30, 120)
GH = {"r": (255, 48, 40), "p": (255, 140, 214), "c": (40, 214, 255), "o": (255, 158, 40)}
# フルーツ：（先頭からの番号, 上の何段までを茎・葉の色にするか, 茎の色, 実の色）
FR = [(0x24, 6, (110, 200, 60), (255, 60, 60)), (0x25, 3, (80, 200, 70), (255, 70, 80)), (0x26, 4, (110, 190, 60), (255, 160, 30)), (0x27, 4, (150, 100, 40), (240, 40, 50)),
      (0x28, 3, (150, 110, 50), (90, 220, 90)), (0x29, 4, (240, 60, 50), (255, 190, 20)), (0x2A, 0, W, (250, 180, 20)), (0x2B, 5, (90, 150, 255), (130, 170, 230))]


def build(g, theme, rom):
    a = os.path.join(theme, "assets"); prg = gamelib.prg(rom); tiles = gamelib.chr_tiles(rom); bg, sp = tiles[:256], tiles[256:]; P = lambda x: prg[x - 0xC000]
    us = g.get("tag") == "us"; TILE, ATTR, STAGE, MAZE = (0xDBEE, 0xDD22, 0xEBB6, 0xECEC) if us else (0xDB59, 0xDC8D, 0xEB42, 0xEC78)      # 表の場所（米国版は少し後ろにずれる）
    # [multi] Rev B も少し後ろにずれる（この印の間は，基準の版の素材の版の計算に入らない）
    if g.get("tag") == "v12": TILE, ATTR, STAGE, MAZE = 0xDBB0, 0xDCE4, 0xEB78, 0xECAE
    # [/multi]
    def one(n):
        q = np.zeros((16, 16), np.uint8)
        for k in range(4):
            at, t = P(ATTR + 4 * n + k), sp[P(TILE + 4 * n + k)]
            if at & 0x40: t = t[:, ::-1]
            if at & 0x80: t = t[::-1]
            q[k // 2 * 8:k // 2 * 8 + 8, k % 2 * 8:k % 2 * 8 + 8] = t
        return q
    s = {}; Y = (255, 222, 30)
    for i, d in enumerate("uldr"):
        s["pac" + d + "1"] = rgba(one(2 + i * 2), (Y, W, Y)); s["pac" + d + "2"] = rgba(one(3 + i * 2), (Y, W, Y))
        for c, col in GH.items():
            for f in (0, 1): s["g" + c + d + str(f)] = rgba(one(0x0A + i * 2 + f), (K, W, col))
        s["eye" + d] = rgba(one(0x20 + i), ((60, 90, 255), W, (60, 90, 255)))
    s["pac0"] = rgba(one(1), (Y, W, Y))
    for i in range(8): s["die%d" % i] = rgba(one(0x13 + i), (Y, W, Y))
    for f in (0, 1): s["blue%d" % f] = rgba(one(0x1E + f), ((36, 72, 255), W, (255, 200, 170))); s["white%d" % f] = rgba(one(0x1E + f), ((235, 240, 255), W, (255, 50, 40)))
    for i, (n, k, c1, c2) in enumerate(FR):
        q = one(n); o = rgba(q, (c2, W, c2)); m = (q > 0) & (np.arange(16)[:, None] < k + int(np.nonzero(q)[0].min())); o[m] = c1 + (255,); s["f%d" % i] = o
    atlas(s, os.path.join(a, "art.png"), os.path.join(a, "art.js"))
    # 迷路：1バイト＝（上2ビット＋1）回くり返し・下6ビットが絵の番号．横22×縦27
    p, m = MAZE, []
    while len(m) < 22 * 27: v = P(p); m += [v & 63] * ((v >> 6) + 1); p += 1
    walls = {str(t): ["%02x" % int("".join("1" if x else "0" for x in r), 2) for r in bg[t]] for t in sorted(set(m)) if t >= 8 and t != 0x20 and bg[t].any()}
    st = [[P(STAGE + 6 * i + k) for k in range(6)] for i in range(23)]
    with open(os.path.join(a, "data.js"), "w") as f: f.write("window.PAC=" + json.dumps({"m": m[:594], "w": {k: "".join(v) for k, v in walls.items()}, "st": st}, separators=(",", ":")) + ";")
