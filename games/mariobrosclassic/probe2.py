"""ボーナス面（TEST YOUR SKILL）の番地を実測する．ph3.st（フェーズ 3）から近道でフェーズ 4 に入り，$4B0〜 の動きと画面を見比べる"""
import os, pickle, sys
import numpy as np
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, "tools"))
from nesrun import Nes
GID = "mariobrosclassic"; C = os.path.join(ROOT, ".cache", GID)
nes = Nes(game=GID); nes.load_state(pickle.load(open(os.path.join(C, "ph3.st"), "rb"))); nes.run(2)
for s in range(2, 12): nes.poke(0x300 + s * 0x20, 0)
for f in range(900):
    nes.run(1)
    if nes.ram[0x41] == 4: break
F = []; prev = nes.ram.astype(int); r0 = prev
pickle.dump(nes.save_state(), open(os.path.join(C, "bonus0.st"), "wb"))
for k in range(16):
    nes.hold(*(["right"] if k % 4 < 2 else ["left"]) + (["a"] if True else [])); nes.run(60); r = nes.ram.astype(int)
    coins = sum(1 for s in range(2, 12) if r[0x300 + s * 0x20] and r[0x300 + s * 0x20 + 0x0F] == 0xF0)
    print(k, "4B0..:", " ".join("%02X" % x for x in r[0x4B0:0x4C0]), "コインのスロット", coins, "score %02X%02X%02X" % tuple(r[0x95:0x98]), "phase", r[0x41])
    if k in (1, 4, 8, 12, 15): F.append(nes.frame.copy())
    if k == 4: pickle.dump(nes.save_state(), open(os.path.join(C, "bonus1.st"), "wb"))
nes.pad = 0
Image.fromarray(np.hstack(F)).save(os.path.join(C, "bonus.png"))
