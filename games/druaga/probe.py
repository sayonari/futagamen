"""解析用の小道具．  from probe import *  （プロジェクトのルートで実行）"""
import os, pickle, sys
sys.path.insert(0, "tools")
import numpy as np
from PIL import Image
from nesrun import Nes
C = ".cache/druaga"

def boot(state=None):
    nes = Nes(game="druaga")
    if state:
        nes.load_state(pickle.load(open(os.path.join(C, state + ".st"), "rb"))); nes.run(1)
    return nes

def save(nes, name):
    pickle.dump(nes.save_state(), open(os.path.join(C, name + ".st"), "wb"))

def go(nes, btn, n):
    if btn: nes.hold(*btn.split("+"))
    nes.run(n); nes.pad = 0

def sheet(frames, path, cols=4):
    rows = (len(frames) + cols - 1) // cols
    s = np.zeros((rows * 240, cols * 256, 3), np.uint8)
    for i, f in enumerate(frames):
        r, c = divmod(i, cols); s[r*240:(r+1)*240, c*256:(c+1)*256] = f
    Image.fromarray(s).save(os.path.join(C, path))

def diff(a, b, lo=0, hi=2048, skip=()):
    for i in range(lo, hi):
        if a[i] != b[i] and i not in skip: print("%04X: %02X -> %02X" % (i, a[i], b[i]))
