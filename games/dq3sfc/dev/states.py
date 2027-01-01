"""確認用の途中保存を作る（.cache/dq3sfc/）： python3 games/dq3sfc/dev/states.py [all]
はじめから夢の中を通って目をさまし，王さまに会うところまで進めた q11 を作る．そのあとは，ゲームの中の場面づくりの手順（$C8F7E5）で旗を立て，
足もとのマスを「出入り口」に書きかえて各地へ移り，仲間・持ち物をメモリに書いて用意する（作った状態．通しではない）"""
import os, pickle, random, sys
H = os.path.dirname(os.path.realpath(__file__)); R = os.path.dirname(os.path.dirname(os.path.dirname(H))); sys.path[:0] = [os.path.join(R, "tools"), os.path.dirname(H)]
from nesrun import Nes
import dq3, gamelib
from mini65816 import Cpu, Stop
C = os.path.join(R, ".cache", "dq3sfc"); os.makedirs(C, exist_ok=True); ROM = gamelib.rom_bytes(gamelib.game("dq3sfc")); M = dq3.Rom(ROM); n = Nes(game="dq3sfc")
CH = 0x7E3925


def go(t):
    for op in t.split():
        k = 1
        if "*" in op: k, op = op.split("*")
        f = op.split(":")
        for _ in range(int(k)):
            if f[0] == "w": n.run(int(f[1]))
            else: n.hold(*f[0].split("+")); n.run(int(f[1])); n.pad = 0; n.run(int(f[2]) if len(f) > 2 else 1)
def save(k): pickle.dump(n.save_state(), open(os.path.join(C, k + ".st"), "wb")); print("保存", k, info())
def load(k): n.load_state(pickle.load(open(os.path.join(C, k + ".st"), "rb"))); n.run(1)
def wr(a, *v):
    for i, x in enumerate(v): n.poke(a + i, x)
def r16(a): b = n.peek(a, 2); return int(b[0]) | int(b[1]) << 8
def w16(a, v): wr(a, v & 255, v >> 8)
def info(): return {"map": r16(0x7E99F9), "x": r16(0x7EC725), "y": r16(0x7EC765), "grp": int(n.peek(0x7E98AF)[0])}


# 出入り口（$C85A70，7 バイト）の番号 → 行き先（$C86A9A，5 バイト）の（地図，横，縦）
DEST = {i: tuple(M.f(0xC86A9A, 5, M.f(0xC85A70, 7, i, 5, 0x3FFC), o, m) for o, m in ((0, 0x3FF), (1, 0x7FC), (2, 0xFF8))) for i in range(1, 586)}
def _pair(i): p = M.f(0xC84CA2, 6, i, 4, 0x3FFC); return tuple(M.f(0xC84CA2, 6, p, o, k) for o, k in ((0, 0x3FF), (1, 0x7FC), (2, 0xFF8)))
DEST0 = {i: _pair(i) for i in range(1, 416)}      # 1マスの階段（$C84CA2，6 バイト．相手の番号を見る）
def warp(m, near=None, settle=150):
    """いる所（建物の中）のすべてのマスを，地図 m へ行く出入り口にして，1歩あるく"""
    c = [(3, i) for i, v in DEST.items() if v[0] == m and (near is None or v[1:] == near)] + [(0, i) for i, v in DEST0.items() if v[0] == m and (near is None or v[1:] == near)]
    for s in ("down", "up", "left", "right"):
        wr(0x7E98AF, 0, 0); base = r16(0x7E9A41); cnt = (r16(0x7E9AA1) & 255) * (r16(0x7E9AC1) & 255); d = n.peek(0x7F0000 + base, min(cnt * 2, 0x8000))
        for i in range(0, len(d), 2):
            if not d[i] & 8: n.poke(0x7F0000 + base + i, int(d[i]) | 8)
        cu = 0x7F0000 + r16(0x7EC825); n.poke(cu, int(n.peek(cu)[0]) & 0xF7); n.poke(0x7ECEE5, int(n.peek(0x7ECEE5)[0]) & 0xF7)
        w16(0x7E9C19, r16(0x7E9C19) | 1); w16(0x7E9CB9, c[0][0]); w16(0x7E9D59, c[0][1]); w16(0x7E9DF9, r16(0x7EC6E5)); w16(0x7E9E99, 0); w16(0x7E9F39, 0); w16(0x7E9FD9, 0x3FF); w16(0x7EA079, 0x3FF)
        go(s + ":24:100")
        if r16(0x7E99F9) == m: go("w:%d" % settle); return True
    print("移れない", m); return False
