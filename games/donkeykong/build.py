"""素材：フォント（数字と英大文字）．背景用パターン表（CHR の後半）の先頭 36 枚が 0〜9，A〜Z の順に並んでいる．"""
import os
import gamelib


def build(g, theme, rom):
    tiles = gamelib.chr_tiles(rom)
    gamelib.font_png([tiles[0x100 + i] for i in range(36)], os.path.join(theme, "assets", "font.png"))
