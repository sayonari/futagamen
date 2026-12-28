"""番地さがし用の共通部品（このフォルダ名のゲームを動かす）．
  from rp import *;  nes = boot("s0")（.cache/<id>/s0.st から．名前なしなら電源投入から）"""
import os, pickle, sys
import numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); GID = os.path.basename(HERE)
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, "tools"))
from nesrun import Nes
C = os.path.join(ROOT, ".cache", GID); os.makedirs(C, exist_ok=True)
def save(nes, n): pickle.dump(nes.save_state(), open(os.path.join(C, n + ".st"), "wb"))
def load(nes, n): nes.load_state(pickle.load(open(os.path.join(C, n + ".st"), "rb"))); nes.run(1)
def boot(state=None):
    nes = Nes(game=GID); nes.run(3)
    if state: load(nes, state)
    return nes
def ram(nes): return nes.ram.astype(int)
def hexdump(r, a, n):
    for i in range(a, a + n, 16): print("%04X " % i + " ".join("%02X" % x for x in r[i:i + 16]))
def sheet(F, path, cols=6):
    n = len(F); sh = np.zeros(((n + cols - 1) // cols * 240, cols * 256, 3), np.uint8)
    for i, f in enumerate(F): sh[(i // cols) * 240:(i // cols + 1) * 240, (i % cols) * 256:(i % cols + 1) * 256] = f
    Image.fromarray(sh).save(os.path.join(C, path))
def diff(a, b, lo=0, hi=0x800): return [("%04X" % i, a[i], b[i]) for i in range(lo, hi) if a[i] != b[i]]
def find(snaps, vals):
    """各時点の値が vals と一致する番地"""
    return ["%04X" % a for a in range(0x800) if [s[a] for s in snaps] == list(vals)]
