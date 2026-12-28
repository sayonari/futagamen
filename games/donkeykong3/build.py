"""素材：フォント．手元の ROM の CHR から，下画面で使う字（theme/app.js の font.rows の並び）だけを取り出す．"""
import os
import gamelib

TILES = list(range(0x100, 0x110))


def build(g, theme, rom):
    tiles = gamelib.chr_tiles(rom)
    gamelib.font_png([tiles[i] for i in TILES], os.path.join(theme, "assets", "font.png"))
