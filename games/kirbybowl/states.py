"""カービィボウルの確認用の状態を作る： python3 games/kirbybowl/states.py
  .cache/kirbybowl/ に tee（コース1 ホール1 の1打目），rolling（敵を2人たおし，カップへ転がっている所），hole2（ホール2 の頭）"""
import os, pickle, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT
C = os.path.join(ROOT, ".cache", "kirbybowl"); os.makedirs(C, exist_ok=True); n = Nes(game="kirbybowl")
def do(s):
    for p in s.split():
        k, v = p.split(":")
        if k == "w": n.run(int(v))
        else: n.hold(*k.split("+")); n.run(int(v)); n.pad = 0; n.run(2)
def save(k): pickle.dump(n.save_state(), open(os.path.join(C, k + ".st"), "wb"))
do("w:900 start:5 w:200 start:5 w:200 a:5 w:200 a:5 w:200 a+up:20 a+left:10 w:20 down:30 w:4 right:26 w:4 down:20 w:4")      # 名前の代わりに線を1本かき，OK へ
for i in range(14): do("a:5 w:40 " + ("down:8 w:4" if i % 2 else "right:5 w:4"))
do("w:200"); save("tee")
do("left:30 w:8 a:5 w:60 a:5 w:60 a:4 w:26 a:4 w:790"); do("left:52 w:8 a:5 w:60 a:5 w:60 a:4 w:20 a:4 w:4"); save("rolling"); print("打", n.peek(0x7ED9B4)[0])
do("w:590 a:5 w:250 a:5 w:250 w:300"); save("hole2"); print("ホール", n.peek(0x7E6A60)[0] + 1)
