"""場面づくり：はじめの場面（.cache/getsufuuma/p1.st）から，店・ほこら・アクション面・迷宮・世界の好きな所へ入る（ゲームの入り口の処理と同じ番号を書き，読みこみはゲーム自身にさせる）"""
import os, pickle, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
for p in (HERE, os.path.join(ROOT, "tools")):
    if p not in sys.path: sys.path.insert(0, p)
import gamelib, romdata
G = gamelib.game("getsufuuma")


def rom():
    b = gamelib.rom_bytes(G); P = gamelib.prg(b); return romdata.Rom(P, b[16 + len(P):])


def boot(n=None):
    from nesrun import Nes
    n = n or Nes(game="getsufuuma"); f = os.path.join(G["cache"], "p1.st"); n.run(3)
    if os.path.exists(f): n.load_state(pickle.load(open(f, "rb"))); n.run(1); return n
    n.run(200); n.press("start", 5, 100); n.press("start", 5, 900); [n.press("start", 5, 60) for _ in range(6)]; n.run(200)
    pickle.dump(n.save_state(), open(f, "wb")); return n


def put(n, *w):
    for a, v in w: n.poke(a, int(v) & 255)


def event(n, e, wait=200):
    """出来事 [x, y, 種類, 組, 1つ目, 2つ目] に入る（$8B91〜 と同じ）"""
    x, y, t, f, a, b = e; put(n, (0x7E6, n.ram[0xF7]), (0xF6, f))
    if t == 3: put(n, (0x1BC, a & 15), (0x7ED, 3))
    elif t == 4: put(n, (0x1BC, a & 15), (0x7F6, b), (0x1BD, 1), (0x7ED, 4))
    elif t == 1: put(n, (0x7D6, a & 31), (0x7D7, b & 31), (0x7D8, b >> 6), (0x7ED, 1))
    elif t == 2: put(n, (0x7ED, 6))
    elif t == 0:
        s = b >> 7; put(n, (0xDE, a & 31), (0x7EC, s), (0x1C6, s ^ 1), (0x7DC, s ^ 1), (0x1BD, 0))
        d = R0.dest(b); warp_back(n, *d, 0x7F7); put(n, (0x7ED, 4 if a & 128 else 2)); (put(n, (0x1BC, 6 + (a >> 5 & 3))) if a & 128 else None)
    put(n, (0xED, int(n.ram[0xED]) + 1)); n.run(wait)


def warp_back(n, x, y, at=0x7E1):
    sx = x * 16 - 128; sy = (y // 15) * 256 + y % 15 * 16 - 128
    if y % 15 * 16 < 128: sy -= 16      # 縦は 1 画面 240
    put(n, (at, sx), (at + 1, sx >> 8), (at + 2, sy), (at + 3, sy >> 8))


def world(n, x, y, wait=150):
    """世界地図の (x, y)（16 ドットのマス）に立つ（通れない所なら いちばん近い所）"""
    ok = R0.world()[1]; x, y = min(((a, b) for b in range(max(0, y - 9), y + 10) for a in range(x - 9, x + 10) if ok[b, a] and not any(e[0] == a and e[1] == b for e in R0.events())), key=lambda c: abs(c[0] - x) + abs(c[1] - y))
    warp_back(n, x, y); put(n, (0xED, 0), (0xE0, 1), (0xF7, 0), (0xE3, 0), (0x38, 0)); n.run(wait)


R0 = rom()


def maze(n, k, x, y, d, wait=150):
    """迷宮 k の (x, y) に d の向き（0 北 1 東 2 南 3 西）で立つ"""
    event(n, [0, 0, 1, k, x, y | d << 6], wait)
