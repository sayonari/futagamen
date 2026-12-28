"""解析用の部品：状態の読み書きと，値を書いて画面を撮る．"""
import os, pickle, sys
sys.path.insert(0, "tools")
from nesrun import Nes
import numpy as np
from PIL import Image
C = ".cache/faxanadu"
def load(nes, name): nes.load_state(pickle.load(open(os.path.join(C, name + ".st"), "rb"))); nes.run(1)
def save(nes, name): pickle.dump(nes.save_state(), open(os.path.join(C, name + ".st"), "wb"))
def row(r, a, n=16): return "%04X: %s" % (a, r[a:a + n].tobytes().hex(" "))
