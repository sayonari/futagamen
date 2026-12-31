"""ストリートファイターII／ターボの，たたかっている状態を作る（下画面の確認用）： python3 games/sf2/states.py sf2|sf2t
  → .cache/<id>/c<人物の番号>.st … 対戦モード（2P は ケン・動かない）　f1.st … 1人用の 1 戦目　vsel.st … 対戦の人物えらび"""
import os, pickle, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
import nesrun
from nesrun import Nes, BUTTONS, ROOT
def both(self, port, device, index, i):      # 2P のボタンも送れるようにする
    if device != 1 or port > 1: return 0
    p = self.pad if port == 0 else getattr(self, "pad2", 0); return p if i == 256 else p >> i & 1
nesrun.Nes._on_input = both
gid = sys.argv[1]; first = gid == "sf2"; base = 0x7E0C00 if first else 0x7E0500; W = 4 if first else 6
C = os.path.join(ROOT, ".cache", gid); os.makedirs(C, exist_ok=True); n = Nes(game=gid); n.pad2 = 0; u = lambda a: int(n.peek(a)[0])
def do(s):
    for t in s.split():
        a, k = t.split(":"); two = a.startswith("2."); m = 0 if a == "w" else 1 << BUTTONS[a[2:] if two else a]
        if two: n.pad2 = m
        else: n.pad = m
        n.run(int(k)); n.pad = n.pad2 = 0
def save(k): pickle.dump(n.save_state(), open(os.path.join(C, k + ".st"), "wb"))
start = "w:600 start:5 w:120 " if first else "w:1000 start:5 w:120 start:5 w:60 "; top = pickle.dumps(n.save_state())
do(start + "down:5 w:20 start:5 w:200"); save("vsel"); sel = n.save_state()
for k in range(W * 2):
    n.load_state(sel); do("w:5 " + "right:5 w:12 " * (k % W) + ("down:5 w:12 " if k >= W else "") + "b:5 w:60 2.b:5 w:200 start:5 w:380"); c = u(base + 0xD1); save("c%d" % c); print("人物", c, "試合中", u(base), u(base + 0x200))
n.load_state(pickle.loads(top)); do(start + ("start:5 w:120 start:5 w:120 " if first else "start:5 w:120 ") + "b:5 w:560")
while not (u(base) == 1 and u(base + 0x200) == 1): do("w:10")
do("w:60"); save("f1"); print("1人用", u(base + 0x2CE))
