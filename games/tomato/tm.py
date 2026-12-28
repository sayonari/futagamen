"""解析用の共通部品．  from このファイル import *
  nes … エミュレータ／load(名前)・save(名前) … .cache/<id>/名前.st／A(待ち, ボタン) … 押して待つ／hold(ボタン, コマ数)
  diff(a, b)・fmt() … RAM の差／snap()・sheet(名前) … 画面を並べて .cache/<id>/名前.png に"""
import os, pickle, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import numpy as np
from PIL import Image
from nesrun import Nes
import gamelib
GID = os.path.basename(HERE)
C = os.path.join(ROOT, ".cache", GID); os.makedirs(os.path.join(C, "shots"), exist_ok=True)
nes = Nes(game=GID)
frames = []

def load(name): nes.load_state(pickle.load(open(os.path.join(C, name + ".st"), "rb"))); nes.run(1)
def save(name): pickle.dump(nes.save_state(), open(os.path.join(C, name + ".st"), "wb"))
def snap(): frames.append(nes.frame.copy())
def A(wait=150, b="a"): nes.press(b, 5, wait)
def hold(b, n, after=12): nes.hold(b); nes.run(n); nes.pad = 0; nes.run(after)
def diff(a, b, lo=0, hi=0x800): return [(i, int(a[i]), int(b[i])) for i in range(lo, hi) if a[i] != b[i]]
def fmt(d): return " ".join("%03X:%02X>%02X" % x for x in d)
def stable(n=20):
    """(RAM, n コマずつ 2 回おいても変わらなかった番地の印)"""
    a = nes.ram; nes.run(n); b = nes.ram; nes.run(n); c = nes.ram
    return a, (a == b) & (b == c)
def sheet(name, cols=6, scale=1):
    rows = (len(frames) + cols - 1) // cols
    s = np.zeros((rows * 240, cols * 256, 3), np.uint8)
    for i, f in enumerate(frames):
        r, c = divmod(i, cols); s[r*240:(r+1)*240, c*256:(c+1)*256] = f
    p = os.path.join(C, name + ".png"); im = Image.fromarray(s)
    if scale != 1: im = im.resize((int(im.width * scale), int(im.height * scale)))
    im.save(p); frames.clear(); return p
def prg(): return gamelib.prg(gamelib.rom_bytes(gamelib.game(GID)))
