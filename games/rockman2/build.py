"""ロックマン2 の素材を手元の ROM から dist/ の theme/assets/ に作る．
先に python3 games/rockman2/capture.py を実行して .cache/rockman2/assets/（ロックマンの絵・ボスの顔・パスワードの決まり）を作っておく．
  font.png    数字 0〜9（1段目）と英大文字・記号（2〜3段目）．絵は CHR-RAM に送られる前の PRG 内のタイルから取る
  romdata.js  武器ごとの色（$368/$369 に入れる値），武器の絵（スプライト用タイル $90〜$9F の16枚），画面用の色，パスワードの決まり
  art.png / art.js  武器の色のロックマン・ボスの顔（capture.py が作った絵）と，武器の弾の絵
番地（PRG 内の位置）は NOTES.md の「ROM 内の表」を参照．値が想定と違えば止まる．"""
import json, os
import numpy as np
from PIL import Image
import gamelib

FONT_DIGITS = 0x25F00      # 0〜9（16バイト×10）
FONT_ALPHA = 0x20810       # A〜Z と記号（16バイト×31）
PAL_TABLE = 0x3D2FF        # 武器の色：4バイト×12（$366〜$369 に入る．うち後ろ2つが変わる色）
SET_TABLE = 0x35664        # 武器の絵がある場所（上位バイト）×12．武器 0〜8 はバンク 5，アイテム 9〜11 はバンク 0
N_WEAPON = 12


def _mask_png(prg, offs, path, cols=16):
    """各タイルの第1プレーン（先頭8バイト）を白，ほかを透明にして cols 列に並べる"""
    rows = (len(offs) + cols - 1) // cols
    a = np.zeros((rows * 8, cols * 8, 4), np.uint8)
    for n, o in enumerate(offs):
        if o is None: continue
        bits = np.unpackbits(np.frombuffer(prg[o:o + 8], np.uint8)[:, None], axis=1).astype(bool)
        r, c = divmod(n, cols)
        a[r * 8:r * 8 + 8, c * 8:c * 8 + 8][bits] = 255
    Image.fromarray(a).save(path, optimize=True)


# 武器の弾の並べ方（撃ってスプライトを読んだ実測）：[横, 縦, 絵の番号（$90 からの差）, 向き 1左右 2上下, 色 0＝武器の色 1＝白と赤]
SHOTS = {
    1: [[0, 0, 0, 0, 0], [8, 0, 1, 1, 0], [16, 0, 0, 1, 0], [0, 8, 2, 0, 0], [8, 8, 3, 1, 0], [16, 8, 2, 1, 0], [0, 16, 0, 2, 0], [8, 16, 1, 3, 0], [16, 16, 0, 3, 0]],
    2: [[0, 0, 4, 0, 0], [8, 0, 5, 0, 0], [0, 8, 6, 0, 0], [8, 8, 7, 0, 0]],
    3: [[8, 0, 0, 0, 0], [0, 8, 0, 0, 0], [16, 8, 0, 0, 0], [8, 16, 0, 0, 0]],
    4: [[8, 0, 2, 1, 0], [0, 0, 3, 1, 0], [8, 8, 4, 1, 0], [0, 8, 5, 1, 0]],
    5: [[0, 0, 10, 0, 1]],
    6: [[0, 8, 12, 1, 1], [8, 0, 12, 1, 1], [9, 9, 14, 1, 1]],
    7: [[8, 0, 12, 1, 1], [0, 0, 13, 1, 1], [8, 8, 13, 2, 1], [0, 8, 12, 2, 1]],
    8: [[0, 0, 0, 0, 0], [8, 0, 1, 0, 0], [0, 8, 2, 0, 0], [8, 8, 3, 0, 0]],
    9: [[0, 0, 5, 0, 0], [8, 0, 6, 1, 0], [16, 0, 5, 1, 0], [8, 8, 7, 1, 0]],
    10: [[0, 0, 3, 1, 0], [8, 0, 2, 1, 0], [16, 0, 1, 1, 0], [24, 0, 0, 1, 0]],
    11: [[0, 0, 8, 0, 0], [8, 0, 9, 1, 0], [16, 0, 8, 1, 0], [0, 8, 10, 0, 0], [8, 8, 11, 1, 0], [16, 8, 10, 1, 0]],
}
PAL64 = ('666666 002a88 1412a7 3b00a4 5c007e 6e0040 6c0700 561d00 333500 0b4800 005200 004f08 00404d 000000 000000 000000 '
         'adadad 155fd9 4240ff 7527fe a01acc b71e7b b53120 994e00 6b6d00 388700 0c9300 008f32 007c8d 000000 000000 000000 '
         'fffeff 64b0ff 9290ff c676ff f36aff fe6ecc fe8170 ea9e22 bcbe00 88d800 5ce430 45e082 48cdde 4f4f4f 000000 000000 '
         'fffeff c0dfff d3d2ff e8c8ff fbc2ff fec4ea feccc5 f7d8a5 e4e594 cfef96 bdf4ab b3f3cc b5ebf2 b8b8b8 000000 000000').split()


