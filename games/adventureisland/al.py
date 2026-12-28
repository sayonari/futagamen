"""高橋名人の冒険島の解析・撮影スクリプトの共通部品．"""
import os, pickle, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT

GID = "adventureisland"
C = os.path.join(ROOT, ".cache", GID)
os.makedirs(C, exist_ok=True)


def montage(frames, cols=4, path=None):
    h, w = frames[0].shape[:2]
    rows = (len(frames) + cols - 1) // cols
    sheet = np.zeros((rows * h, cols * w, 3), np.uint8)
    for i, f in enumerate(frames):
        r, c = divmod(i, cols); sheet[r * h:(r + 1) * h, c * w:(c + 1) * w] = f
    im = Image.fromarray(sheet)
    if path: im.save(os.path.join(C, path))
    return im


def diff(a, b, skip=()):
    return [(i, int(a[i]), int(b[i])) for i in range(0x800) if a[i] != b[i] and i not in skip]


def save(nes, name): pickle.dump(nes.save_state(), open(os.path.join(C, name + ".st"), "wb"))


def load(nes, name): nes.load_state(pickle.load(open(os.path.join(C, name + ".st"), "rb"))); nes.run(1)
