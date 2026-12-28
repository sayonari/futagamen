"""星のカービィ 夢の泉の物語の素材：フォント（数字・英字・かな．CHR-ROM から）と能力カードの絵．
先に python3 games/kirby/capture_states.py と games/kirby/capture_cards.py で .cache/kirby/cards.png を作っておく．"""
import os, shutil
import numpy as np
import gamelib

AL = 4060 - 12        # 英数字の段（…:× と 0123 が並ぶ行）の先頭．0＝AL+12，A＝AL+22
KA = 13952            # かなの段の先頭（「 いうえお…」）．あ は KA+114 にある
ROWS = [
    [AL + 12 + i for i in range(10)] + [AL + 8, AL + 9, KA + 124, KA + 127, KA + 121, KA + 122],     # 0123456789:×％〜・…
    [AL + 22 + i for i in range(16)],                                                                # A〜P
    [AL + 38 + i for i in range(10)] + [KA + 48, KA + 63, KA + 125, KA + 126, KA + 115, KA + 116],    # Q〜Z ！？「」。、
    [KA + 114] + [KA + i for i in range(1, 16)],                                                     # あ〜た
    [KA + 16 + i for i in range(16)],                                                                # ち〜み
    [KA + 32 + i for i in range(16)],                                                                # む〜ん ゜゛
    [KA + 49 + i for i in range(14)] + [KA + 109, KA + 110],                                         # ーっゃゅょッャュョァィゥェォぁぃ
    [KA + 64 + i for i in range(16)],                                                                # ア〜タ
    [KA + 80 + i for i in range(16)],                                                                # チ〜ミ
    [KA + 96 + i for i in range(13)] + [KA + 111, KA + 112, KA + 113],                               # ム〜ロ ぅぇぉ
]


def build(g, theme, rom):
    tiles = gamelib.chr_tiles(rom)
    glyphs = [(tiles[t] == 3).astype(np.uint8) for row in ROWS for t in row]      # 3 番の色が字
    assert glyphs[0].sum() > 10 and glyphs[16 * 3].sum() > 10, "フォントが想定の場所にない"
    gamelib.font_png(glyphs, os.path.join(theme, "assets", "font.png"))
    src = os.path.join(g["cache"], "cards.png")
    if not os.path.exists(src): raise SystemExit("先に games/kirby/capture_states.py と capture_cards.py を実行してください")
    shutil.copy(src, os.path.join(theme, "assets", "cards.png"))