def _shot(tiles, layout, pal):
    im = np.zeros((max(t[1] for t in layout) + 8, max(t[0] for t in layout) + 8, 4), np.uint8)
    for x, y, n, flip, k in layout:
        b = np.array(tiles[n * 16:n * 16 + 16], np.uint8); m = np.unpackbits(b[:8, None], axis=1) | (np.unpackbits(b[8:, None], axis=1) << 1)
        if flip & 1: m = m[:, ::-1]
        if flip & 2: m = m[::-1]
        for v, c in enumerate([0x0F] + pal if not k else [0x0F, 0x20, 0x38], 1):
            im[y:y + 8, x:x + 8][m == v] = [int(PAL64[c][i:i + 2], 16) for i in (0, 2, 4)] + [255]
    return im


def _atlas(pics, assets):
    W, x, y, rh, pos = 256, 0, 0, 0, {}
    for n in sorted(pics, key=lambda n: (-pics[n].shape[0], n)):
        h, w = pics[n].shape[:2]
        if x + w > W: x, y, rh = 0, y + rh + 1, 0
        pos[n] = [x, y, w, h]; x += w + 1; rh = max(rh, h)
    sheet = np.zeros((y + rh, W, 4), np.uint8)
    for n, (x, y, w, h) in pos.items(): sheet[y:y + h, x:x + w] = pics[n]
    Image.fromarray(sheet).save(os.path.join(assets, "art.png"), optimize=True)
    with open(os.path.join(assets, "art.js"), "w") as f: f.write("window.ART=" + json.dumps(pos, separators=(",", ":")) + ";\n")


def build(g, theme, rom):
    global PAL_TABLE
    if g.get("tag") == "us": PAL_TABLE = 0x3D302      # 米国版は，表の中身は同じで場所だけ違う
    prg = gamelib.prg(rom); assets = os.path.join(theme, "assets"); cache = os.path.join(g["cache"], "assets")
    # フォント：1段目 0〜9，2段目 A〜P，3段目 Q〜Z と記号5つ
    offs = [FONT_DIGITS + 16 * i for i in range(10)] + [None] * 6 + [FONT_ALPHA + 16 * i for i in range(31)]
    _mask_png(prg, offs, os.path.join(assets, "font.png"))
    # 武器の色と絵
    assert prg[PAL_TABLE:PAL_TABLE + 4] == bytes([0x0F, 0x0F, 0x2C, 0x11]), "武器の色の表が想定の場所にない"
    pal = [[prg[PAL_TABLE + 4 * w + 2], prg[PAL_TABLE + 4 * w + 3]] for w in range(N_WEAPON)]
    pages = list(prg[SET_TABLE:SET_TABLE + N_WEAPON])
    assert pages[:3] == [0x98, 0x9A, 0x99], "武器の絵の表が想定の場所にない"
    keys, sets, tiles = [], [], []
    for w in range(N_WEAPON):
        k = (5 if w < 9 else 0, pages[w])
        if k not in keys:
            keys.append(k); o = k[0] * 0x4000 + (k[1] << 8) - 0x8000; tiles.append(list(prg[o:o + 256]))
        sets.append(keys.index(k))
    data = {"pal": pal, "sets": sets, "tiles": tiles}
    # 画面用の色：武器ごとのロックマンの絵から，色が変わる2か所の画素を拾う
    for f in ("rock.png", "faces.png", "password.json"):
        assert os.path.exists(os.path.join(cache, f)), "先に python3 games/rockman2/capture.py を実行してください（%s が無い）" % f
    rock = np.array(Image.open(os.path.join(cache, "rock.png")).convert("RGBA"))
    a0, a1 = rock[:, 0:24, :3].astype(int), rock[:, 24:48, :3].astype(int)
    ys, xs = np.where((a0 != a1).any(-1))
    groups = {}
    for y, x in zip(ys, xs): groups.setdefault(tuple(a0[y, x]), []).append((y, x))
    pts = [v[0] for v in sorted(groups.values(), key=len, reverse=True)[:2]]
    assert len(pts) == 2, "ロックマンの絵から色を拾えない"
    data["rgb"] = [["#%02x%02x%02x" % tuple(rock[y, w * 24 + x, :3]) for y, x in pts] for w in range(N_WEAPON)]
    data["pw"] = json.load(open(os.path.join(cache, "password.json")))
    with open(os.path.join(assets, "romdata.js"), "w") as f:
        f.write("window.RM_ROM=" + json.dumps(data, separators=(",", ":")) + ";")
    # 下画面の絵を1枚に：武器の色のロックマン r0〜r11，ボスの顔 b0〜b7，武器の弾 s1〜s11
    faces = np.array(Image.open(os.path.join(cache, "faces.png")).convert("RGBA"))
    pics = {"r%d" % w: rock[:, w * 24:w * 24 + 24] for w in range(N_WEAPON)}
    pics.update({"b%d" % i: faces[:, i * 32:i * 32 + 32] for i in range(8)})
    pics.update({"s%d" % w: _shot(tiles[sets[w]], l, pal[w]) for w, l in SHOTS.items()})
    _atlas(pics, assets)