def stage(i):
    """場面づくりの手順 i（0 王さま … 42）を，記憶の写しで動かして，旗・持ち物・行った町だけを本物へ写す"""
    c = Cpu(ROM); c.ram[:] = bytes(n.ram); B = bytes(c.ram); p = 0xC8F7E5 + 5 * i
    try: c.call(M.l(p + 2), 3000000)
    except Stop as e: print("場面", i, "は途中まで", e)
    for j in list(range(0x3500, 0x3694)) + list(range(0x3725, 0x3925)):
        if c.ram[j] != B[j]: wr(0x7E0000 + j, c.ram[j])
def flag(a, m): wr(0x7E0000 + a, int(n.peek(0x7E0000 + a)[0]) | m)
def chests(*L):
    for i in L: a = 0x353A + (i >> 3); flag(a, 1 << (i & 7))
def m1(T, i): return M.b(T)[0] << 16 | M.w(T + 1 + 2 * i)
def member(k, name, job, fem, nat, lv, hp, mp, st, items, eq, more=()):
    """k 番目の人の 60 バイト．呪文は，その職業でレベルまでに覚える分＋more の職業の分"""
    q = M.b(m1(0xC424A9, job), 320); ex = q[15 + 3 * (lv - 2)] | q[16 + 3 * (lv - 2)] << 8 | q[17 + 3 * (lv - 2)] << 16 if lv > 1 else 0; kn = [0] * 10
    for j, l in ((job, lv),) + tuple(more):
        e = M.b(m1(0xC424A9, j), 15); p = e[11] | e[12] << 8 | e[13] << 16
        for i in range(e[14]):
            v = M.w(p + 2 * i)
            if v & 255 <= l: kn[v >> 11] |= 1 << (v >> 8 & 7)
    inv = {c: i for i, c in dq3.CHARS.items()}; W = lambda v: [v & 255, v >> 8]; fl = 0x1000 | nat << 6 | fem << 5
    b = [lv << 1 | 1, ex & 255, ex >> 8 & 255, ex >> 16] + W(hp[1]) + W(hp[0]) + W(mp[1]) + W(mp[0]) + list(st) + [0] * 5 + ([inv[c] for c in name] + [0xAC] * 5)[:5] + [0] * 4 + W(fl) + [job, 0, 0] + kn + [eq, len(items)] + (list(items) + [0] * 12)[:12]; assert len(b) == 60, len(b); wr(CH + 60 * k, *b)
def party(L):
    for k, m in enumerate(L): member(k, *m)
    w16(0x7E36E2, len(L)); w16(0x7E36E4, 0)
    for k in range(16): w16(0x7E36E8 + 2 * k, 0x3925 + 60 * k if k < len(L) else 0)
def bag(L):
    for i in range(40): t, c = L[i] if i < len(L) else (0, 0); wr(0x7E3725 + i, t); wr(0x7E3825 + i, c)
def gold(v): wr(0x7E3696, v & 255, v >> 8 & 255, v >> 16)
def fight(seed=1, steps=500):
    random.seed(seed)
    for _ in range(steps):
        go(random.choice(("left", "right", "up", "down")) + ":30:2")
        if n.peek(0x7E99D9)[0] == 5: go("w:200"); return True
    return False
LOW = [("そら", 8, 0, 2, 4, (38, 44), (12, 16), (31, 14, 22, 11, 9), [3, 63, 77, 184], 2), ("カリン", 0, 1, 1, 3, (40, 47), (0, 0), (30, 9, 26, 4, 6), [2, 63, 184], 2), ("ミナト", 3, 0, 45, 4, (22, 30), (20, 26), (11, 12, 16, 17, 10), [2, 61, 184, 185], 2), ("ルル", 2, 1, 34, 4, (16, 22), (26, 31), (6, 16, 12, 22, 12), [1, 61, 184], 2)]
MID = [("そら", 8, 0, 2, 22, (150, 168), (52, 60), (72, 48, 78, 32, 30), [7, 66, 102, 184, 187], 3), ("カリン", 0, 1, 1, 21, (171, 190), (0, 0), (92, 24, 92, 12, 20), [24, 66, 102, 184], 3), ("ミナト", 3, 0, 45, 22, (98, 120), (82, 104), (48, 50, 60, 56, 34), [22, 67, 102, 184], 3), ("ルル", 2, 1, 34, 21, (66, 82), (118, 131), (22, 66, 42, 78, 44), [8, 73, 133], 2)]
LATE = [("そら", 8, 0, 20, 41, (388, 402), (152, 166), (168, 120, 190, 86, 88), [30, 69, 104, 118, 186], 4), ("カリン", 0, 1, 1, 42, (466, 480), (0, 0), (222, 60, 230, 24, 44), [45, 82, 110, 147], 4), ("ミナト", 7, 0, 45, 33, (232, 270), (188, 212), (110, 124, 132, 140, 82), [32, 93, 106, 186], 3, ((3, 24),)), ("ルル", 6, 1, 18, 30, (210, 228), (60, 74), (96, 190, 108, 60, 120), [25, 68, 141, 208], 3, ((2, 30),))]
def base(P, g=0, st=(), B=()):
    load("q11"); w16(0x7E36E2, 1)
    for i in st: stage(i)
    party(P); gold(g); bag(B)
