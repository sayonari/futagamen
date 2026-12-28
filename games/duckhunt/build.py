"""素材：フォント（数字と英大文字．J・Q は無い）．CHR の後半 $100〜$123．字は色 2，地は色 1．"""
import os
import gamelib


def build(g, theme, rom):
    tiles = gamelib.chr_tiles(rom)
    gamelib.font_png([tiles[0x100 + i] for i in range(16)], os.path.join(theme, "assets", "font.png"), plane=2)
