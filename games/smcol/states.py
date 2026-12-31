"""スーパーマリオコレクションの確認用の状態を作る： python3 games/smcol/states.py
  .cache/smcol/ に p0（マリオ 1-1）p1（マリオ2 1-1）p2（USA 1-1）p3（マリオ3 の地図）p3l（マリオ3 1-1），m1_14・m1_22・m1_31・m2_14（題名画面で面の番号を書きかえて始めた所．下画面の中では使わない）"""
import os, pickle, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT
import gamelib, retro
C = os.path.join(ROOT, ".cache", "smcol"); os.makedirs(C, exist_ok=True); n = Nes(game="smcol"); rom = retro.rom_bytes(gamelib.game("smcol"))
def do(s):
    for p in s.split():
        k, v = p.split(":")
        if k == "w": n.run(int(v))
        else: n.hold(*k.split("+")); n.run(int(v)); n.pad = 0; n.run(2)
def save(k): pickle.dump(n.save_state(), open(os.path.join(C, k + ".st"), "wb"))
do("w:600 start:5 w:180 start:5 w:180"); menu = n.save_state(); save("menu"); R = "right:5 w:60 "; T = "start:5 w:90 start:5 w:300 "
for k, s in (("p0", T + "start:5 w:340"), ("p1", R + T + "start:5 w:340"), ("p2", R * 2 + T + "start:5 w:200 start:5 w:200 a:5 w:200 a:5 w:360"), ("p3", R * 3 + T + "start:5 w:150 start:5 w:500")): n.load_state(menu); do(s); save(k)
do("right:20 w:60 up:20 w:60 a:5 w:170"); save("p3l")
for g, w, l, a in ((1, 0, 3, 4), (1, 1, 1, 2), (1, 2, 0, 0), (2, 0, 3, 3)):
    b = rom[(4 if g == 1 else 14) * 0x8000:]; ptr = b[(0x4124 if g == 1 else 0x46A6) + b[(0x411C if g == 1 else 0x4699) + w] + a]; n.load_state(menu); do((R if g == 2 else "") + T)
    for i in range(300):
        n.pad = 8 if 5 < i < 10 else 0
        if i < 80:
            for ad, v in ((0x75F, w), (0x75C, l), (0x760, a), (0x750, ptr)): n.poke(0x7E0000 + ad, v)
        n.run(1)
    do("w:120"); save("m%d_%d%d" % (g, w + 1, l + 1))
