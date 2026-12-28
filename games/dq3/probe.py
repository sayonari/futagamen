"""解析用の小道具：状態を読み込み，操作列を実行し，状態・RAM・SRAM を保存する．
使い方: python3 games/dq3/probe.py <読み込む状態|-> "<操作列>" [保存する状態] [画像名]
操作列は tools/explore.py と同じ（a:5 w:60 …）．RAM は .cache/dq3/<保存名>.ram.npy，SRAM は .sram.npy"""
import os, pickle, sys
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT
from PIL import Image
C = os.path.join(ROOT, ".cache", "dq3")


def load(nes, name):
    nes.load_state(pickle.load(open(os.path.join(C, name + ".st"), "rb"))); nes.run(1)


def save(nes, name):
    pickle.dump(nes.save_state(), open(os.path.join(C, name + ".st"), "wb"))
    np.save(os.path.join(C, name + ".ram.npy"), nes.ram); np.save(os.path.join(C, name + ".sram.npy"), nes.sram)


def keys(nes, script, frames=None):
    for step in script.split():
        q = step.endswith("!"); step = step.rstrip("!")
        name, n = step.split(":"); n = int(n)
        if name == "w": nes.run(n)
        else: nes.hold(*name.split("+")); nes.run(n); nes.pad = 0; nes.run(2)
        if frames is not None and not q: frames.append(nes.frame.copy())


def montage(frames, cols=6):
    rows = (len(frames) + cols - 1) // cols
    sheet = np.zeros((rows * 240, cols * 256, 3), np.uint8)
    for i, f in enumerate(frames):
        r, c = divmod(i, cols); sheet[r * 240:(r + 1) * 240, c * 256:(c + 1) * 256] = f
    return Image.fromarray(sheet)


if __name__ == "__main__":
    a = sys.argv[1:]
    nes = Nes(game="dq3")
    if a[0] != "-": load(nes, a[0])
    fr = []; keys(nes, a[1], fr)
    if len(a) > 2 and a[2] != "-": save(nes, a[2])
    if len(a) > 3 and fr: montage(fr[-12:]).save(os.path.join(C, a[3]))
    print("f=", nes.frames, "ram", len(nes.ram), "sram", len(nes.sram))
