"""テトリスフラッシュの素材：フォント（数字・英字）．CHR の 4 番目の 256 枚の $10〜$33（字は値 0，地は値 3）．ブロックの絵は下画面側で描く．"""
import os
import gamelib


def build(g, theme, rom):
    tiles = gamelib.chr_tiles(rom)
    gamelib.font_png([tiles[0x310 + i] for i in range(36)], os.path.join(theme, "assets", "font.png"), plane=0)
