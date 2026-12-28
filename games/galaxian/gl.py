"""ギャラクシアン の解析の共通部品．"""
import os, pickle, sys
import numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, "tools"))
from nesrun import Nes
import gamelib
GID = os.path.basename(HERE)
C = os.path.join(ROOT, ".cache", GID); os.makedirs(os.path.join(C, "shots"), exist_ok=True)


def boot(wait=300):
    """タイトルで START → 1面の開始直後（自機が動かせる）"""
    nes = Nes(game=GID); nes.run(300); nes.press("start", 5, 10); nes.run(wait)
    return nes


def save(nes, name): pickle.dump(nes.save_state(), open(os.path.join(C, name + ".st"), "wb"))
def load(nes, name): nes.load_state(pickle.load(open(os.path.join(C, name + ".st"), "rb"))); nes.run(1)


def montage(frames, path, cols=4):
    rows = (len(frames) + cols - 1) // cols
    sheet = np.zeros((rows * 240, cols * 256, 3), np.uint8)
    for i, f in enumerate(frames):
        r, c = divmod(i, cols); sheet[r*240:(r+1)*240, c*256:(c+1)*256] = f
    Image.fromarray(sheet).save(os.path.join(C, path))


def diff(a, b, lo=0, hi=0x800):
    return [(i, int(a[i]), int(b[i])) for i in range(lo, hi) if a[i] != b[i]]


def fmt(d): return " ".join("%03X:%02X>%02X" % x for x in d)
