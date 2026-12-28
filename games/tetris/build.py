"""テトリスの素材：フォント（数字・英字・記号）．プレイ画面用の CHR バンク（後半）の先頭 3 段を使う．ブロックの絵は下画面側で描く．"""
import os
import gamelib


def build(g, theme, rom):
    tiles = gamelib.chr_tiles(rom)
    gamelib.font_png([tiles[0x300 + i] for i in range(48)], os.path.join(theme, "assets", "font.png"))
