"""ロックマンX2 の確認用の状態を作る： python3 games/rockmanx2/states.py
  .cache/rockmanx2/ に title（題名）・pw（パスワードの画面）・st0〜st12（各ステージの頭）・r1（全部の持ち物）・b<面>_<中継点>（ボス戦）・hunter0〜2（ハンター戦）・sel0／sel2（ステージ選び．0 人／2 人 たおした）・mid（中盤の持ち物で深海基地）・pause・dead を置く
  title・pw・st0・dead のほかは**作った状態**：始める瞬間に $7E1FAD（ステージの番号）を書きかえ，持ち物と中継点を書いた物．下画面の中では使わない"""
import os, pickle, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT
C = os.path.join(ROOT, ".cache", "rockmanx2"); os.makedirs(C, exist_ok=True); n = Nes(game="rockmanx2")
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
def kit(own, arm=0xFF, hearts=0xFF, tanks=(0x8E, 0x87, 0x80, 0x8E), hunters=(0, 0, 0)):
    """own＝持っている武器の番号（1〜8）"""
    for i in range(1, 9): w(0x1FB9 + i * 2, 0x5C if i in own else 0)
    w(0x1FD0, arm); w(0x1FD3, hearts); m = 16 + 2 * bin(hearts).count("1"); w(0x1FD1, m); w(0x9FF, m); w(0x1FB6, *tanks); w(0x1FD6, *hunters); w(0x1FD2, 0x40)
    w(0x1FCB, 0x5C if arm & 4 else 0); w(0x1FCD, 0x40 if arm & 1 else 0)
PRIZE = {1: 3, 2: 6, 3: 2, 4: 8, 5: 7, 6: 1, 7: 5, 8: 4}      # そのステージで手に入る武器．持っていると ボスは出ない
def jump(ck): w(0x1FB4, ck); w(0x1F36, 0x80); go("w:420")      # 中継点 ck から やり直させる
def fly(path, sp=4):      # 壁ぬけで動かす（ハンターの部屋へ行くため）
    for tx, ty in path:
        while True:
            x, y = u16(0x9DD), u16(0x9E0); dx = max(-sp, min(sp, tx - x)); dy = max(-sp, min(sp, ty - y))
            if not dx and not dy: break
            x += dx; y += dy; w(0xA3C, 1); w(0x9FF, 32); w(0x9DD, x & 255, x >> 8); w(0x9E0, y & 255, y >> 8); w(0x9F4, 0, 0)
            for a, v in ((0x1E66, 0), (0x1E6E, 0), (0x1E68, 0x1FFF), (0x1E70, 0x1FFF), (0x1E6A, 0), (0x1E78, 0), (0x1E6C, 0x17FF), (0x1E7E, 0x17FF)): w(a, v & 255, v >> 8)
            n.run(1)
    w(0xA3C, 0)
def meet(name, side="right"):
    for i in range(60):
        w(0x9FF, 32); go(side + ":20")
        if u16(0x1F1F): break
    
    for i in range(80):
        w(0x9FF, 32); go("y:3 w:17"); b = u16(0x1F1F)
        if b and u8(b + 0x27) & 0x7F >= 32 and u8(b + 0x28) and i > 10: break
    w(0x9FF, 32); save(name); print(name, "敵の種類 %02X 体力 %d 弱さの行 %02X" % (u8(b + 10), u8(b + 0x27), u8(b + 0x28)) if b else "ボスなし")
go("w:420 " + "start:5 w:55 " * 7); save("title"); go("down:3 w:20 start:5 w:300"); save("pw"); load("title"); go("start:5 w:60"); save("menu")
for k in range(13):
    load("menu"); n.run(1)
    for i in range(1500):
        n.run(1)
        if i < 134: w(0x1FAD, k)
        if i > 400 and n.peek(0x7E00D0, 3).tobytes() == b"\2\4\4" and u8(0xB4) == 15 and not u8(0x1F24) and not u8(0x9DA): break
    go("w:30"); save("st%d" % k); print("ステージ", k, "x", u16(0x9DD), "y", u16(0x9E0))
load("st1"); kit(range(1, 9)); go("w:60"); save("r1"); go("start:5 w:90"); save("pause")
load("st3"); kit((6, 4, 5), 0x28, 0xA0, (0x8A, 0, 0, 0), (1, 3, 6)); go("w:60"); save("mid")
for st, ck in ((1, 4), (2, 2), (3, 3), (4, 2), (5, 3), (6, 3), (7, 3), (8, 3), (9, 2), (11, 2)): load("st%d" % st); kit([i for i in range(1, 9) if i != PRIZE.get(st)], 0x0F); jump(ck); meet("b%d_%d" % (st, ck))
for h in range(3): load("st8"); kit((2, 5, 6, 7), 0x8A, 0xFF, hunters=[8 if i == h else 0 for i in range(3)]); jump(2); fly([(3100, 700), (3000, 660), (2760, 660)]); meet("hunter%d" % h)
for name, own in (("sel0", ()), ("sel2", (6, 4))): load("st1"); kit(own, 0, 0, (0, 0, 0, 0)); w(0xD1, 0, 0, 0); w(0x1E58, 0, 0, 0, 0); go("w:900"); save(name)
load("st0")
for i in range(60):
    w(0x9FF, 1); go("right+b:30 right:20")
    if not u8(0x9FF) & 127: break
go("w:20"); save("dead"); print("たおれた", n.peek(0x7E00D0, 3).tobytes().hex())
