"""ドルアーガの塔の素材：フォント（数字・英字．背景タイル $60〜 のビット面0だけ．ビット面1には別の絵が重ねてある）と，60階ぶんの宝の絵（16×16 を 10 列）．どちらも手元の ROM の CHR から作る．
宝の絵は PRG 内の2つの表を使う：
  $94F9+階-1 … 宝の絵の先頭タイル番号（背景用パターン表．左上・左下・右上・右下の4枚が連番）．0 は宝箱なし
  $95F9+階-1 … その絵に使う背景パレットの番号（0〜3）
色はゲーム中の背景パレット（PRG $971C の16バイト）を，エミュレータの画面から拾った RGB に直したもの．"""
import os
import numpy as np
from PIL import Image
import gamelib

# ファミコンの色番号 → RGB（Mesen の画面から実測．NOTES.md「宝の絵」）
RGB = {0x0F: (0, 0, 0), 0x30: (255, 254, 255), 0x06: (108, 6, 0), 0x00: (102, 102, 102),
       0x16: (181, 49, 32), 0x08: (51, 53, 0), 0x28: (234, 158, 34),
       0x12: (66, 64, 255)}   # 0x12（青）だけは画面で拾えておらず，Mesen の標準パレットの値


def build(g, theme, rom):
    prg = gamelib.prg(rom); tiles = gamelib.chr_tiles(rom)
    bg = tiles[256:]
    gamelib.font_png([bg[0x60 + i] & 1 for i in range(48)], os.path.join(theme, "assets", "font.png"))
    base = prg[0x14F9:0x14F9 + 60]; pal_no = prg[0x15F9:0x15F9 + 60]; pal = prg[0x171C:0x171C + 16]
    sheet = np.zeros((6 * 16, 10 * 16, 4), np.uint8)
    for f in range(1, 61):
        t = base[f - 1]
        if not t: continue
        p = [RGB.get(pal[pal_no[f - 1] * 4 + k], (255, 0, 255)) for k in range(4)]
        y0 = (f - 1) // 10 * 16; x0 = (f - 1) % 10 * 16
        for k in range(4):
            tile = bg[t + k]; yy = y0 + (k % 2) * 8; xx = x0 + (k // 2) * 8
            for v in (1, 2, 3):
                m = tile == v
                sheet[yy:yy + 8, xx:xx + 8][m] = p[v] + (255,)
    Image.fromarray(sheet).save(os.path.join(theme, "assets", "items.png"), optimize=True)
