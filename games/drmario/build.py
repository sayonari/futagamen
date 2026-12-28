"""ドクターマリオの素材：フォント（数字・英字・記号）．CHR の先頭 3 段を使う（字は値 0，地は値 1 で描かれている）．カプセルとウイルスの絵は下画面側で描く．"""
import os
import numpy as np
import gamelib

KEEP = list(range(0x26)) + [0x2A]          # 0-9 A-Z - , と .


def build(g, theme, rom):
    tiles = gamelib.chr_tiles(rom)
    blank = np.ones((8, 8), np.uint8)
    gamelib.font_png([tiles[i] if i in KEEP else blank for i in range(48)], os.path.join(theme, "assets", "font.png"), plane=0)
