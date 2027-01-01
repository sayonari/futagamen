"""場面づくり：電源 → 題名（title.st）→ ゲーム自身の面えらびと同じ変数を使って，6 つの面のはじめ（st1〜st6.st）と，面の半ば・ボスの前（ck1〜ck6.st）を作る．  python3 games/contraspirits/states.py
  from states import *; n = boot(); get(n, "st2")      w(n, 番地)＝16 ビットで読む  pw(n, 番地, 値)＝16 ビットで書く  god(n)＝やられない（試験用）"""
import os, pickle, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
for p in (HERE, os.path.join(ROOT, "tools")):
    if p not in sys.path: sys.path.insert(0, p)
import gamelib
G = gamelib.game("contraspirits"); W = 0x7E0000


def w(n, a): b = n.peek(W + a, 2); return int(b[0]) | int(b[1]) << 8
def pw(n, a, v): n.poke(W + a, v & 255); n.poke(W + a + 1, v >> 8 & 255)
def path(name): return os.path.join(G["cache"], name + ".st")
def put(n, name): pickle.dump(n.save_state(), open(path(name), "wb"))
def get(n, name):
    if not n.frames: n.run(3)
    n.load_state(pickle.load(open(path(name), "rb"))); n.run(1)


def boot(n=None):
    from nesrun import Nes
    n = n or Nes(game="contraspirits")
    if not n.frames: n.run(3)
    if os.path.exists(path("title")): get(n, "title"); return n
    k = 0
    while w(n, 0x32) != 3 and k < 60: n.press("start", 4, 56); k += 1
    n.run(60); assert w(n, 0x32) == 3, w(n, 0x32); put(n, "title"); return n


def start(n, stage, ck=0, level=None, wait=400):
    """題名から，面 stage（1〜6）．ck＝1 で半ば（2・5 面はボス）から"""
    get(n, "title")
    if level is not None: pw(n, 0x1E3E, level)
    n.press("start", 4, 0); k = 0
    while w(n, 0x32) not in (7, 8) and k < 600: n.run(1); k += 1
    pw(n, 0x86, stage); pw(n, 0x1E40, ck); k = 0
    while w(n, 0x32) != 9 and k < 1500: n.run(1); k += 1
    n.run(wait); return w(n, 0x32)


def god(n): pw(n, 0x1F88, 0x100); pw(n, 0x1F8A, 5)


if __name__ == "__main__":
    from PIL import Image; import numpy as np
    n = boot(); ims = []
    for ck in (0, 1):
        for s in range(1, 7):
            m = start(n, s, ck); put(n, ("ck" if ck else "st") + str(s)); ims.append(n.frame.copy()); print(ck, s, "mode", m, "stage", w(n, 0x86), "state", w(n, 0x1C00), "lives", w(n, 0x1F8A), n.frame.shape); sys.stdout.flush()
    Image.fromarray(np.vstack([np.hstack([i[:224, :256] for i in ims[k:k + 6]]) for k in (0, 6)])).save(os.path.join(G["cache"], "a.png"))
