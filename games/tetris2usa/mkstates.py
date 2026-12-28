"""北米版テトリス2：確認用の場面を作り，games/tetrisflash と同じ番地が同じ意味で動くかを実測する．
  python3 games/tetris2usa/mkstates.py  →  .cache/tetris2usa/r1med.st（ラウンド 1・MED の開始直後．A を押すと始まる），r4hi.st と表，menu.png"""
import os, pickle, sys
import numpy as np
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, "tools"))
from nesrun import Nes
C = os.path.join(ROOT, ".cache", "tetris2usa"); os.makedirs(C, exist_ok=True)
def st(r):
    r = r.astype(int); return "場面$4B=%d ラウンド$340=%d スピード$343=%d 残り$34E=%d 出た数$350=%d 得点=%d TOP=%d" % (r[0x4B], r[0x340], r[0x343], r[0x34E], r[0x350], r[0x46E] + r[0x46F] * 256 + r[0x470] * 65536, r[0x471] + r[0x472] * 256 + r[0x473] * 65536)
nes = Nes(game="tetris2usa"); F = []
def until(mode, key="start"):
    for _ in range(20):
        if nes.ram[0x4B] == mode: return
        nes.press(key, 5, 60)
    raise RuntimeError("場面 %d にならない" % mode)
nes.run(300); print("タイトル", st(nes.ram)); until(3); nes.run(60); print("メニュー", st(nes.ram)); s_menu = nes.save_state(); F.append(nes.frame.copy())
until(7); nes.run(120); print("開始直後（PUSH START）", st(nes.ram)); pickle.dump(nes.save_state(), open(os.path.join(C, "r1med.st"), "wb")); F.append(nes.frame.copy())
nes.press("a", 3, 40); nes.hold("down"); nes.run(400); nes.pad = 0; print("少し遊んだ後", st(nes.ram)); F.append(nes.frame.copy())
# メニューでスピードを HI，ラウンドを 4 にして始める
nes.load_state(s_menu); nes.run(2); nes.press("right", 4, 20); nes.press("down", 4, 20)
for _ in range(3): nes.press("right", 4, 20)
F.append(nes.frame.copy()); print("メニュー（右 1 回，下，右 3 回）", st(nes.ram))
until(7); nes.run(120); print("開始直後", st(nes.ram)); pickle.dump(nes.save_state(), open(os.path.join(C, "r4hi.st"), "wb")); F.append(nes.frame.copy())
nes.press("a", 3, 40); nes.run(200); F.append(nes.frame.copy()); print("始めた後", st(nes.ram))
Image.fromarray(np.hstack(F)).save(os.path.join(C, "menu.png"))
