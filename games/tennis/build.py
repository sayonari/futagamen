"""素材：フォント（数字と英大文字の一部）．背景用パターン表（CHR の後半）の先頭．字の色は「1」の絵で少ないほうの色を自動で選ぶ．"""
import os
import numpy as np
import gamelib


def build(g, theme, rom):
    tiles = gamelib.chr_tiles(rom)
    vals, cnt = np.unique(tiles[0x101], return_counts=True)
    plane = int(vals[np.argmin(cnt)])
    gamelib.font_png([tiles[0x100 + i] for i in range(48)], os.path.join(theme, "assets", "font.png"), plane=plane)
