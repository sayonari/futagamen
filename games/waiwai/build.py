"""コナミ ワイワイワールドの素材：フォント（カタカナ・数字．CHR-ROM から）と，顔・持ち物・ステージ選択の絵．
先に python3 games/waiwai/capture_states.py と games/waiwai/capture_assets.py で .cache/waiwai/ に絵を作っておく．"""
import os, shutil
import numpy as np
import gamelib

FONT = 4224          # CHR-ROM の中で「アイウエオ…」が並んでいる所（16 枚×6 段を使う）


def build(g, theme, rom):
    tiles = gamelib.chr_tiles(rom)
    glyphs = [(tiles[FONT + i] == 3).astype(np.uint8) for i in range(96)]      # 3 番の色が字
    assert glyphs[0].sum() > 10 and glyphs[56].sum() > 10, "フォントが想定の場所にない"
    gamelib.font_png(glyphs, os.path.join(theme, "assets", "font.png"))
    for f in ("faces.png", "icons.png", "stages.png"):
        src = os.path.join(g["cache"], f)
        if not os.path.exists(src): raise SystemExit("先に games/waiwai/capture_states.py と capture_assets.py を実行してください（%s が無い）" % f)
        shutil.copy(src, os.path.join(theme, "assets", f))
