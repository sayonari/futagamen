"""素材：フォント（数字と英大文字の一部）．背景用パターン表（CHR の後半）の先頭．字は色 1，地は色 3．B・K・Q・W・X などは無い．"""
import os
import gamelib


def build(g, theme, rom):
    tiles = gamelib.chr_tiles(rom)
    gamelib.font_png([tiles[0x100 + i] for i in range(48)], os.path.join(theme, "assets", "font.png"), plane=1)
