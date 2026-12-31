"""確認用の途中保存を作る（.cache/dq3gb/）： python3 games/dq3gb/dev/states.py
はじまりの夢を通って（名前→滝→質問→魔物の夢）目を覚ました h0，地上 w0，城の中 c0・c1 を作り，そのあと 4 人の一行を各地へ移す
能力・持ち物・行き先はメモリに書いて用意する"""
import os, sys, pickle; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from k3 import N
n = N("dq3gb"); B = 0xC55A
def w2(v): return [v & 255, v >> 8]
def member(k, cls, sex, nat, lv, ex, st, atk, df, hp, mp, eq, it, sp):
    b = [cls, sex | 1, nat, lv] + [ex >> 8 * i & 255 for i in range(4)] + sum((w2(v) for v in st), [])[:9]; p = B + 72 * k
    n.wr(*[(p + i, v) for i, v in enumerate([0x24 + (k * 5 + j * 3) % 40 for j in range(4)])], *[(p + 4 + i, v) for i, v in enumerate(b)], *[(p + 26 + i, v) for i, v in enumerate(w2(atk) + w2(df) + w2(hp[0]) + w2(hp[1]) + w2(mp[0]) + w2(mp[1]) + [0])], *[(p + 39 + i, sum(1 << (s & 7) for s in sp if s >> 3 == i)) for i in range(8)], *[(p + 48 + i, (eq + [0] * 5)[:5][i]) for i in range(5)], *[(p + 53 + i, (it + [0] * 10)[i]) for i in range(10)])
def party():
    n.wr((0xC553, 4), (0xC4DC, 0x34), (0xC4DD, 0x21)); member(0, 0, 0, 1, 24, 36000, (78, 62, 80, 45, 40), 120, 88, (141, 168), (52, 80), [20, 65, 101, 115], [184, 184, 187, 172], (32, 33, 5, 38, 24, 56))
    member(1, 1, 0x80, 2, 23, 33000, (92, 38, 96, 20, 33), 138, 104, (88, 201), (0, 0), [24, 66, 110], [184, 184], ()); member(2, 3, 0, 5, 22, 30000, (44, 58, 60, 72, 50), 62, 60, (110, 121), (12, 118), [8, 73], [185, 186], (32, 33, 34, 36, 38, 40, 41, 49)); member(3, 2, 0x80, 25, 22, 31000, (22, 80, 44, 96, 61), 40, 48, (31, 92), (96, 130), [15, 77], [187, 199], (0, 1, 2, 3, 4, 5, 6, 9, 11, 12, 14))
def flags(*L):
    for i in L: n.wr((0xCBBB + (i >> 3), n.r(0xCBBB + (i >> 3)) | 1 << (i & 7)))
if __name__ == "__main__":
    if "all" in sys.argv or not os.path.exists(n.d + "c0.st"):
        n.go("w:700 start:5:90 4*a:5:90 4*a:5:60 start:5:60 8*a:5:90 up:60:30 up:60:30 up:60:30 26*a:5:90 right:20:10 up:30:10 right:20:10 up:60:10 left:30:10 up:60:10 left:30:10 up:60:10 w:200 15*a:5:90 start:5:60 3*a:5:90 125*a:5:70 2*b:5:40 up:400:60 up:300:60 w:200 up:200:60 3*a:5:90 up:200:30 3*a:5:90 72*a:5:70", 0)
        for goal, near in ((lambda x, y, a, f: a != 0x55 or f or y >= 46, lambda x, y: abs(x - 20) * (y < 42) + abs(y - 47)),) * 3:
            if n.walk_to(goal, 3000, near): break
            n.go("down:60:60 down:60:60 6*a:5:90", 0)
        n.go("2*down:60:60 80*a:5:90 3*b:5:60", 0); n.save("h0"); n.go("b:5:60", 0); n.go3(0, 0, 20, 30); n.go("w:800 2*a:5:90 2*down:16:30 left:16:30 right:16:30 w:200 down:16:30", 0); n.go3(127, 0, 172, 218); n.go("down:16:30 right:16:30 left:16:30", 0); n.save("w0")
        n.go("left:16:30 2*up:16:30 w:200", 0); n.save("c0"); n.go3(0, 1, 7, 19); n.go("up:16:30", 0); n.save("c1")
    for nm, a in (("pyr", (14, 0, 29, 30)), ("sug", (58, 2, 17, 20)), ("cave", (9, 0, 22, 30)), ("town", (13, 1, 20, 30)), ("low", (127, 1, 112, 113)), ("rom", (127, 0, 52, 89)), ("tower", (20, 1, 20, 20)), ("zoma", (72, 0, 20, 20))):
        n.load("c0" if nm != "c0" else "c0"); 
        if n.r(0xCC78) == 127: n.load("c1")
        party(); flags(0, 1, 2, 3, 47, 55); print(nm, n.go3(*a), [n.r(q) for q in (0xCC78, 0xCC7A, 0xCC7D, 0xCC7C)]); n.go("w:100", 0); n.save(nm); n.snap()
    n.sheet("st")
    # 戦い：歩いて出会うまで
    n.load("rom")
    for i in range(400):
        n.go(("left", "right", "up", "down")[i & 3] + ":16:14", 0)
        if n.r(0xCCB6) & 0xF0 == 0x10: n.go("w:400", 0); break
    n.save("rb"); print("戦い", i)
