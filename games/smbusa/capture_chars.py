"""4人の立ち絵（16×32）を，実際にそのキャラクターで 1-1 を始めた画面から切り出す．
出力: .cache/smbusa/chars.png（$008F の番号順＝マリオ・ピーチ・キノピオ・ルイージ．地の黒は透明）．ROM 由来の絵なので git には入れない．
  python3 games/smbusa/capture_chars.py"""
import os, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from usa import boot, choose, CACHE, SH

if __name__ == "__main__":
    nes = boot(); S = nes.save_state(); out = np.zeros((32, 64, 4), np.uint8)
    for n in range(4):
        nes.load_state(S); choose(nes, n); nes.run(200)
        c = int(nes.ram[0x8F]); f = nes.frame
        ys, xs = np.nonzero(f[150:192, 100:150].sum(2) > 0)          # 足場の上に立っているキャラクターだけが写る範囲
        x0 = 100 + xs.min(); y1 = 150 + ys.max() + 1
        tile = f[y1 - 32:y1, x0:x0 + 16]
        out[:, c * 16:c * 16 + 16, :3] = tile; out[:, c * 16:c * 16 + 16, 3] = (tile.sum(2) > 0) * 255
        print("選択", n, "→ $8F =", c)
    Image.fromarray(out).save(os.path.join(CACHE, "chars.png"))
    Image.fromarray(out).resize((256, 128), Image.NEAREST).save(os.path.join(SH, "chars_x4.png"))
