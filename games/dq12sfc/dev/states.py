"""確認用の途中保存を作る（.cache/dq12sfc/）： python3 games/dq12sfc/dev/states.py
電源を入れてから I と II をはじめ（i_start，ii_start），そのあとは移動の番号（$7E1074）を書いて各地へ移り，強さ・持ち物・印をメモリに書いて用意する（作った状態．通しではない）"""
import os, pickle, random, sys
H = os.path.dirname(os.path.realpath(__file__)); R = os.path.dirname(os.path.dirname(os.path.dirname(H))); sys.path[:0] = [os.path.join(R, "tools"), os.path.dirname(H)]
from nesrun import Nes
import dq12sfc, gamelib
C = os.path.join(R, ".cache", "dq12sfc"); os.makedirs(C, exist_ok=True); n = Nes(game="dq12sfc"); ROM = dq12sfc.Rom(gamelib.rom_bytes(gamelib.game("dq12sfc"))); ENT = ROM.entries()
def go(t):
    for op in t.split():
        k = 1
        if "*" in op: k, op = op.split("*")
        f = op.split(":")
        for _ in range(int(k)):
            if f[0] == "w": n.run(int(f[1]))
            else: n.hold(*f[0].split("+")); n.run(int(f[1])); n.pad = 0; n.run(int(f[2]) if len(f) > 2 else 1)
def save(k): pickle.dump(n.save_state(), open(os.path.join(C, k + ".st"), "wb"))
def load(k): n.load_state(pickle.load(open(os.path.join(C, k + ".st"), "rb"))); n.run(1)
def rd(a, k=1): q = n.peek(0x7E0000 + a, k); return int(q[0]) if k == 1 else q
def wr(a, *v):
    for i, x in enumerate(v): n.poke(0x7E0000 + a + i, int(x) & 255)
def two(): return rd(0x70) >> 7
def pos(): return ROM.place(rd(0x21), rd(0x22), rd(0x58), rd(0x5A))
def goto(m, x=None, y=None, e=None, w=170):
    """地図 m へ移る．x, y＝そのマス．e＝移動の表の番号をそのまま使う"""
    i = e if e is not None else next(k for k, q in enumerate(ENT[two()]) if q[0] == m); wr(0x1074, i + 1, i + 1 >> 8)
    if x is not None:
        x -= 8; y -= 7; n.run(33)
        if m == 0x21: s = (y >> 4 & 15) << 4 | x >> 4 & 15
        else: s = ((y >> 4) + 1) * ((8 if m == 0x22 else ROM.info(m)[0]) + 2) + (x >> 4) + 1
        wr(0x22, s, 0); wr(0x58, (x & 15) << 4, 0, (y & 15) << 4, 0)
    n.run(w); return pos()
def at(m, x, y):
    """行き先がちょうど m の x, y になる移動の番号"""
    return next(k for k, q in enumerate(ENT[two()]) if ROM.place(*q[:4]) == (m, x, y))
def flags(*L):
    for f in L: a = 0xCEA + (f >> 3); wr(a, rd(a) | 1 << (f & 7))
def man(k, lv, hp, mp, st, eq, items, ex):
    """k 人目：レベル，HP（いま, 最大），MP，(ちから, すばやさ, みのまもり)，そうび 4，持ち物（$80 を足すとそうび中），経験値"""
    wr(0xC01 + k, lv); wr(0xC09 + k, hp[0]); wr(0xC2D + k, hp[1]); wr(0xC0D + k, mp[0]); wr(0xC31 + k, mp[1]); wr(0xC1D + k, st[0]); wr(0xC21 + k, st[1]); wr(0xC39 + k, st[2]); wr(0xC35 + k, st[3]); wr(0xC3D + k, st[4])
    t = [(0x0BBCD5, 10), (0x0BBCE0, 0), (0x0BBCE1, 13), (0x0BBCEF, 13)][k + 1 if two() else 0]; wr(0xC05 + k, sum(0 < v <= lv for v in ROM.b(*t)) if t[1] else 0)      # 覚えた呪文の数
    for j, v in enumerate(eq): wr(0xC41 + 4 * j + k, v)
    wr(0xCBE + 10 * k, *(items + [0] * 10)[:10]); wr(0xC11 + 3 * k, ex, ex >> 8, *([ex >> 16] if two() else []))
def fight(seed=1, steps=400):
    random.seed(seed); wr(0xC87, 0)
    for _ in range(steps):
        go(random.choice(("left", "right", "up", "down")) + ":17:2")
        if rd(0x72) == 1: go("w:200"); return [rd(0xF2B + i) for i in range(rd(0xEDC))]
    return None
