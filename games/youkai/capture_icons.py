"""持ち物の絵 12 個を，電源投入からゲームを動かして HUD から切り出す → .cache/youkai/icons.png（16×16 を横に 12 個．build.py が assets へ写す）
  python3 games/youkai/capture_icons.py
$03DF〜$03FF に 1 を書くと持ち物の欄に全部の絵が出る（item_scan.py で調べた）．並びは $03F1〜$03FC の順．"""
import os, sys
sys.path.insert(0, "tools")
from nesrun import Nes
import numpy as np
from PIL import Image
C = ".cache/youkai"; os.makedirs(C, exist_ok=True)
nes = Nes(game="youkai")
nes.run(400); nes.press("start", 10, 120); nes.press("start", 10, 110); nes.run(200)
for a in range(0x3DF, 0x400): nes.poke(a, 1)
for i in range(200): nes.poke(0x3C3, 16); nes.run(1)
f = nes.frame; cells = [(8 + 16 * i, 56) for i in range(7)] + [(8 + 16 * i, 72) for i in range(5)]
out = np.zeros((16, 16 * 12, 3), np.uint8)
for k, (x, y) in enumerate(cells): out[:, k * 16:k * 16 + 16] = f[y:y + 16, x:x + 16]
Image.fromarray(out).save(os.path.join(C, "icons.png")); Image.fromarray(out).resize((16 * 12 * 4, 64), Image.NEAREST).save(os.path.join(C, "icons_x4.png"))
