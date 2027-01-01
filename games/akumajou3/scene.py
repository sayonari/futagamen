"""場面づくり：はじめの場面（.cache/akumajou3/p1.st）から，好きな部屋の好きな所へ入る（番号を書いて，ゲーム自身に部屋を読みこませる）．
  from scene import *; n = boot(); go(n, 面, ブロック, 部屋, x, y)   x, y は部屋の絵の中の場所（romdata の stairs などと同じ）"""
import os, pickle, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
for p in (HERE, os.path.join(ROOT, "tools")):
    if p not in sys.path: sys.path.insert(0, p)
import gamelib, romdata
G = gamelib.game("akumajou3")


def rom():
    b = gamelib.rom_bytes(G); P = gamelib.prg(b); return romdata.Rom(P, b[16 + len(P):])


def boot(n=None):
    """電源 → 題名 → 名前 A → 1-01 のはじめ．状態を p1.st に残す"""
    from nesrun import Nes
    n = n or Nes(game="akumajou3"); f = os.path.join(G["cache"], "p1.st"); n.run(3)
    if os.path.exists(f): n.load_state(pickle.load(open(f, "rb"))); n.run(1); return n
    n.run(500)
    for b, w in (("start", 100), ("start", 100), ("start", 300), ("a", 100), ("start", 200), ("start", 600)): n.press(b, 5, w)
    pickle.dump(n.save_state(), open(f, "wb")); return n


def start(n, s, b, wait=150):
    """ブロックのはじめから（ゲームが決めている場所に出る）"""
    for a, v in ((0x34, s), (0x35, b), (0x36, 0), (0x30, 0), (0x18, 3), (0x19, 0)): n.poke(a, v)
    n.run(wait)


def go(n, s, b, r, x, y, R=None, wait=40, step=None):
    R = R or rom(); start(n, s, b, 120); v = R.orient(s, b, r) & 0x80; h, w = [k * 16 for k in R.solid(s, b, r).shape]
    if v: cam = max(0, min(h - 192, y - 110)); px, py = x, y - cam + 51; cam = cam // 240 * 256 + cam % 240
    else: cam = max(0, min(w - 256, x - 128)); px, py = x - cam, y + 32
    for a, q in ((0x36, r), (0x53, cam & 255), (0x54, cam >> 8), (0x68, 0), (0x8A, 0), (0x565, 0), (0x438, px), (0x41C, py - 16), (0x2C, 0)): n.poke(a, q & 255)
    for i in range(wait): n.run(1); (step(n) if step else None)


def god(n): n.poke(0x4A, 0x40); n.poke(0x7B, 0x90); n.poke(0x7C, 3); n.poke(0x7D, 0x20)
