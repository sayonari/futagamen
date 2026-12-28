"""スーパーマリオUSA 解析用の共通部品．"""
import os, sys
import numpy as np
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, "tools"))
from nesrun import Nes
CACHE = os.path.join(ROOT, ".cache", "smbusa"); SH = os.path.join(CACHE, "shots"); os.makedirs(SH, exist_ok=True)


def boot():
    """キャラクター選択の画面まで進めた Nes を返す"""
    nes = Nes(game="smbusa"); nes.run(100); nes.press("start", 5, 180); return nes


def choose(nes, n):
    """選択画面で右へ n 回動かして決定し，コースが始まるまで待つ（並びは マリオ・ルイージ・キノピオ・ピーチ）"""
    for _ in range(n): nes.press("right", 5, 20)
    nes.press("a", 5, 480)


def sheet(frames, path, cols=6):
    rows = (len(frames) + cols - 1) // cols
    s = np.zeros((rows * 240, cols * 256, 3), np.uint8)
    for i, f in enumerate(frames):
        r, c = divmod(i, cols); s[r * 240:(r + 1) * 240, c * 256:(c + 1) * 256] = f
    Image.fromarray(s).save(path); return path
