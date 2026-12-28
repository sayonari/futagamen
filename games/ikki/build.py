"""素材：下画面で使うゲームの絵（assets/art.png と置き場所の表 art.js）と，数字・英字のフォントを，手元の ROM から作る．
art.json は「どの絵を ROM のどこから，どの向き・どの色で並べるか」の覚え書き（絵そのものは入っていない）：
  {"art": {名前: {"w","h","bg"(任意), "t": [[x, y, ROM の位置, 向き(1左右 2上下), 色1, 色2, 色3], …]}}, "font": {"rows": …}}"""
import json, os
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
PAL = ('666666 002a88 1412a7 3b00a4 5c007e 6e0040 6c0700 561d00 333500 0b4800 005200 004f08 00404d 000000 000000 000000 '
       'adadad 155fd9 4240ff 7527fe a01acc b71e7b b53120 994e00 6b6d00 388700 0c9300 008f32 007c8d 000000 000000 000000 '
       'fffeff 64b0ff 9290ff c676ff f36aff fe6ecc fe8170 ea9e22 bcbe00 88d800 5ce430 45e082 48cdde 4f4f4f 000000 000000 '
       'fffeff c0dfff d3d2ff e8c8ff fbc2ff fec4ea feccc5 f7d8a5 e4e594 cfef96 bdf4ab b3f3cc b5ebf2 b8b8b8 000000 000000').split()
PAL = [tuple(int(s[i:i + 2], 16) for i in (0, 2, 4)) for s in PAL]


_dump = {}


def tile(rom, off, flip=0):
    if off >> 24:                  # ROM に素のまま入っていない絵（圧縮）：capture_art.py が写した絵のメモリ（.cache/<id>/chr番号.bin）から取る
        k = (off >> 24) - 1
        if k not in _dump:
            p = os.path.join(os.path.dirname(os.path.dirname(HERE)), ".cache", os.path.basename(HERE), "chr%d.bin" % k)
            if not os.path.exists(p): raise SystemExit("先に python3 games/%s/capture_art.py を実行してください" % os.path.basename(HERE))
            _dump[k] = open(p, "rb").read()
        rom, off = _dump[k], off & 0xFFFFFF
    b = np.frombuffer(rom[off:off + 16], np.uint8)
    m = np.unpackbits(b[:8, None], axis=1) | (np.unpackbits(b[8:, None], axis=1) << 1)
    if flip & 1: m = m[:, ::-1]
    if flip & 2: m = m[::-1]
    return m


def picture(rom, a):
    im = np.zeros((a["h"], a["w"], 4), np.uint8)
    if a.get("bg") is not None: im[:] = PAL[a["bg"]] + (255,)
    for x, y, off, flip, *c in reversed(a["t"]):
        m = tile(rom, off, flip)
        for v in (1, 2, 3): im[y:y + 8, x:x + 8][m == v] = PAL[c[v - 1]] + (255,)
    if a.get("key") is not None: im[(im[:, :, :3] == PAL[a["key"]]).all(2)] = 0          # 空の色などを抜く
    return im


def atlas(pics, theme):
    """絵を 1 枚にまとめる"""
    W, x, y, rh, pos = 512, 0, 0, 0, {}
    for n in sorted(pics, key=lambda n: (-pics[n].shape[0], n)):
        h, w = pics[n].shape[:2]
        if x + w > W: x, y, rh = 0, y + rh + 1, 0
        pos[n] = [x, y, w, h]; x += w + 1; rh = max(rh, h)
    sheet = np.zeros((y + rh, W, 4), np.uint8)
    for n, (x, y, w, h) in pos.items(): sheet[y:y + h, x:x + w] = pics[n]
    Image.fromarray(sheet).save(os.path.join(theme, "assets", "art.png"), optimize=True)
    open(os.path.join(theme, "assets", "art.js"), "w", encoding="utf-8").write("window.ART=" + json.dumps(pos, ensure_ascii=False, separators=(",", ":")) + ";\n")


def font(rom, f, theme):
    """f: {"off": 先頭の字の ROM の位置の並び, "plane": 字の色（null は 0 以外すべて）}"""
    a = np.zeros((-(-len(f["off"]) // 16) * 8, 128, 4), np.uint8)
    for i, o in enumerate(f["off"]):
        if o < 0: continue
        m = tile(rom, o); m = (m == f["plane"]) if f.get("plane") is not None else m > 0
        r, c = divmod(i, 16); a[r * 8:r * 8 + 8, c * 8:c * 8 + 8][m] = 255
    Image.fromarray(a).save(os.path.join(theme, "assets", "font.png"), optimize=True)


def base(g, theme, rom):
    j = json.load(open(os.path.join(g["dir"], "art.json"), encoding="utf-8"))
    if j.get("font"): font(rom, j["font"], theme)
    if j.get("chr"): Image.fromarray(np.vstack([np.hstack([tile(rom, j["chr"] + (r * 16 + c) * 16) for c in range(16)]) for r in range(16)]) * 85).save(os.path.join(theme, "assets", "chr.png"), optimize=True)      # 背景の絵 256 枚（色番号のまま）
    return {n: picture(rom, a) for n, a in j["art"].items()}


# 独自：村の地形
def blocks(rom, b, theme):
    """村の地形：16x16 の升 256 種を，色番号のまま（0〜3 を 0・85・170・255 の濃さで）1 枚に並べる．色は下画面がゲームの配色を読んで付ける"""
    a = np.zeros((256, 256), np.uint8)
    for i in range(256):
        r, c = divmod(i, 16)
        for k, (x, y) in enumerate(((0, 0), (0, 8), (8, 0), (8, 8))):
            a[r * 16 + y:r * 16 + y + 8, c * 16 + x:c * 16 + x + 8] = tile(rom, b["chr"] + rom[b["off"] + i * 4 + k] * 16) * 85
    Image.fromarray(a).save(os.path.join(theme, "assets", "blk.png"), optimize=True)
    # 4 つの村の配色番号（横 32 × 縦 15 升．下半分は同じものの繰り返し）
    attr = ["".join(str(rom[o + (64 if x > 15 else 0) + (y >> 1) * 8 + ((x & 15) >> 1)] >> ((y & 1) * 4 + (x & 1) * 2) & 3) for y in range(15) for x in range(32)) for o in b["attr"]]
    open(os.path.join(theme, "assets", "art.js"), "a", encoding="utf-8").write("window.BLK=" + json.dumps(attr) + ";\n")


def build(g, theme, rom):
    atlas(base(g, theme, rom), theme)
    blocks(rom, json.load(open(os.path.join(g["dir"], "art.json"), encoding="utf-8"))["blk"], theme)
