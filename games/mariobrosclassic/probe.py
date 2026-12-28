"""マリオブラザーズ クラシック（欧州版）：games/mariobros と同じ番地が使えるかを実測で確かめる．
  python3 games/mariobrosclassic/probe.py   →  .cache/mariobrosclassic/tour.png と表，確認用の場面 play.st，ph3.st など
敵のスロット（$340〜）の先頭バイトを 0 にすると，そのフェーズはクリア扱いになって次へ進む（確認用の近道）．"""
import os, pickle, sys
import numpy as np
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, "tools"))
from nesrun import Nes
GID = "mariobrosclassic"; C = os.path.join(ROOT, ".cache", GID)
def st(r): return "attract=%d phase=%d alive=%d lives=%d pow=%d score=%02X%02X%02X" % (r[0x30], r[0x41], r[0x43], r[0x48], r[0x70], r[0x95], r[0x96], r[0x97])
nes = Nes(game=GID); F = []
for k in range(5): nes.run(300); print("タイトル／デモ", st(nes.ram))
nes.press("start", 5, 60); nes.press("start", 5, 200)
for k in range(1500):                      # はじめに敵の説明の場面（フェーズ 0）が入る．フェーズ 1 が始まるまで待つ
    nes.run(1)
    if k % 240 == 0: print("開始後", k, st(nes.ram))
    if nes.ram[0x41] == 1: break
nes.run(90); print("フェーズ 1 開始", st(nes.ram))
pickle.dump(nes.save_state(), open(os.path.join(C, "play.st"), "wb")); F.append(nes.frame.copy())
# POW を下から叩く：POW の真下へ歩いてジャンプ
s0 = nes.save_state()
for x in range(0, 200, 4):
    nes.load_state(s0); nes.hold("right"); nes.run(x); nes.pad = 0; nes.run(12); nes.press("a", 20, 60)
    if nes.ram[0x70] != 3: print("POW を叩いた（右へ %d コマ）" % x, st(nes.ram)); nes.run(120); print("  その後", st(nes.ram)); F.append(nes.frame.copy()); pickle.dump(nes.save_state(), open(os.path.join(C, "pow.st"), "wb")); break
# 放置してやられる
nes.load_state(s0); lv = int(nes.ram[0x48])
for f in range(6000):
    nes.run(1); r = nes.ram
    if r[0x48] != lv: print("コマ", f, "残り人数が変わった", st(r)); lv = int(r[0x48]); F.append(nes.frame.copy())
    if r[0x30] == 1: print("コマ", f, "タイトルへ戻った", st(r)); break
# フェーズを順に進める
nes.load_state(s0); nes.run(2)
for ph in range(1, 11):
    seen = {}
    for k in range(6):
        nes.run(150); nes.poke(0x48, 2); r = nes.ram          # 確認の間は残り人数を保つ
        for s in range(2, 12):
            b = 0x300 + s * 0x20
            if r[b]: seen[r[b + 0x0F]] = s
    F.append(nes.frame.copy())
    print(st(r), "bonus=%s 敵の番号:" % list(r[0x4B0:0x4B7]), sorted("%02X" % k for k in seen))
    if r[0x41] in (3, 4, 6): pickle.dump(nes.save_state(), open(os.path.join(C, "ph%d.st" % r[0x41]), "wb"))
    for s in range(2, 12): nes.poke(0x300 + s * 0x20, 0)
    for k in range(14):
        nes.run(30)
        if k == 6: F.append(nes.frame.copy())
n = len(F); cols = 6; sh = np.zeros(((n + cols - 1) // cols * 240, cols * 256, 3), np.uint8)
for i, f in enumerate(F): sh[(i // cols) * 240:(i // cols + 1) * 240, (i % cols) * 256:(i % cols + 1) * 256] = f
Image.fromarray(sh).save(os.path.join(C, "tour.png"))
