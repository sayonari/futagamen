"""グラディウスの素材：フォント（数字と，CHR にある英字だけ），ゲージの見出し（SPEEDUP〜OPTION の絵）．どちらも手元の ROM の CHR から作る．"""
import os
import numpy as np
from PIL import Image
import gamelib

FONT = list(range(1584, 1594)) + list(range(1537, 1554)) + [1564, 1565, 1567]     # 0-9, GAMEOVRLYSCTDKNHI, U W X
FONT_US = list(range(560, 570)) + FONT[10:]       # 米国版は数字だけ別の場所
LABEL0 = 521        # ゲージの見出し：4 枚×6 個（SPEEDUP MISSILE DOUBLE LASER OPTION 空）


def build(g, theme, rom):
    tiles = gamelib.chr_tiles(rom)
    gamelib.font_png([tiles[i] for i in (FONT_US if g.get("tag") == "us" else FONT)], os.path.join(theme, "assets", "font.png"))
    # 見出し：字の部分（値 3）だけを白にした透過 PNG（色は下画面側で付ける）
    a = np.zeros((8, 32 * 6, 4), np.uint8)
    for k in range(24):
        t = tiles[LABEL0 + k]
        a[:, k * 8:k * 8 + 8][t == 3] = 255
    Image.fromarray(a).save(os.path.join(theme, "assets", "labels.png"))
    # 面の長さの表（PRG $98C0 から 7 個．$3F がこの値になると面クリア）
    prg = gamelib.prg(rom); top = 0x18FD if g.get("tag") == "us" else 0x18C0
    assert max(prg[top:top + 7]) == 14, "面の長さの表が想定の場所にない"
    with open(os.path.join(theme, "assets", "romdata.js"), "w") as f:
        f.write("window.GR_ROM={len:%s};" % list(prg[top:top + 7]))
