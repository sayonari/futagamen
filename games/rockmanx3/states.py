"""ロックマンX3 の確認用の状態を作る： python3 games/rockmanx3/states.py
  .cache/rockmanx3/ に title（題名）・pw（パスワードの画面）・st0〜st14（各ステージの頭）・r1（全部の持ち物）・b<面>（ボス戦）・bit／byte／vava（ナイトメアポリスと VAVA）・sel0／sel3（ステージ選び）・mid（中盤の持ち物で発電所）・zero（ゼロを操作）・pause・dead を置く
  title・pw・st0・dead のほかは**作った状態**：始める瞬間に $7E1FAE（ステージの番号）を書きかえ，持ち物と中継点を書いた物．下画面の中では使わない"""
import os, pickle, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT
C = os.path.join(ROOT, ".cache", "rockmanx3"); os.makedirs(C, exist_ok=True); n = Nes(game="rockmanx3")
def go(s):
    for op in s.split():
        k, _, v = op.partition(":")
        if k != "w": n.hold(*k.split("+"))
        n.run(int(v)); n.pad = 0
def save(name): pickle.dump(n.save_state(), open(os.path.join(C, name + ".st"), "wb"))
def load(name): n.load_state(pickle.load(open(os.path.join(C, name + ".st"), "rb"))); n.run(1)
def w(a, *v):
    for i, x in enumerate(v): n.poke(0x7E0000 + a + i, x)
def u8(a): return int(n.peek(0x7E0000 + a)[0])
def u16(a): return u8(a) | u8(a + 1) << 8
PRIZE = {1: 2, 2: 7, 3: 6, 4: 1, 5: 3, 6: 4, 7: 8, 8: 5}      # そのステージで手に入る武器．持っていると ボスは出ない
def kit(own, arm=0xFF, hearts=0xFF, rides=0x0F, flags=0, rivals=0, tanks=(0x8E, 0x87, 0x80, 0x8E)):
    for i in range(1, 9): w(0x1FBA + i * 2, 0x5C if i in own else 0)
    m = 16 + 2 * bin(hearts).count("1"); w(0x1FD1, arm, m, 0x40, hearts); w(0x9FF, m); w(0x1FD7, rides, rivals); w(0x1FB7, *tanks); w(0x1FB2, flags); w(0x1FCC, 0x54 if rides & 0x20 else 0)
def jump(ck): w(0x1FB5, ck); w(0x1F36, 0x80); go("w:420")      # 中継点 ck から やり直させる
def fly(path, sp=4):      # 壁ぬけで動かす
    for tx, ty in path:
        while True:
            x, y = u16(0x9DD), u16(0x9E0); dx = max(-sp, min(sp, tx - x)); dy = max(-sp, min(sp, ty - y))
            if not dx and not dy: break
            x += dx; y += dy; w(0xA3C, 1); w(0x9FF, 32); w(0x9DD, x & 255, x >> 8); w(0x9E0, y & 255, y >> 8); w(0x9F4, 0, 0)
            for a, v in ((0x1E66, 0), (0x1E6E, 0), (0x1E68, 0x1FFF), (0x1E70, 0x1FFF), (0x1E6A, 0), (0x1E78, 0), (0x1E6C, 0x17FF), (0x1E7E, 0x17FF)): w(a, v & 255, v >> 8)
            n.run(1)
    w(0xA3C, 0)
def meet(name):
    for i in range(60):
        w(0x9FF, 32); go("right:20")
        if u16(0x1F1F): break
    for i in range(90):
        w(0x9FF, 32); go("y:3 w:17"); b = u16(0x1F1F)
        if b and u8(b + 0x27) & 0x7F >= 32 and u8(b + 0x28) and i > 10: break
    w(0x9FF, 32); save(name); print(name, "敵の種類 %02X 体力 %d 弱さの行 %02X" % (u8(b + 10), u8(b + 0x27), u8(b + 0x28)) if b else "ボスなし")
go("w:420 " + "start:5 w:55 " * 6); save("title"); go("down:3 w:20 start:5 w:300"); save("pw")
for k in range(15):
    load("title"); n.hold("start")
    for i in range(1700):
        n.run(1)
        if i == 5: n.pad = 0
        if i < 240: w(0x1FAE, k)
        if i > 400 and n.peek(0x7E00D0, 3).tobytes() == b"\2\4\4" and u8(0xB4) == 15 and not u8(0x1F24) and not u8(0x9DA): break
    go("w:30"); save("st%d" % k); print("ステージ", k, "x", u16(0x9DD), "y", u16(0x9E0))
load("st3"); kit(range(1, 9), rides=0x2F); go("w:60"); save("r1"); go("start:5 w:90"); save("pause")
load("st5"); kit((7, 1, 8), 0x58, 0xA2, 0x01, tanks=(0x8A, 0x80, 0, 0)); go("w:60"); save("mid")
load("st3"); kit((7, 1), 0x08, 2, 0, tanks=(0, 0, 0, 0)); go("w:30 start:5 w:90 r:3 w:60 start:5 w:400"); save("zero"); print("操作", u8(0xA8E))
for st, ck in ((1, 2), (2, 2), (3, 2), (4, 2), (5, 2), (6, 2), (7, 2), (8, 2), (10, 3), (11, 2), (14, 2)): load("st%d" % st); kit([i for i in range(1, 9) if i != PRIZE.get(st)], rides=0x2F, flags=0xC0); jump(ck); meet("b%d" % st)
for name, own in (("bit", (1, 2, 3, 4)), ("byte", (1, 2, 3, 4, 5, 6, 8))): load("st2"); kit(own, 0x1F); jump(1); fly([(3060, 1430), (2980, 1400), (2760, 1420)]); meet(name)
load("st9"); kit((1, 2, 3, 4)); fly([(700, 1400), (1500, 700), (1760, 640)]); meet("vava")
for name, own in (("sel0", ()), ("sel3", (7, 1, 8))): load("st3"); kit(own, 8, 0, 0, tanks=(0, 0, 0, 0)); w(0xD1, 0, 0, 0); w(0x1E58, 0, 0, 0, 0); go("w:900"); save(name)
load("st1")
for i in range(200):
    w(0x9FF, 1); go("right+b:30 right:20")
    if not u8(0x9FF) & 127: break
go("w:20"); save("dead"); print("たおれた", n.peek(0x7E00D0, 3).tobytes().hex())
