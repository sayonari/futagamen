"""確認用の途中保存を作る（.cache/shiren/）： nice -n 15 python3 games/shiren/dev/states.py
はじめから宿場を歩いて 1F へ下りる所（s_name, s_inn, s_1f）までは，ボタンだけで進めた通し．そのあとは，階段の前で「つぎの階」の番号をメモリに書きかえて各地へ移り，HP や持ち物を書いて用意する（作った状態．通しではない）"""
import collections, os, pickle, sys
H = os.path.dirname(os.path.realpath(__file__)); R = os.path.dirname(os.path.dirname(os.path.dirname(H))); sys.path[:0] = [os.path.join(R, "tools")]
import numpy as np
from nesrun import Nes
C = os.path.join(R, ".cache", "shiren"); os.makedirs(C, exist_ok=True); n = Nes(game="shiren"); P = lambda a, k=1: n.peek(0x7E0000 + a, k)
def go(t):
    for op in t.split():
        k, op = op.split("*") if "*" in op else (1, op); f = op.split(":")
        for _ in range(int(k)):
            if f[0] == "w": n.run(int(f[1]))
            else: n.hold(*f[0].split("+")); n.run(int(f[1])); n.pad = 0; n.run(int(f[2]) if len(f) > 2 else 1)
def save(k): pickle.dump(n.save_state(), open(os.path.join(C, k + ".st"), "wb")); print("保存", k, "階", int(P(0xD5F2)[0]), "場所", int(P(0xD5F9)[0]), flush=True)
def load(k): n.load_state(pickle.load(open(os.path.join(C, k + ".st"), "rb"))); n.run(1)
def wr(a, *v):
    for i, x in enumerate(v): n.poke(0x7E0000 + a + i, x & 255)
pos = lambda: (int(P(0x85C8)[0]), int(P(0x85DC)[0])); tile = lambda a: P(a, 2688).reshape(42, 64)
DIR = {(0, -1): "up", (0, 1): "down", (-1, 0): "left", (1, 0): "right", (-1, -1): "up+left", (1, -1): "up+right", (-1, 1): "down+left", (1, 1): "down+right"}
def path(t, near=False, foes=False):
    a, c = tile(0xA95F), tile(0x945F); s = pos(); q = collections.deque([s]); pr = {s: None}
    while q:
        u = q.popleft()
        if u == t or near and max(abs(u[0] - t[0]), abs(u[1] - t[1])) == 1:
            o = []
            while u != s: o.append(u); u = pr[u]
            return o[::-1]
        for dx, dy in DIR:
            x, y = u[0] + dx, u[1] + dy
            if not (0 <= x < 64 and 0 <= y < 42) or (x, y) in pr or a[y, x] >= 0x80 or (c[y, x] != 0x80 and not foes and (x, y) != t): continue
            if dx and dy and (a[u[1], x] >= 0x80 or a[y, u[0]] >= 0x80): continue
            pr[x, y] = u; q.append((x, y))
def well(hp=200): wr(0x8604, hp); wr(0x8618, hp); wr(0x8943, 232, 3)
def walk(t, near=False, hp=0, lim=260):
    for _ in range(lim):
        if hp: well(hp)
        p = path(t, near) or path(t, near, True)
        if p is None: return False
        if not p: return True
        s = pos(); d = (p[0][0] - s[0], p[0][1] - s[1]); k = DIR[d]
        if tile(0x945F)[p[0][1], p[0][0]] != 0x80: go("y+%s:6:6 a:4:50" % k); continue
        n.hold(*k.split("+"))
        for _ in range(24):
            n.run(1)
            if pos() != s: break
        n.pad = 0; n.run(14)
        if pos() == s: go("b:4:30")
    return False
def stair(): q = np.argwhere(tile(0x9EDF) == 0x83); return int(q[0][1]), int(q[0][0])
def bag(L):
    """持ち物を入れかえる：[(番号, 修正値・回数, 見わけ済み)]"""
    wr(0x894F, *[255] * 20)
    for k, (i, v, sure) in enumerate(L):
        s = 20 + k
        for t in range(9): wr(0x8B8C + 0x80 * t + s, 0)
        wr(0x8B8C + s, i); wr(0x8C8C + s, v); wr(0x8D8C + s, sure); wr(0x8E0C + s, 255); wr(0x894F + k, s)
def warp(ee, ec, seed=0):
    """ダンジョン ee の ec 番目の地図へ（C6:0B16 の表の番号）"""
    load("s_stair"); n.run(3); wr(0xD5EE, ee); wr(0xD5EC, ec - 1); wr(0xB6, seed * 73, seed * 29 + 5, seed * 151 + 9); go("a:5:480")
MID = [(3, 3, 1), (26, 2, 0), (147, 0, 0), (124, 5, 0), (132, 4, 0), (180, 4, 0), (184, 2, 0), (41, 0, 1), (87, 0, 1), (175, 0, 1), (16, 12, 1), (61, 0, 1), (157, 0, 0), (104, 0, 1)]
if __name__ == "__main__":
    go("w:800 start:5:200 a:5:200 a:5:200"); save("s_name"); go("3*right:5:15 a:5:120 a:5:200 a:5:400 17*a:5:200 3*up:60:20"); save("s_inn")
    walk((35, 18)); go("right:12:30 3*a:5:120 b+right:20:60"); walk((37, 18)); n.run(300); go("a:5:500"); save("s_1f")
    print("2F へ", walk(stair(), hp=200)); go("w:60 a:5:440"); print("つぎの 階段", walk(stair(), hp=200)); n.run(40); save("s_stair")
    for nm, ee, ec, seed, hp in (("s_4f", 10, 5, 3, 60), ("s_vil", 10, 6, 0, 60), ("s_8f", 1, 1, 4, 80), ("s_shop", 1, 2, 12, 100), ("s_12f", 1, 5, 26, 120), ("s_16f", 10, 14, 7, 140), ("s_20f", 1, 11, 8, 160), ("s_26f", 10, 16, 9, 200), ("s_29f", 1, 19, 5, 230), ("s_30f", 10, 20, 5, 240), ("s_food", 2, 3, 5, 60), ("s_scroll", 3, 12, 5, 90), ("s_final", 4, 40, 5, 200)):
        for k in range(60 if nm == "s_shop" else 1):      # 店のある階が出るまで，乱数の種を変える
            warp(ee, ec, seed + k)
            if nm == "s_shop" and 77 in P(0x85A1, 19) and any(124 <= P(0x8B8C + i)[0] < 162 and P(0x8E8C + i)[0] == 1 for i in range(127)): break
        well(hp); bag(MID); wr(0x862C, min(40, hp // 6)); wr(0x893F, 0x88, 0x13); n.run(40); save(nm)
        if nm == "s_shop":
            i = [z for z in range(19) if P(0x85A1 + z)[0] == 77][0]; kx, ky = int(P(0x85B5 + i)[0]), int(P(0x85C9 + i)[0]); print("店へ", walk((kx, ky + 1), hp=100)); bag(MID); go("w:60"); save("s_shopin")
            q = [(x, y) for y in range(ky + 1, ky + 8) for x in range(kx - 3, kx + 4) if tile(0x9EDF)[y, x] < 0x80 and P(0x8B8C + int(tile(0x9EDF)[y, x]))[0] in range(124, 162)]; print(q, walk(q[0], hp=100)); bag(MID); go("w:60"); save("s_shopitem")
