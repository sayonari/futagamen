"""忍者龍剣伝III の素材：フォント（CHR-ROM の先頭．色番号 3 が地，1・2 が字の形）と忍術の絵（ゲーム画面から切り出したもの）．
先に python3 games/ninjaryu3/capture_items.py で .cache/ninjaryu3/items.png を作っておく．"""
import os, shutil
import numpy as np
from PIL import Image
import gamelib

# 文字 → タイル番号（画面上部の表示と照らして確かめた）
FONT = {**{str(i): i for i in range(10)}, "A": 10, "B": 11, "C": 12, "D": 13, "E": 14, "G": 34, "I": 36, "J": 37, "M": 16, "N": 17, "O": 18, "P": 19, "R": 20, "S": 21, "T": 22, "Y": 23, "-": 24}
ROWS = ["0123456789-", "ABCDEGIJMNOPRSTY"]


def build(g, theme, rom):
    tiles = gamelib.chr_tiles(rom)
    a = np.zeros((8 * len(ROWS), 128, 4), np.uint8)
    for r, row in enumerate(ROWS):
        for i, ch in enumerate(row): a[r * 8:r * 8 + 8, i * 8:i * 8 + 8][tiles[FONT[ch]] != 3] = 255
    Image.fromarray(a).save(os.path.join(theme, "assets", "font.png"), optimize=True)
    src = os.path.join(g["cache"], "items.png")
    assert os.path.exists(src), "素材がありません．python3 games/%s/capture_items.py を実行してください" % g["id"]
    shutil.copy(src, os.path.join(theme, "assets", "items.png"))
