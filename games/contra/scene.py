"""場面づくり：電源 → 題名 → 1面のはじめ（p1.st）→ 番号を書いてゲーム自身に面を読みこませる（lv1.st〜lv8.st）．
  from scene import *; n = boot(); stage(n, 3)      8 つの面のはじめ（1〜8）．無ければ作る
  god(n) … やられない・残りが減らない（試験用）"""
import os, pickle, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
for p in (HERE, os.path.join(ROOT, "tools")):
    if p not in sys.path: sys.path.insert(0, p)
import gamelib
G = gamelib.game("contra")


def path(name): return os.path.join(G["cache"], name + ".st")
def put(n, name): pickle.dump(n.save_state(), open(path(name), "wb"))
def get(n, name):
    if not n.frames: n.run(3)
    n.load_state(pickle.load(open(path(name), "rb"))); n.run(1)


def boot(n=None):
    from nesrun import Nes
    n = n or Nes(game="contra")
    if not n.frames: n.run(3)
    if os.path.exists(path("p1")): get(n, "p1"); return n
    n.run(257); n.press("start", 5, 460); k = 0
    while n.ram[0x2C] != 4 and k < 40: n.press("start", 5, 55); k += 1
    n.run(150); assert n.ram[0x2C] == 4 and n.ram[0x90] == 1; put(n, "p1"); return n


def stage(n, lv, fresh=False):
    """面 lv（1〜8）のはじめ"""
    name = "lv%d" % lv
    if os.path.exists(path(name)) and not fresh: get(n, name); return
    get(n, "p1")
    if lv > 1:
        n.pad = 0; n.poke(0x30, lv - 2); n.poke(0x3B, 1); k = 0
        while (n.ram[0x30] != lv - 1 or n.ram[0x2C] != 4 or n.ram[0x90] != 1) and k < 6000: n.run(1); k += 1; god(n)
        n.run(40); assert n.ram[0x30] == lv - 1, lv
    n.poke(0x32, 2); n.poke(0xB0, 0); n.poke(0x3A, 3); put(n, name)


def god(n): n.poke(0xB0, 0x80); n.poke(0xAE, 0x20); n.poke(0x32, 9)


if __name__ == "__main__":
    n = boot()
    for i in range(1, 9): stage(n, i, True); print(i, n.frames, n.ram[0x30], n.ram[0x64], "chr", bytes(n.ram[0x7F0:0x7F8]).hex(" "))
