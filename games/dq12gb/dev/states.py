"""確認用の途中保存を作る（.cache/dq12gb/ に置く）： python3 games/dq12gb/dev/states.py
  w1＝I の始め（地上），m1＝I の中盤，m1c・m1d＝洞くつ，b1＝I の戦い／q4＝II の3人，m2＝II の中盤，m2t＝月の塔，m2r＝ロンダルキアへの洞くつ，m2s＝ロンダルキア，m2b＝II の戦い
能力と持ち物，行き先はメモリに書いて用意する（ゲームが扉や階段で移る時と同じ書き方）"""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from k import N
n = N("dq12gb"); n.n.run(4); BOOT = n.st(); B = 0xC9DC; F = 0x0500122E
def flags(*L):
    for f in L: a = F + (f >> 3); n.wr((a, int(n.n.peek(a)[0]) | 0x80 >> (f & 7)))
def ch(c, lv, ex, hp, mp, st, items, sp): n.wr((B + 42 * c + 8, lv - 1), *[(B + 42 * c + 9 + i, ex >> 8 * i & 255) for i in range(3)], *[(B + 42 * c + 12 + i, v) for i, v in enumerate(hp + mp)], *[(B + 42 * c + 16 + i, v) for i, v in enumerate(st)], *[(B + 42 * c + 21 + i, (items + [0] * 10)[i]) for i in range(10)], (B + 42 * c + 31, sp))
def fight(keys="left right"):
    k = keys.split()
    for i in range(500):
        n.go(k[i & 1] + ":16:14", 0)
        if n.n.peek(0xC871)[0] == 3: n.go("w:200", 0); return
def free():
    """会話やメニューを閉じて，歩ける所まで進める"""
    p = lambda: bytes(n.n.peek(0xFF92, 5))
    for _ in range(30):
        for k in ("down", "right", "left", "up"):
            q = p(); n.go(k + ":16:20", 0)
            if p() != q: return
        n.go("b:5:40", 0)
def at(f, *a): f(*a); n.go("w:200", 0)
if __name__ == "__main__":
    n.go("w:300 start:5:60 a:5:60 a:5:60 a:5:60 4*a:5:20 start:5:60 8*a:5:60 2*a:5:100 40*a:5:90 ", 0); free(); n.save("t3"); at(n.world, 44, 45); n.go("down:16:30 right:16:30", 0); n.save("w1"); n.go("6*left:16:20", 0); fight(); n.save("b1")
    n.load("w1"); ch(0, 13, 6000, (61, 71), (30, 44), [68, 44, 33, 40, 20], [128 + 5, 128 + 11, 128 + 16, 18, 18, 22, 21, 29], 7); n.wr((0xCA84, 0x10), (0xCA85, 0x0B)); flags(1, 2, 3, 10); n.save("m1"); at(n.area, 21, 1, 1); n.save("m1c"); at(n.area, 40, 4, 1); n.save("m1d")
    # II：電源を入れ直す（1つのプロセスで2つは作れないので，はじめの状態へ戻す）
    n.n.load_state(BOOT); n.go("w:300 start:5:60 w:30 down:5:40 down:5:40 a:5:90 2*a:5:60 4*a:5:20 start:5:60 3*a:5:60 260*a:5:90", 0); free()
    n.wr((0xCAF3, 3), (0xCAF4, 0), (0xCAF5, 1), (0xCAF6, 2)); at(n.world, 218, 56); n.save("q4")
    ch(0, 17, 18500, (102, 118), (0, 0), [104, 71, 38, 62, 31], [172, 184, 192, 71, 71, 75, 74], 0); ch(1, 15, 20100, (31, 87), (38, 54), [62, 48, 45, 38, 24], [171, 183, 191, 71, 72, 40], 8); ch(2, 12, 20500, (58, 64), (41, 72), [36, 42, 61, 17, 22], [168, 187, 71, 73, 76], 7)
    n.wr((0xCA84, 0x9A), (0xCA85, 0x1D), (0xCB0F, 5), (0xCB09, 0x48), (0xCB0A, 6), (0xCB0C, 0x88), (0xCB0D, 6)); flags(0x25, 3, 4, 5, 24, 76, 47, 48); at(n.world, 100, 113); n.save("m2")
    for nm, a in (("m2t", (43, 0, 0)), ("m2r", (50, 4, 2)), ("m2s", (52, 0, 0))): at(n.area, *a); n.save(nm)
    n.load("m2"); fight(); n.save("m2b")
