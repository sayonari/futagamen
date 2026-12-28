"""忍者龍剣伝の素材：フォント（数字・英大文字．CHR-ROM の 4096 番タイルから）と忍術の絵（ゲーム画面から切り出したもの）．
先に python3 games/ninjaryu1/capture_items.py で .cache/ninjaryu1/items.png を作っておく．"""
import os, shutil
import numpy as np
import gamelib

FONT = 4096      # 数字 0〜9 が +0，「-」が +$18，英大文字 A〜Z が +$A0，「.」が +$BA（どれも色番号 2 が字の形）


def build(g, theme, rom):
    t = gamelib.chr_tiles(rom); blank = np.zeros((8, 8), np.uint8)
    row0 = [t[FONT + i] for i in range(10)] + [t[FONT + 0x18], t[FONT + 0xBA]] + [blank] * 4
    gamelib.font_png(row0 + [t[FONT + 0xA0 + i] for i in range(26)], os.path.join(theme, "assets", "font.png"), plane=2)
    src = os.path.join(g["cache"], "items.png")
    assert os.path.exists(src), "素材がありません．python3 games/%s/capture_items.py を実行してください" % g["id"]
    shutil.copy(src, os.path.join(theme, "assets", "items.png"))
