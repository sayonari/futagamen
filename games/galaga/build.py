"""ギャラガの素材：自機・敵の絵（24 方向ぶん．絵の先頭の表 $FA0C・向きの表 $FA58 から組む），敵が入ってくる道と，チャレンジングステージの道（$FDCF の表と，$FEF9 から先の動きの命令を読んで計算する），編隊の位置の表．どれも手元の ROM から作る"""
import json, os
import numpy as np
from PIL import Image
import gamelib


def atlas(spr, path_png, path_js, width=512):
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


# 種類の番号 → 色番号 1〜3 の色
W = (255, 255, 255); COL = {
    1: ((255, 60, 50), (70, 130, 255), W), 2: ((255, 70, 60), (40, 200, 90), (255, 224, 70)), 3: ((255, 80, 90), (90, 110, 255), W), 4: ((240, 50, 60), (70, 120, 255), W), 5: ((70, 110, 255), (255, 200, 40), (255, 120, 40)),
    6: ((255, 90, 60), (90, 160, 255), W), 7: ((255, 80, 140), (110, 90, 255), (255, 230, 120)), 8: ((255, 170, 40), (60, 190, 120), W), 9: ((60, 200, 230), (255, 100, 90), W), 10: ((190, 110, 255), (255, 210, 60), W), 11: ((255, 120, 50), (120, 220, 90), (255, 240, 160))}


def walk(P, scr, mirror, limit=1500):
    """敵の飛ぶ道（1コマごとの x,y）と終わり方．$DBD9〜 の動きの命令と同じ計算"""
    base = lambda s: P(0xFEF9 + 2 * s) | P(0xFEFA + 2 * s) << 8
    s8 = lambda v: v - 256 if v > 127 else v
    b, pc, x, y, fx, fy, d, t, sp, rep, mode, out = base(scr), 0, 0, 0, 8, 8, 0, 0, 0, 0, 0, []
    for _ in range(limit):
        if mode == 0: t -= P(0xFF59 + (sp & 0xE0))
        while mode == 0 and t < 0:
            if rep: rep -= 1; pc -= 1
            while True:
                v = P(b + pc); pc += 1
                if v < 0xC0:                                        # まわる（80〜BF 左，40〜7F 右）・まっすぐ（00〜3F）
                    if v & 0xC0: d = (d + (1 if bool(v & 0x40) != bool(mirror) else -1)) % 24
                    t += (v & 63) * 4; t = 0 if t > 127 else t; break
                if v < 0xE0: rep = v & 31; continue                 # 次の命令をくり返す回数
                o = v & 31
                if o in (0, 1, 2, 3, 6, 10): a = P(b + pc); pc += 1
                if o == 0: x = 0xC0 - a if mirror else a
                elif o == 1: y = a
                elif o == 2: d = 0x18 - a if mirror else a
                elif o == 3: sp = a
                elif o == 4: sp = min(0xA0, sp + 0x20)
                elif o == 5: sp = sp if sp == 0xA0 else sp - 0x20
                elif o == 6: mode = a; break
                elif o == 10: b, pc = base(a), 0
            if v >= 0xE0: break
        if mode not in (0, 4, 8, 12): out.append((x, y)); break     # 編隊へ入る
        if sp & 0xE0:
            i = (d & 31) + (sp & 0xE0); v = (P(0xFF3A + i) + fy) & 255; fy = v & 15; y = (y + (s8(v) >> 4)) & 255
            v = (P(0xFF40 + i) + fx) & 255; fx = v & 15; x = (x + (s8(v) >> 4)) & 255
        if mode and (y >= 0xE8 or x >= 0xC0): break
        out.append((x, y))
    return out, mode


def build(g, theme, rom):
    a = os.path.join(theme, "assets"); prg = gamelib.prg(rom); tiles = gamelib.chr_tiles(rom); P = lambda x: prg[x - 0x10000 + len(prg)]
    t16 = lambda n: np.vstack([tiles[(n & 1) * 256 + (n & 0xFE)], tiles[(n & 1) * 256 + (n & 0xFE) + 1]])
    s = {}
    for k, col in COL.items():
        base = P(0xFA0C + 2 * k)
        for d in range(24):
            at = P(0xFA58 + d); o = at & 0x3E; q = np.zeros((16, 16), np.uint8); l = t16((base + o) & 255); q[:, :8] = l
            if o == 0: q[:, 7:15] = np.maximum(q[:, 7:15], l[:, ::-1])
            else: q[:, 8:] = t16((base + o + 2) & 255)
            if at & 0x40 and o: q = q[:, ::-1]
            if at & 0x80: q = q[::-1]
            e = np.zeros((16, 16, 4), np.uint8)
            for v in (1, 2, 3): e[q == v] = col[v - 1] + (255,)
            s["%d_%d" % (k, d)] = e
    atlas(s, os.path.join(a, "art.png"), os.path.join(a, "art.js"))
    paths, wave = {}, []
    for k in range(11):
        row = []
        for i in range(10):
            v = P(0xFDCF + 10 * k + i)
            if v not in paths:
                p, m = walk(P, v & 127, v >> 7); q = p[::7] + [p[-1]]; paths[v] = [m if m in (0, 4, 8, 12) else 1, [c for xy in q for c in xy]]
            row.append(v)
        wave.append(row)
    data = {"paths": paths, "wave": wave, "kind": [P(0xFDC7 + i) for i in range(8)], "norm": [P(0xFDBD + i) for i in range(10)], "bx": [P(0xFB7E + i) for i in range(7)], "ph": [P(0xFB85 + i) for i in range(28)], "fx": [P(0xFC41 + i) for i in range(160)], "sh": [(P(0xFFA0 + i) ^ 128) - 128 for i in range(24)]}
    with open(os.path.join(a, "data.js"), "w") as f: f.write("window.GAL=" + json.dumps(data, separators=(",", ":")) + ";")
