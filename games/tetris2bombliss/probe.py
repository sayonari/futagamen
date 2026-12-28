"""解析用の共通部品：状態の読み込み，画面の一覧画像づくり．  python3 games/tetris2bombliss/probe.py で CHR の一覧を .cache/tetris/chr.png に出す"""
import os, pickle, sys
import numpy as np
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, "tools"))
from nesrun import Nes
import gamelib
C = os.path.join(ROOT, ".cache", "tetris2bombliss")


def boot(state="ta"):
    nes = Nes(game="tetris2bombliss")
    nes.load_state(pickle.load(open(os.path.join(C, state + ".st"), "rb"))); nes.run(1)
    return nes


def montage(frames, path, cols=6, crop=None):
    if crop: frames = [f[crop[1]:crop[3], crop[0]:crop[2]] for f in frames]
    h, w = frames[0].shape[:2]; rows = (len(frames) + cols - 1) // cols
    sheet = np.zeros((rows * h, cols * w, 3), np.uint8)
    for i, f in enumerate(frames):
        r, c = divmod(i, cols); sheet[r*h:(r+1)*h, c*w:(c+1)*w] = f
    Image.fromarray(sheet).save(os.path.join(C, path))


if __name__ == "__main__":
    g = gamelib.game("tetris2bombliss"); t = gamelib.chr_tiles(gamelib.rom_bytes(g))
    a = np.zeros((len(t) // 16 * 9, 16 * 9), np.uint8)
    for i, x in enumerate(t):
        r, c = divmod(i, 16); a[r*9:r*9+8, c*9:c*9+8] = x * 85
    Image.fromarray(a).resize((a.shape[1] * 2, a.shape[0] * 2), Image.NEAREST).save(os.path.join(C, "chr.png")); print(len(t))
