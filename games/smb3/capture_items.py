"""持ち物 13 種の絵（16×16）を，ゲームの持ち物欄を実際に開いて撮る．解析用に $7D80〜 へ品物を書いてから B で開く．
出力: .cache/smb3/items.png（横に 14 個．0 番は欄の地の色）．ROM 由来の絵なので git には入れない．
  python3 games/smb3/capture_items.py"""
import os, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from s3 import boot, wpoke, CACHE

if __name__ == "__main__":
    nes = boot(); S = nes.save_state()
    out = np.zeros((16, 14 * 16, 3), np.uint8)
    for n in range(1, 14):
        nes.load_state(S); wpoke(nes, 0x7D80, n)          # 先頭に置くとカーソルが当たって色つきで出る
        nes.run(5); nes.press("b", 5, 90)
        best = None
        for _ in range(40):                               # 点滅するので，色数のいちばん多いコマを使う
            nes.run(1); tile = nes.frame[200:216, 72:88]
            k = len(np.unique(tile.reshape(-1, 3), axis=0))
            if best is None or k > best[0]: best = (k, tile.copy())
        out[:, n * 16:(n + 1) * 16] = best[1]
        if n == 1: out[:, :16] = nes.frame[204, 60]       # 0 番＝欄の地の色
    Image.fromarray(out).save(os.path.join(CACHE, "items.png"))
    Image.fromarray(out).resize((14 * 48, 48), Image.NEAREST).save(os.path.join(CACHE, "shots", "items_x3.png"))
