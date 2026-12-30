"""星のカービィ 夢の泉の物語の素材：フォント（数字・英字・かな．CHR-ROM から）と能力カードの絵．
先に python3 games/kirby/capture_states.py と games/kirby/capture_cards.py で .cache/kirby/cards.png を作っておく．"""
import os
import numpy as np
from PIL import Image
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
LO = KA + 64          # 米国版：かなの代わりに小文字・大文字・記号が並ぶ所（a＝LO）
ROWS_US = [[AL + 12 + i for i in range(10)] + [AL + 8, AL + 9, LO + 59, LO + 60, LO + 52, LO + 56], [AL + 22 + i for i in range(16)],      # 0123456789:×%?!-／A〜P
           [AL + 38 + i for i in range(10)] + [LO + 55, LO + 54, LO + 53, LO + 63], [LO + i for i in range(16)], [LO + 16 + i for i in range(10)]]      # Q〜Z.,'~／a〜p／q〜z

# 能力ごとのカードの色：(濃い，中間，明るい)．ゲームのカードは 1 色なので，下画面では能力らしい色に染める
HUE = [((110, 12, 8), (255, 96, 40), (255, 232, 150)), ((70, 70, 0), (232, 208, 24), (255, 255, 196)), ((20, 70, 40), (88, 200, 120), (230, 255, 220)), ((16, 40, 110), (90, 150, 255), (226, 244, 255)), ((120, 16, 0), (255, 128, 16), (255, 240, 120)),
       ((90, 0, 70), (255, 80, 170), (255, 224, 244)), ((90, 24, 90), (216, 120, 232), (255, 232, 255)), ((60, 40, 40), (190, 150, 130), (255, 240, 220)), ((90, 40, 8), (224, 144, 64), (255, 236, 190)), ((130, 20, 60), (255, 120, 150), (255, 236, 240)),
       ((30, 30, 100), (120, 130, 232), (224, 226, 255)), ((20, 80, 30), (110, 208, 80), (240, 255, 200)), ((0, 70, 120), (96, 208, 248), (232, 252, 255)), ((10, 50, 120), (110, 180, 255), (236, 248, 255)), ((0, 80, 80), (70, 216, 190), (226, 255, 244)),
       ((120, 70, 0), (255, 192, 40), (255, 250, 200)), ((60, 56, 64), (168, 160, 172), (240, 238, 240)), ((120, 30, 50), (255, 130, 110), (255, 238, 220)), ((40, 60, 90), (140, 180, 210), (236, 248, 255)), ((110, 0, 20), (240, 56, 56), (255, 224, 150)),
       ((90, 80, 0), (248, 224, 80), (255, 255, 230)), ((80, 50, 0), (208, 168, 80), (255, 244, 206)), ((20, 80, 60), (90, 190, 150), (228, 255, 236)), ((60, 20, 110), (170, 110, 248), (240, 228, 255)), ((40, 30, 110), (255, 200, 60), (255, 250, 210)),
       ((150, 30, 90), (255, 150, 190), (255, 238, 246))]


def paint_cards(src, dst):
    a = np.array(Image.open(src).convert("RGB")); lum = a.astype(int).sum(-1); lv = np.unique(lum); assert len(lv) <= 4, "カードの色の数が想定と違う"
    k = np.searchsorted(lv, lum) * 2 // max(1, len(lv) - 1); out = np.zeros_like(a)            # 暗い順に 0，1，2
    for i, h in enumerate(HUE): out[:, i * 32:i * 32 + 32] = np.array(h, np.uint8)[k[:, i * 32:i * 32 + 32]]
    Image.fromarray(out).save(dst, optimize=True)


def build(g, theme, rom):
    tiles = gamelib.chr_tiles(rom)
    rows = ROWS_US if g.get("tag") == "us" else ROWS; none = np.zeros((8, 8), np.uint8)
    glyphs = [(tiles[t] == 3).astype(np.uint8) if t is not None else none for row in rows for t in row + [None] * (16 - len(row))]      # 3 番の色が字
    assert glyphs[0].sum() > 10 and glyphs[16 * 3].sum() > 10, "フォントが想定の場所にない"
    gamelib.font_png(glyphs, os.path.join(theme, "assets", "font.png"))
    src = os.path.join(g["cache"], "cards.png")
    if not os.path.exists(src): raise SystemExit("先に games/kirby/capture_states.py と capture_cards.py を実行してください")
    paint_cards(src, os.path.join(theme, "assets", "cards.png"))
