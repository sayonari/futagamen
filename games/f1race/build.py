"""F1レースの素材：フォント（数字・英大文字．CHR の背景用ページの先頭）と，サーキットの小さなコース図・位置の表．
先に python3 games/f1race/capture_circuits.py で .cache/f1race/circuits/ を作っておく（無いサーキットは下画面が帯で代用する）．"""
import json, os, shutil
import numpy as np
from PIL import Image
import gamelib


def glyph_mask(t):
    """地の色は 1．それ以外（数字は 2，英字は 3）を字とみなす"""
    return t != 1


def build(g, theme, rom):
    tiles = gamelib.chr_tiles(rom); assets = os.path.join(theme, "assets")
    a = np.zeros((24, 128, 4), np.uint8)
    for n in range(36):
        r, c = divmod(n, 16); a[r * 8:r * 8 + 8, c * 8:c * 8 + 8][glyph_mask(tiles[256 + n])] = 255
    Image.fromarray(a).save(os.path.join(assets, "font.png"), optimize=True)
    src = os.path.join(g["cache"], "circuits"); data = {"box": [76, 40], "skill": 0, "circuits": []}
    if os.path.exists(os.path.join(src, "circuits.json")):
        data = json.load(open(os.path.join(src, "circuits.json")))
        for c in data["circuits"]: shutil.copy(os.path.join(src, c["file"]), os.path.join(assets, c["file"]))
    with open(os.path.join(assets, "circuits.js"), "w") as f:
        f.write("window.F1_CIRCUITS=" + json.dumps(data, separators=(",", ":")) + ";")
