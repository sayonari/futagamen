"""MOTHER2 の確認用の状態を作る（作った状態．話を通した物ではない）： python3 games/mother2/states.py
  はじめから自動で名前を入れて始まりの家まで進め（zero.st・home2.st），そこの記録を下敷きに，場所・仲間・話の旗を変えた記録を電池 RAM に作って「つづける」．町6つ・ほかの場所・戦い（bat1・bat2）・HP が 0 へ向かう所（dying）・全滅（over）を置く
下画面の中では使わない"""
import os, pickle, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT
C = os.path.join(ROOT, ".cache", "mother2"); os.makedirs(C, exist_ok=True); n = Nes(game="mother2"); G, P = 0x7E9AA9, 0x7E9C7F; W = [375, 422, 751, 511]


def save(k): pickle.dump(n.save_state(), open(os.path.join(C, k + ".st"), "wb")); print(k)
def load(k): n.load_state(pickle.load(open(os.path.join(C, k + ".st"), "rb"))); n.run(1)
def w16(b, o, v): b[o] = v & 255; b[o + 1] = v >> 8


def go(t):
    for op in t.split():
        k, _, v = op.partition(":")
        if k == "w": n.run(int(v))
        else: n.hold(k); n.run(int(v or 5)); n.pad = 0; n.run(3)


def first():
    n.run(1); save("zero"); go("w:600 start:5 w:200 start:5 w:300 start:5 w:300 a:5 w:200 a:5 w:200 a:5 w:200 a:5 w:150" + " w:60 up:5 w:20 a:5 w:40 start:5 w:80" * 12 + " a:5 w:200" * 8 + " a:5 w:60" * 90 + " start:5 w:120 a:5 w:60 a:5 w:200" + " a:5 w:60" * 110 + " b:5 w:60 b:5 w:60 b:5 w:60 left:30 down:30 right:40"); save("home2")


def scene(x, y, mem, lv, flags=(), items=(), wait=500):
    load("home2"); full = bytearray(n.sram.tobytes()); gs = bytearray(n.peek(G, 470).tobytes()); pa = bytearray(n.peek(P, 564).tobytes()); fl = bytearray(128); w16(gs, 127, x); w16(gs, 131, y); w16(gs, 125, 0); w16(gs, 129, 0); w16(gs, 57, 1234); w16(gs, 61, 5678)
    for i in range(6): gs[119 + i] = mem[i] if i < len(mem) else 0
    gs[171] = gs[172] = len(mem); gs[72] = 0
    for c in range(4):
        o = c * 94; h, p = 60 + lv * 11 - c * 13, 20 + lv * 4; pa[o + 4] = lv
        for k, v in ((9, h), (11, p), (68, h), (70, h), (74, p), (76, p)): w16(pa, o + k, v)
        for j in range(7): pa[o + 13 + j] = 0
        for j in range(20, 34): pa[o + j] = 10 + lv
        for j in range(14): pa[o + 34 + j] = items[c][j] if c < len(items) and j < len(items[c]) else 0
    for f in W + list(flags): fl[(f - 1) >> 3] |= 1 << ((f - 1) & 7)
    b = bytearray(0x500); s = b"HAL Laboratory, inc.\0"; b[:len(s)] = s; b[32:502] = gs; b[502:1066] = pa; b[1066:1194] = fl; q = 0
    for i in range(32, 0x500, 2): q ^= b[i] | b[i + 1] << 8
    w16(b, 28, sum(b[32:]) & 0xFFFF); w16(b, 30, q); full[0:0x500] = b; full[0x500:0xA00] = b; load("zero")
    for i, v in enumerate(full): n.poke(0x4000000 + i, v)
    go("w:600 start:5 w:200 start:5 w:300 start:5 w:200 a:5 w:120 a:5 w:%d" % wait)


def fight(name, x, y):
    scene(x, y, [1, 2, 3], 16, range(209, 221), [[202, 17, 88, 91, 114], [202, 88], []], 300)
    for i in range(60):
        n.hold(("right", "right", "down", "left", "left", "left", "up", "up", "right")[i % 9]); n.run(55); n.pad = 0; n.run(2)
        if n.peek(0x7E993B)[0] == 1: save(name); return True
    print(name, "：敵に会わなかった"); return False


if __name__ == "__main__":
    first(); IT = [[202, 17, 88, 91, 114], [202, 88]]
    for k, x, y in (("onett", 2024, 1488), ("twoson", 1408, 6560), ("threed", 5536, 9008), ("fourside", 3040, 4040), ("summers", 4432, 2824), ("scaraba", 1216, 4208)): scene(x, y, [1, 2], 20, (68, 182, 183, 210, 211, 217, 218, 276), IT); save(k)
    for k, x, y in (("desert", 1280, 10008), ("winters", 496, 2312), ("saturn", 272, 7776), ("dalaam", 4560, 3592), ("deep", 5632, 7168), ("cave", 1904, 440)): scene(x, y, [1, 2, 3, 4], 40, (182, 183), IT); save(k)
    for k, x, y in (("bat1", 4896, 1632), ("bat2", 7776, 6432)): fight(k, x, y)
    load("bat1"); go("w:260"); n.poke(P + 70, 0); n.poke(P + 71, 0); save("dying"); load("bat1"); go("w:260")
    for i in range(3):
        for k in (68, 69, 70, 71): n.poke(P + 94 * i + k, 4 if k == 68 else 0)
    save("over")
