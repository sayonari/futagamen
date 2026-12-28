"""マリオブラザーズ：フェーズを順に進めて，出てくる敵の番号（各スロット +$0F）と画面を見比べる（番地の実測用）．
敵のスロット（$340〜）の先頭バイトを 0 にすると，そのフェーズはクリア扱いになって次へ進む（確認用の近道）．
  python3 games/mariobros/probe.py   →  .cache/mariobros/tour.png と表"""
import os, pickle, sys
import numpy as np
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, "tools"))
from nesrun import Nes
C = os.path.join(ROOT, ".cache", "mariobros")
nes = Nes(game="mariobros")
nes.load_state(pickle.load(open(os.path.join(C, "play.st"), "rb"))); nes.run(2)
F = []
for ph in range(1, 11):
    seen = {}
    for k in range(6):
        nes.run(150); r = nes.ram
        for s in range(2, 12):
            b = 0x300 + s * 0x20
            if r[b]: seen[(r[b + 0x0F], r[b + 6])] = s
    F.append(nes.frame.copy())
    print("phase=%d lives=%d pow=%d 43-45=%s bonus=%s  (id,tile):" % (r[0x41], r[0x48], r[0x70], list(r[0x43:0x46]), list(r[0x4B0:0x4B7])), sorted("%02X/%02X" % k for k in seen))
    if ph in (3, 4, 6): pickle.dump(nes.save_state(), open(os.path.join(C, "ph%d.st" % r[0x41]), "wb"))
    for s in range(2, 12): nes.poke(0x300 + s * 0x20, 0)
    nes.run(420)
sh = np.zeros((480, 5 * 256, 3), np.uint8)
for i, f in enumerate(F): sh[(i // 5) * 240:(i // 5 + 1) * 240, (i % 5) * 256:(i % 5 + 1) * 256] = f
Image.fromarray(sh).save(os.path.join(C, "tour.png"))
