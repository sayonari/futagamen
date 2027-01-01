"""アイスクライマーの素材：数字の字，ポポ・ナナ・鳥・トッピー・シロクマの絵，**32 の山の床の並び**（$E462〜 の4つの表と $E380 の床の種類，$DF1B のかたいブロックの表から計算する．$E72B・$DFAB と同じ手順）．手元の ROM から作る"""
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


def level(P, mt):
    """山の床：rows[階-1] は 24 文字（# ブロック，= こわせない床，3 かたいブロック，4 かべ，_ 穴）．kind は床の種類（0 ふつう，1 雲，$CD・$8C 左へ流れる，$D3・$8F 右へ流れる）"""
    k = mt & 15; zp = [P(0xE492 + k), P(0xE482 + k), P(0xE472 + k), P(0xE462 + k)]; pat, kind, solid = [1] + [0] * 7, [0] * 8, [0] * 8
    for y in range(7, 0, -1):
        a = 0
        for x in (3, 2, 1, 0): a = a << 1 | zp[x] & 1; zp[x] >>= 1
        t = P(0xE381 + 7 * mt + y); cloud = t & 0xE0 >= 0xA0; pat[y] = 0 if cloud else a; kind[y] = 1 if cloud else P(0xE727 + (t >> 3 & 3)) if t & 0x60 else 0; solid[y] = t & 8
    rows = []
    for y in range(8):
        v = P(0xC512 + 3 * pat[y]) << 16 | P(0xC513 + 3 * pat[y]) << 8 | P(0xC514 + 3 * pat[y]); e = 0 if y < 2 else 1 if y < 5 else 2
        rows.append(["=" if c < e or c >= 24 - e else ("=" if solid[y] else "#") if v >> (23 - c) & 1 else "_" for c in range(24)])
    a, b = P(0xDEFA + mt), P(0xDEFB + mt)
    for i in range(b, a, -1):
        v = P(0xDF1B + i); r, c = v >> 5, v & 31
        for x in (c - 1, c, c + 1):
            if 0 <= x < 24 and 0 < r <= 8: rows[r - 1][x] = "3"
        if r < 8 and c < 24: rows[r][c] = "4"
    return ["".join(q) for q in rows], kind


def build(g, theme, rom):
    a = os.path.join(theme, "assets"); T = gamelib.chr_tiles(rom); P = lambda x: rom[16 + x - 0xC000]
    gamelib.font_png([T[0x100 + i] for i in range(10)], os.path.join(a, "font.png"))
    lv = [level(P, m) for m in range(32)]
    with open(os.path.join(a, "data.js"), "w") as f: f.write("window.ICE=" + json.dumps({"rows": [q[0] for q in lv], "kind": [q[1] for q in lv]}, separators=(",", ":")) + ";")
    POPO = ((60, 110, 240), (255, 120, 90), (255, 240, 226)); NANA = ((236, 80, 150), (255, 120, 90), (255, 240, 226))
    s = {"popo": person(T, POPO), "nana": person(T, NANA), "bird": quad(T, 0xE4, ((250, 90, 150), (255, 180, 60), (255, 255, 255))), "topi": quad(T, 0xA8, ((60, 110, 240), (120, 170, 255), (255, 255, 255)))}
    atlas(s, os.path.join(a, "art.png"), os.path.join(a, "art.js"))


def person(T, col): return rgba(np.hstack([np.vstack([T[n][:, ::-1] for n in (0x5F, 0x60, 0x61)]), np.vstack([T[n][:, ::-1] for n in (0x5C, 0x5D, 0xD9)])]), col)
def quad(T, n, col): return rgba(np.hstack([np.vstack([T[n], T[n + 1]]), np.vstack([T[n + 2], T[n + 3]])]), col)