NEW = "w:900 a:5:200 %s a:5:60 a:5:150 a:5:60 6*a:5:60 a:5:200 a:5:200"
def i_mid(): man(0, 12, (52, 69), (24, 40), (40, 35, 20, 68, 44), (5, 0xA, 0xF, 0), [0x85, 0x8A, 0x8F, 0x12, 0x16, 0x13, 0x17, 0x1A, 0x15], 4700); wr(0xC81, 0xB0, 4); wr(0xC85, 4, 3); flags(0x50)
def i_late(): man(0, 20, (118, 158), (84, 105), (92, 84, 42, 132, 88), (7, 0xE, 0x11, 0), [0x87, 0x8E, 0x91, 0x12, 0x16, 0x1E, 0x17, 0x15, 0x23], 27400); wr(0xC81, 0x10, 0x27); wr(0xC85, 6, 5); flags(0x50, 0x47, 0x4A, 0x44, 0x4E, 0x45, 0x3D, 0x7B)
def party3(): wr(0xCE6, 3, 3, 3, 3)
def ii_mid(): party3(); man(0, 16, (96, 124), (0, 0), (68, 30, 30, 101, 62), (0x2C, 0x38, 0x3F, 0), [0xAC, 0xB8, 0xBF, 0x47, 0x54, 0x50, 0x55], 17400); man(1, 14, (70, 82), (44, 60), (44, 40, 24, 64, 48), (0x2B, 0x36, 0x3F, 0), [0xAB, 0xB6, 0xBF, 0x47, 0x4A], 15600); man(2, 11, (30, 58), (56, 74), (20, 46, 40, 30, 52), (0x27, 0x37, 0, 0), [0xA7, 0xB7, 0x47, 0x49], 16500); wr(0xC81, 0x40, 0x1F, 0); wr(0xDDD, 205, 70); flags(0x12C, 0x12D, 0x12E, 0x12F, 0x14C, 0xBC, 0x152, 0xBB, 0xC9)
def ii_late(): party3(); man(0, 31, (188, 228), (0, 0), (142, 88, 60, 220, 150), (0x32, 0x3D, 0x42, 0x45), [0xB2, 0xBD, 0xC2, 0xC5, 0x54, 0x55, 0x51, 0x5A], 265000); man(1, 28, (22, 166), (96, 142), (98, 90, 52, 168, 120), (0x30, 0x39, 0x41, 0x44), [0xB0, 0xB9, 0xC1, 0xC4, 0x5A, 0x4D], 222000); man(2, 25, (0, 142), (140, 180), (56, 120, 80, 86, 130), (0x2A, 0x3C, 0, 0x46), [0xAA, 0xBC, 0xC6, 0x5A], 301000); wr(0xC81, 0x60, 0xEA, 0); wr(0xDDD, 150, 200); flags(0xC9, 0xCA, 0xCB, 0xCC, 0xCD, 0x14C, 0xBC, 0x152, 0xBB, 0x15C, 0x15D, 0xBD, 0x175)
if __name__ == "__main__":
    n.run(900); go("a:5:200"); save("title"); go("a:5:60 a:5:150 a:5:60"); save("name"); n.run(1); load("title"); go("a:5:60 a:5:150 a:5:60 6*a:5:60 a:5:200 a:5:200 60*a:5:60 3*b:5:30"); save("i_start"); print("i_start", pos())
    goto(0x22, 41, 40); save("i_world"); print("戦い", fight(4, 900)); save("i_fight")
    load("i_start"); i_mid(); print(goto(0x19, 7, 30)); save("i_cave"); load("i_start"); i_mid(); print(goto(0x22, 98, 30)); save("i_mid"); print("戦い", fight(5)); save("i_fight2")
    load("i_start"); i_late(); print(goto(0x08, 20, 30)); save("i_castle"); print("戦い", fight(2)); save("i_fight3"); load("i_start"); i_late(); print(goto(0x22, 70, 101)); save("i_late")
    load("title"); go("down:5:30 a:5:60 a:5:60 a:5:90 7*a:5:60 a:5:200 a:5:200 60*a:5:60 w:30"); save("ii_op")
    for _ in range(80):          # むかしの話のあと，ローレシアの王の間へ
        go("5*a:5:60")
        if rd(0x21) == 0x26: break
    go("30*a:5:60 6*b:5:40"); save("ii_throne"); go("left:30:20 down:100:1 down:20:30 w:110 60*b:4:20"); save("ii_start"); print("ii_start", pos())
    goto(0x21, 217, 61); save("ii_world"); print("戦い", fight(1)); save("ii_fight")
    load("ii_start"); ii_mid(); print(goto(0x2C, 20, 20)); save("ii_town"); load("ii_start"); ii_mid(); print(goto(0x53, e=at(0x53, 10, 20))); save("ii_tower"); print("戦い", fight(3, 900)); save("ii_fight2")
    load("ii_start"); ii_mid(); wr(0xDDD, 129, 87); print(goto(0x21, 127, 88)); save("ii_mid")
    load("ii_start"); ii_late(); print(goto(0x9B, e=at(0x9B, 68, 9))); save("ii_loop"); print("戦い", fight(4)); save("ii_fight3"); load("ii_start"); ii_late(); print(goto(0xA0, e=at(0xA0, 14, 29))); save("ii_pits"); load("ii_start"); ii_late(); print(goto(0x92, e=at(0x92, 41, 56))); save("ii_snow"); load("ii_start"); ii_late(); print(goto(0x94, e=next(k for k, q in enumerate(ENT[1]) if q[0] == 0x94))); save("ii_temple")
