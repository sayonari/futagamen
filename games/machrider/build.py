"""マッハライダーの素材：フォント（数字と英大文字．CHR の背景用ページ）．"""
import os
import numpy as np
from PIL import Image
import gamelib


def build(g, theme, rom):
    tiles = gamelib.chr_tiles(rom)
    # 1 段目 0〜9（タイル $130〜），2 段目 ©A〜O（$140〜），3 段目 P〜Z（$150〜）．地の色は 1．それ以外を字とみなす
    a = np.zeros((24, 128, 4), np.uint8)
    for n in list(range(10)) + list(range(16, 43)):
        t = tiles[256 + 0x30 + n]; bg = 1
        r, c = divmod(n, 16); a[r * 8:r * 8 + 8, c * 8:c * 8 + 8][t != bg] = 255
    Image.fromarray(a).save(os.path.join(theme, "assets", "font.png"), optimize=True)
