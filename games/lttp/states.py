"""神々のトライフォースの確認用の状態を作る： python3 games/lttp/states.py
  .cache/lttp/ に，title（題名）・t1（家で目がさめた所）・out（家の外）・rich（道具を全部そろえた外．作った状態）・dark（闇の世界．作った状態）・迷宮の入口（ep dp toh at pod sp skw tt ip mm tr gt hc．作った状態）・dead（ゲームオーバー）を置く
  作った状態は，記録の RAM（$7EF340〜）を書きかえるか，家の戸に入る瞬間に入口の番号（$7E010E）を書きかえた物．下画面の中では使わない"""
import os, pickle, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT
C = os.path.join(ROOT, ".cache", "lttp"); os.makedirs(C, exist_ok=True); n = Nes(game="lttp")
def go(s):
    for op in s.split():
        k, _, v = op.partition(":")
        if k == "w": n.run(int(v))
        elif k == "rep":
            a, b, c = v.split(",")
            for _ in range(int(a)): n.press(b, 5, int(c))
        else: n.hold(*k.split("+")); n.run(int(v)); n.pad = 0; n.run(2)
def save(name): pickle.dump(n.save_state(), open(os.path.join(C, name + ".st"), "wb"))
def load(name): n.load_state(pickle.load(open(os.path.join(C, name + ".st"), "rb"))); n.run(1)
def w(a, *v):
    for i, x in enumerate(v): n.poke(a + i, x)
def enter(ent):
    load("rich"); n.hold("up"); seen = False
    for _ in range(400):
        n.run(1); m = n.peek(0x7E0010)[0]
        if m == 0x0F: seen = True; n.pad = 0
        if seen and m in (0x0F, 6): n.poke(0x7E010E, ent)
        if seen and m == 7: break
    n.pad = 0; n.run(100)
go("w:900"); save("title")
go("w:200 start:5 w:200 start:5 w:100 a:5 w:200 a:5 w:100 start:5 w:261 a:5 w:400 a:5 w:200"); [go("rep:3,a,60 w:60") for _ in range(7)]; save("t1")
for _ in range(40):      # 話が終わって動けるようになるまで
    if n.peek(0x7E0010)[0] == 7 and n.peek(0x7E005D)[0] == 0 and n.peek(0x7E02E4)[0] == 0: break
    go("a:5 w:60")
go("right:18 down:110")
for _ in range(60):
    x = int.from_bytes(n.peek(0x7E0022, 2).tobytes(), "little")
    if abs(x - 0x978) < 3: break
    go("left:1" if x > 0x978 else "right:1")
go("down:120 w:300"); save("out"); n.screenshot(os.path.join(C, "out.png"), 1); print("外に出た" if n.peek(0x7E0010)[0] == 9 else "家の外へ出られていない")
w(0x7EF340, 3, 1, 1, 10, 1, 1, 1, 1, 1, 1, 1, 1, 3, 1, 1, 1, 1, 1, 1, 2, 2, 1, 1, 1, 0, 3, 3, 2, 2, 3, 4, 5); w(0x7EF36C, 0xA0, 0x98, 0x60); w(0x7EF374, 7); w(0x7EF37A, 0x7F); w(0x7EF377, 30); w(0x7EF360, 0xE7, 3, 0xE7, 3); w(0x7EF3C5, 2, 1); go("w:60 start:5 w:100 rep:6,right,20 start:5 w:100"); save("rich")
for e, name in ((8, "ep"), (9, "dp"), (0x33, "toh"), (0x24, "at"), (0x26, "pod"), (0x25, "sp"), (0x2A, "skw"), (0x34, "tt"), (0x2D, "ip"), (0x27, "mm"), (0x35, "tr"), (0x37, "gt"), (3, "hc"), (4, "hc2")): enter(e); save(name); print(name, "部屋 %02X 迷宮 %02X" % (n.peek(0x7E00A0)[0], n.peek(0x7E040C)[0]))
load("hc2")
for _ in range(60):
    w(0x7EF36D, 4); w(0x7EF35A, 0, 0, 0, 0, 0, 0); go("up:20 left:6 right:6")
    if n.peek(0x7E0010)[0] == 0x12: break
go("w:460"); save("dead")
load("rich"); w(0x7EF3CA, 0x40); w(0x7EF3C5, 3); w(0x7EF37A, 2); w(0x7EF357, 1); go("w:5 select:5 w:60 down:5 w:20 a:5 w:300 start:5 w:200 a:5 w:200 start:5 w:200"); save("dark"); print("闇の世界 区画 %02X" % n.peek(0x7E008A)[0])
