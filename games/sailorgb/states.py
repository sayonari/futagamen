"""確認用の途中保存を .cache/sailorgb/ に作る： python3 games/sailorgb/states.py
  s0〜s3（各ステージの始まり．書きかえて飛ぶ） g0〜g2（話を順に進めて，変身した直後．扉と人の所へ歩いて行く） boss0〜5（番人の場面へ飛ぶ） burg（ハンバーガーゲーム）"""
import os, sys; R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path.insert(0, os.path.join(R, "games", "dq12gb", "dev"))
from k import N
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import gamelib, sailor
R_ = sailor.Rom(gamelib.rom_bytes(gamelib.game("sailorgb")))
n = N("sailorgb"); b = lambda a: int(n.n.peek(a)[0]); w = lambda a: b(a) | b(a + 1) << 8
CLR = [0xD020, 0xD012, 0xD024, 0xD042, 0xD043, 0xD044, 0xD045, 0xD046, 0xD016, 0xD017, 0xD110, 0xD10C, 0xD019, 0xD030, 0xC539, 0xD009, 0xD00C, 0xD018]


def talk():
    """話を送って，歩けるようになるまで"""
    for _ in range(400):
        m = b(0xFF95); n.n.run(2)
        if m == 3 and not b(0xD0D0): return n.n.run(30)
        n.n.press("start" if m == 14 else "a", 4, 12)
def stage(k): n.load("t0"); n.wr(*[(a, 0) for a in CLR], *[(a, 0xC0) for a in range(0xD0B4, 0xD0B8)], *[(a, 0xC1) for a in range(0xD0B8, 0xD0BE)], (0xD0B2, 3), (0xD0B3, 4), (0xD0B0, 1), (0xD011, k), (0xFF95, 4)); n.n.run(90); talk()
def jump(k, sc, form=0, boss=0): stage(k); n.wr((0xD012, sc), (0xD017, form), (0xD110, boss), (0xD043, 1), (0xD044, 1), (0xFF95, 2)); n.n.run(200)
def walk(x):
    for _ in range(3000):
        d = x - w(0xC511)
        if abs(d) < 3 or b(0xFF95) != 3: break
        n.n.hold("right" if d > 0 else "left"); n.n.run(1)
    n.n.pad = 0; n.n.run(14)
def go(x, key):
    walk(x)
    if key == "edge": n.n.hold("left" if x < 20 else "right"); n.n.run(60); n.n.pad = 0
    else: n.n.press(key, 5, 60)
    talk()
def doors(m):
    """app.js の doors() と同じ読み方：[真ん中の x, 押すボタン, 行き先, 話か]"""
    c, up, dn, _ = R_.map(m); o = []
    for a, key in ((up, "up"), (dn, "down")):
        i = 0
        while i < len(a):
            j = i
            while j < len(a) and a[j] == a[i]: j += 1
            t = {c[y * 80 + x] for x in range(i, j) for y in range(8)} if a[i] != 255 and j <= 80 else set(); q = [x for x in range(i, min(j, 80)) if any(c[y * 80 + x] in ((5, 6, 7) if key == "down" else (8, 9, 10, 11, 12)) for y in range(8))]
            if q: o.append([(q[0] + q[-1] + 1) * 8 + 4, key, a[i] & 31, bool(t & {11, 12}) and key == "up"])
            elif key == "up" and a[i] != 255 and {c[y * 80 + x] for x in range(max(0, i - 1), min(80, j + 1)) for y in range(8)} & {13, 14}: o.append([4 if i < 3 else i * 16 + 12, "edge", a[i] & 31, False])
            i = j
    return o
def to(m):
    """地図 m まで，道を探して歩く"""
    while b(0xD014) != m:
        st, s0 = b(0xD011), b(0xD012); q = [(s0, None)]; seen = {s0}; k = None
        while q:
            s, f = q.pop(0); k = R_.scene(st, s)[1]
            if k == m: break
            for d in doors(k):
                if not d[3] and d[2] not in seen: seen.add(d[2]); q.append((d[2], f or d))
        if k != m: print("道がない", m); return False
        go(f[0], f[1]); here((m, f))
        if b(0xD012) == s0: print("動けない"); return False
def here(s): print(s, "場面 %d-%d 地図 %d" % (b(0xD011), b(0xD012), b(0xD014)), "印", [b(0xD042 + i) for i in range(5)], "変身", b(0xD017), "x", w(0xC511)); n.snap()
if __name__ == "__main__":
    n.go("w:600 start:5:120", False); n.save("t0")
    for k in range(4): stage(k); n.save("s%d" % k); here("s%d" % k)
    P = {0: [(2, "t12"), (0, 96), (2, "t12")], 1: [(12, 448), (14, 48), (11, 48)], 2: [(26, 544), (25, 512), (25, 160), (27, "t8")]}      # app.js の goal() と同じ順
    for k in P:
        n.load("s%d" % k)
        for m, x in P[k]:
            if to(m) is False: break
            if isinstance(x, int): go(x, "b")
            else: d = [d for d in doors(m) if d[3] and d[2] == int(x[1:])][0]; go(d[0], "up")
            here((m, x)); n.save("q%d_%d" % (k, P[k].index((m, x))))
        n.save("g%d" % k)
    n.sheet("z", 10)
    for i, (k, sc) in enumerate(((0, 11), (1, 21), (1, 23), (2, 19), (3, 13), (3, 16))): jump(k, sc, 1, 1); n.save("boss%d" % i); here("boss%d" % i)
    jump(0, 1); n.wr((0xD020, 5), (0xD021, 12), (0xD009, 1), (0xFF95, 11)); n.n.run(150); n.n.press("start", 5, 100); n.save("burg"); n.sheet("z2", 7)
