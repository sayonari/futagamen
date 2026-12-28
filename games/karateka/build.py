"""素材：フォント（数字と英大文字）．CHR の前半 $30〜$5F に文字コード順で並んでいる．"""
import os
import gamelib


def build(g, theme, rom):
    tiles = gamelib.chr_tiles(rom)
    gamelib.font_png([tiles[0x30 + i] for i in range(48)], os.path.join(theme, "assets", "font.png"))
