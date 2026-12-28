"""CHR の一覧画像を作る（確認用）．python3 games/<id>/chrdump.py → .cache/<id>/chr.png（左＝前半，右＝後半．16 列）"""
import os, sys
import numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); GID = os.path.basename(HERE); ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import gamelib
g = gamelib.game(GID); t = gamelib.chr_tiles(gamelib.rom_bytes(g))
n = len(t); sheet = np.zeros((16 * 9, (n // 256) * 16 * 9), np.uint8)
for i in range(n):
    b, k = divmod(i, 256); r, c = divmod(k, 16)
    sheet[r * 9:r * 9 + 8, b * 144 + c * 9:b * 144 + c * 9 + 8] = t[i] * 85
Image.fromarray(sheet).resize((sheet.shape[1] * 3, sheet.shape[0] * 3), Image.NEAREST).save(os.path.join(g["cache"], "chr.png"))
print(n, "tiles")
