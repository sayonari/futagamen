"""確認用：戦闘中の味方の状態バイト（$0601）のビットごとに 1 ターン進め，出てくる文を並べて撮る → .cache/mother/shots/status_bits.png"""
import os, pickle, sys
sys.path.insert(0, "tools")
from nesrun import Nes
import numpy as np
from PIL import Image
C = ".cache/mother"
nes = Nes(game="mother"); st = pickle.load(open(os.path.join(C, "bt0.st"), "rb")); rows = []
for k in range(8):
    nes.load_state(st); nes.run(1); nes.poke(0x601, 1 << k); fr = []
    nes.press("a", 10, 40); nes.press("a", 10, 30)
    for i in range(5):
        nes.run(70); fr.append(nes.frame[8:88].copy()); nes.poke(0x601, 1 << k) if i < 1 else None
    rows.append(np.hstack(fr))
os.makedirs(os.path.join(C, "shots"), exist_ok=True)
Image.fromarray(np.vstack(rows)).save(os.path.join(C, "shots", "status_bits.png"))
