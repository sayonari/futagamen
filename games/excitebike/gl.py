"""解析・撮影で共通に使う部品（エミュレータの起動，操作列の実行，状態の保存，画面の一覧画像）．"""
import os, pickle, sys
import numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
GID = os.path.basename(HERE)
CACHE = os.path.join(ROOT, ".cache", GID)
sys.path.insert(0, os.path.join(ROOT, "tools"))
from nesrun import Nes


class G:
    def __init__(s):
        os.makedirs(os.path.join(CACHE, "shots"), exist_ok=True)
        s.n = Nes(game=GID); s.fr = []

    def seq(s, script, shot=False):
        """"start:5 w:60 a+right:10" のような操作列を実行する（w は待ち）"""
        n = s.n
        for step in script.split():
            name, k = step.split(":"); k = int(k)
            if name == "w": n.run(k)
            else: n.hold(*name.split("+")); n.run(k); n.pad = 0; n.run(2)
            if shot: s.fr.append(n.frame.copy())

    def snap(s): s.fr.append(s.n.frame.copy())

    def mont(s, name, cols=6, scale=1):
        fr = s.fr; s.fr = []
        if not fr: return
        rows = (len(fr) + cols - 1) // cols; sheet = np.zeros((rows * 240, cols * 256, 3), np.uint8)
        for i, f in enumerate(fr):
            r, c = divmod(i, cols); sheet[r * 240:(r + 1) * 240, c * 256:(c + 1) * 256] = f[:240, :256]
        im = Image.fromarray(sheet)
        if scale != 1: im = im.resize((int(im.width * scale), int(im.height * scale)), Image.NEAREST)
        im.save(os.path.join(CACHE, name))

    def save(s, name): pickle.dump(s.n.save_state(), open(os.path.join(CACHE, name + ".st"), "wb"))

    def load(s, name): s.n.load_state(pickle.load(open(os.path.join(CACHE, name + ".st"), "rb"))); s.n.run(1)

    def has(s, name): return os.path.exists(os.path.join(CACHE, name + ".st"))
