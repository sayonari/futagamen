"""解析・撮影スクリプトの共通部品（bomberman2）．"""
import os, pickle, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT

GID = "bomberman2"
C = os.path.join(ROOT, ".cache", GID)
os.makedirs(os.path.join(C, "shots"), exist_ok=True)
_nes = None


def nes():
    global _nes
    if _nes is None:
        _nes = Nes(game=GID)
    return _nes


def save(n, name):
    pickle.dump(n.save_state(), open(os.path.join(C, name + ".st"), "wb"))


def load(name, n=None):
    n = n or nes()
    if n.frames == 0: n.run(5)
    n.load_state(pickle.load(open(os.path.join(C, name + ".st"), "rb"))); n.run(1)
    return n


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


def values(n):
    import gamelib
    g = gamelib.game(GID); ram = n.ram
    return gamelib.decode(gamelib.points(g), lambda a, s: ram[a:a + s].tobytes())
