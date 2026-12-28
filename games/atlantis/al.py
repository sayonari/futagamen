"""アトランチスの謎の解析・撮影スクリプトの共通部品．"""
import os, pickle, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT

C = os.path.join(ROOT, ".cache", "atlantis")
os.makedirs(C, exist_ok=True)


def boot():
    """電源投入 → スタート → 1ST ZONE で操作できる状態"""
    nes = Nes(game="atlantis")
    nes.run(300); nes.press("start", 5, 60); nes.run(420)
    return nes


def start_state():
    p = os.path.join(C, "start.pkl")
    if os.path.exists(p):
        nes = Nes(game="atlantis"); nes.run(5)
        nes.load_state(pickle.load(open(p, "rb"))); nes.run(1)
    else:
        nes = boot(); pickle.dump(nes.save_state(), open(p, "wb"))
    return nes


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
