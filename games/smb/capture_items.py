"""アイテム（キノコ・フラワー・スター・1UP）の絵をゲーム画面から切り出す → .cache/smb/items.png（16x16 を横に4つ，背景は透明）"""
import os, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT

nes = Nes(game="smb"); nes.run(60); nes.press("start", 5, 10); nes.run(200)
S = nes.save_state(); out = np.zeros((16, 64, 4), np.uint8)
for t in range(4):
    nes.load_state(S); nes.run(1)
    for a, v in [(0x1B, 0x2E), (0x39, t), (0x73, 0), (0x8C, 0x90), (0xBB, 1), (0xD4, 0x50), (0x23, 0x80), (0x49F, 3), (0x3CA, 0), (0x5D, 0), (0xA5, 0), (0x4B, 1), (0x14, 1)]:
        nes.poke(a, v)
    for _ in range(3):
        nes.poke(0xD4, 0x50); nes.poke(0xA5, 0); nes.run(1)
    f = nes.frame; sky = f[40, 5]
    box = f[0x48:0x70, 0x88:0xA8]; m = (box != sky).any(-1)
    ys, xs = np.where(m); y0, x0 = ys.min(), xs.min()
    crop = box[y0:y0 + 16, x0:x0 + 16]; mm = m[y0:y0 + 16, x0:x0 + 16]
    out[:crop.shape[0], t * 16:t * 16 + crop.shape[1], :3] = crop
    out[:crop.shape[0], t * 16:t * 16 + crop.shape[1], 3] = mm * 255
    print(t, crop.shape, mm.sum())
Image.fromarray(out).save(os.path.join(ROOT, ".cache", "smb", "items.png"))
Image.fromarray(out).resize((256, 64), Image.NEAREST).save(os.path.join(ROOT, ".cache", "smb", "items_big.png"))
