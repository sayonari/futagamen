"""ヨッシーのクッキーの素材：フォント（数字・英字）．CHR の $910〜$919（数字）と $920〜$939（A〜Z）．字は値 1．種類の記号は下画面側の自作の絵．"""
import os
import gamelib


def build(g, theme, rom):
    tiles = gamelib.chr_tiles(rom)
    gamelib.font_png([tiles[0x910 + i] for i in range(10)] + [tiles[0x920 + i] for i in range(26)], os.path.join(theme, "assets", "font.png"), plane=1)
