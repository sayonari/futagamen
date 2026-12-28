"""パロディウスだ！の解析の共通部品．"""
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


def boot(char=0, manual=True, wait=420):
    """タイトルで START → キャラ（0 ビックバイパー，1 タコ，2 ツインビー，3 ペン太郎）→ MANUAL → EASY → 1 面の開始直後"""
    nes = Nes(game=GID); nes.run(200); nes.press("start", 5, 200)
    for i in range(char): nes.press("down", 5, 20)
    nes.press("a", 5, 200)
    if manual: nes.press("right", 5, 30)
    nes.press("a", 5, 100); nes.press("a", 5, wait)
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
