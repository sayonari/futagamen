"""ストリートファイターZERO2 の，たたかっている状態を作る（下画面の確認用）： python3 games/sfz2/states.py
  → .cache/sfz2/c<人物の番号>.st … 対戦モード（2P は ケン・動かない）　f1.st … 1人用の 1 戦目　vsel.st … 対戦の人物えらび"""
import os, pickle, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
import nesrun
from nesrun import Nes, BUTTONS, ROOT
def both(self, port, device, index, i):      # 2P のボタンも送れるようにする
    if device != 1 or port > 1: return 0
    p = self.pad if port == 0 else getattr(self, "pad2", 0); return p if i == 256 else p >> i & 1
nesrun.Nes._on_input = both
C = os.path.join(ROOT, ".cache", "sfz2"); os.makedirs(C, exist_ok=True); n = Nes(game="sfz2"); n.pad2 = 0; u = lambda a: int(n.peek(0x7E0000 | a)[0])
def do(s):
    for t in s.split():
        a, k = t.split(":"); two = a.startswith("2."); m = 0 if a == "w" else 1 << BUTTONS[a[2:] if two else a]
        if two: n.pad2 = m
        else: n.pad = m
        n.run(int(k)); n.pad = n.pad2 = 0
def save(k): pickle.dump(n.save_state(), open(os.path.join(C, k + ".st"), "wb"))
def ready():      # 自由に動けるまで待つ
    for _ in range(80):
        if u(0x700) == 1 and u(0x980) == 1 and u(0x7C2) and 0 < u(0x1B7D) < 0x99: return
        do("w:30")
do("w:1500 start:5 w:600 start:5 w:200"); menu = n.save_state(); do("down:5 w:30 start:5 w:300"); save("vsel"); sel = n.save_state()
for k in range(18):
    r, c = divmod(k, 5); n.load_state(sel); do("w:5 " + ("down:5 w:14 " * r + "right:5 w:14 " * c if r < 3 else "right:5 w:14 " * (c + 1) + "down:5 w:14 " * 3) + "b:5 w:80 b:5 w:80 b:5 w:80 2.b:5 w:80 2.b:5 w:80 2.b:5 w:100 start:5 w:100 start:5 w:100 b:5 w:300")
    ready(); save("c%d" % u(0x7A2)); print("人物", u(0x7A2), "体力", u(0x73E))
n.load_state(menu); do("start:5 w:300 " + "b:5 w:80 " * 14); ready(); save("f1"); print("1人用", u(0xA45))
