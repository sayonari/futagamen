"""忍者龍剣伝III 黄泉の方船の解析・撮影スクリプトの共通部品．"""
import os, pickle, sys
import numpy as np
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, "tools"))
from nesrun import Nes
GID = "ninjaryu3"
C = os.path.join(ROOT, ".cache", GID)
os.makedirs(os.path.join(C, "shots"), exist_ok=True)
_NES = None


def nes_at(name=None):
    """エミュレータは1プロセスに1つだけ．状態（.cache/ninjaryu3/<名前>.st）の読み込みで場面を切り替える"""
    global _NES
    if _NES is None:
        _NES = Nes(game=GID); _NES.run(5)
    nes = _NES; nes.pad = 0
    if name:
        nes.load_state(pickle.load(open(os.path.join(C, name + ".st"), "rb"))); nes.run(1)
    return nes


def save(nes, name):
    pickle.dump(nes.save_state(), open(os.path.join(C, name + ".st"), "wb"))


def sheet(frames, path, cols=4):
    rows = (len(frames) + cols - 1) // cols
    a = np.zeros((rows * 240, cols * 256, 3), np.uint8)
    for i, f in enumerate(frames):
        r, c = divmod(i, cols); a[r * 240:(r + 1) * 240, c * 256:(c + 1) * 256] = f
    Image.fromarray(a).save(os.path.join(C, path))


def diff(a, b, lo=0, hi=0x800):
    return ["%03X:%02X>%02X" % (i, a[i], b[i]) for i in range(lo, hi) if a[i] != b[i]]