ONLY = [a for a in sys.argv[1:] if a != "all"]
if __name__ == "__main__":
    if not os.path.exists(os.path.join(C, "q11.st")) or "all" in sys.argv:
        go("w:600 start:5:100 a:5:100 a:5:100 7*a:5:100 3*left:5:10 a:5:200 480*a:5:45 3*up:100:20 396*a:5:45 right:20:5 up:120:20 left:12:5 up:60:20 264*a:5:45"); save("q4")
        go("4*b:5:60 up:700:60 4*a:5:80 12*a:5:80 down:60:20 down:200:20 left:60:20 down:200:20 right:60:20 down:200:20 right:60:20 down:200:20 20*a:5:60 down:60:20 4*a:5:40 right:60:20 down:60:20 right:100:10 down:200:20 left:60:20 down:200:20 right:60:20 down:200:20 right:60:20 down:200:20 20*a:5:60")
        go("left:120:20 up:16:4 left:60:4 down:200:20 left:60:20 down:200:20 down:200:20 left:60:20 down:200:20 right:100:20 down:200:20 left:200:20 down:200:20 right:200:20 down:60:20 20*a:5:60 up:12:4 left:75:5 down:100:20 right:16:4 down:150:20 down:200:20 left:60:20 down:200:20 right:100:20 down:200:20 left:200:20 down:200:20 2*a:5:60")
        go("96*a:5:60 4*b:5:60 down:100:20"); save("q9"); go("6*b:5:60 3*b:5:50 b:5:50 w:150 4*b:5:50 w:150 4*b:5:50 w:150 4*up:60:10 5*a:5:50 3*up:100:10"); go("2*up:100:10 a:5:60 a:5:60 18*a:5:50 b:5:60 down:100:10"); save("q11")
    base(LOW, 420, (0,)); warp(133); go("w:60"); save("e_town"); warp(52, (344, 437)); go("down:60:10 right:30:10"); save("e_world"); print(fight(3)); save("e_fight")
    # 中盤：船を手に入れたあと．ポルトガの沖に船を置く
    BM = ((166, 1), (167, 1), (184, 6), (186, 4), (187, 2), (208, 5), (22, 1), (64, 1), (180, 3)); SEEN = (68, 69, 90, 91, 92, 93, 94, 95, 96, 97)
    def mid(): base(MID, 8640, (14, 17, 18), BM); w16(0x7E350E, 62); w16(0x7E351A, 199)
    mid(); warp(72 + 168); save("m_cave"); print(fight(2)); save("m_fight"); mid(); wr(0x7E352C, 0x98); warp(80); save("m_night"); mid(); warp(52, (52, 197)); go("right:30:10"); save("m_world")
    mid(); warp(334 + 1); save("m_sugoroku"); mid(); warp(163); save("m_isis")
    # 終盤：下の世界
    BL = ((166, 1), (167, 1), (168, 1), (197, 1), (200, 1), (184, 9), (186, 6), (180, 5), (208, 12), (193, 1), (45, 1), (110, 1))
    def late(): base(LATE, 83210, (29, 30), BL); flag(0x3545, 4); flag(0x3544, 0x20); wr(0x7E3580, 255, 255, 255, 127); w16(0x7E350E, 196); w16(0x7E351A, 219)
    late(); warp(190); save("l_town"); warp(53, (224, 223)); go("left:30:10"); save("l_world"); print(fight(4)); save("l_fight"); late(); warp(202); save("l_castle"); late(); warp(62 + 227); save("l_altar")
