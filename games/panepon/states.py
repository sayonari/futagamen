"""パネルでポンの確認用の状態を作る： python3 games/panepon/states.py → .cache/panepon/ に
  menu（1PLAYER GAME の一覧），endless，score，stage，puzzle（1-01），vs（1 人用 VS の 1 戦め），pzclear（1-01 を解いた画面），pz_play（1-02 の途中．盤面を書きかえて試す台），mid（エンドレスを 1 分ほど遊んだ所），vsmid（おじゃまが たまった VS），over（エンドレスで負けた画面）"""
import os, pickle, random, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
import numpy as np
from nesrun import Nes, ROOT
DIR = os.path.join(ROOT, ".cache", "panepon"); os.makedirs(DIR, exist_ok=True); n = Nes(game="panepon")
b = lambda a: int(n.peek(0x7E0000 + a)[0]); w = lambda a: b(a) | b(a + 1) << 8
def sv(k): pickle.dump(n.save_state(), open(os.path.join(DIR, k + ".st"), "wb"))
def ld(k): n.load_state(pickle.load(open(os.path.join(DIR, k + ".st"), "rb"))); n.run(1)
def seq(s):
    for x in s.split(): k, c = x.split(":"); n.run(int(c)) if k == "w" else n.press(k, int(c), 2)
def bd(base=0x17B0): return np.frombuffer(n.peek(0x7E0000 + base, 192).tobytes(), "<u2").reshape(12, 8)[:, :6].copy()
def put(f, base=0x17B0):      # 盤面を書く（確認用の状態づくりと試験だけ．下画面では書かない）
    for y in range(12):
        for x in range(6): n.poke(0x7E0000 + base + y * 16 + x * 2, int(f[y][x])); n.poke(0x7E0001 + base + y * 16 + x * 2, 0)
def rows(s): r = s.split("/"); return [[0] * 6] * (12 - len(r)) + [[".RGCYPB".index(c) for c in q] for q in r]
def play_on(): return w(0x2A2) == 4 and w(0x2A4) == 0
def goto(y, x, tick=None):      # カーソルを（段，左の列）へ
    for _ in range(60):
        cx, cy = b(0x3A6) - 1, b(0x3AA) - 3
        if cy == y and cx == x: return True
        n.hold("left" if cx > x else "right" if cx < x else "up" if cy > y else "down"); [step(tick) for _ in range(2)]; n.pad = 0; [step(tick) for _ in range(4)]
    return False
def step(tick=None): n.run(1); tick and tick()
def press(k, c, after, tick=None): n.hold(k); [step(tick) for _ in range(c)]; n.pad = 0; [step(tick) for _ in range(after)]
def fall(f):
    f = f.copy()
    for x in range(6): k = [v for v in f[:, x] if v]; f[:, x] = [0] * (12 - len(k)) + k
    return f
def match(f):
    m = np.zeros(f.shape, bool)
    for y in range(12):
        for x in range(6):
            v = f[y, x]
            if v and x < 4 and f[y, x + 1] == v == f[y, x + 2]: m[y, x:x + 3] = 1
            if v and y < 10 and f[y + 1, x] == v == f[y + 2, x]: m[y:y + 3, x] = 1
    return m
def sim(f):
    c = []; f = fall(f)
    while match(f).any(): m = match(f); c.append(int(m.sum())); f[m] = 0; f = fall(f)
    return c, f
def moves(f):
    o = []
    for y in range(1, 12):
        for x in range(5):
            if f[y, x] == f[y, x + 1] or max(f[y, x], f[y, x + 1]) > 7: continue
            g = f.copy(); g[y, x], g[y, x + 1] = f[y, x + 1], f[y, x]; c, _ = sim(g)
            if c: o.append((len(c), sum(c), y, x))
    return sorted(o, reverse=True)
def autoplay(frames, rnd, tick=None):      # 適当に上手に遊ぶ
    t = n.frames
    while n.frames - t < frames and w(0x2A2) == 4:
        f = bd(); f = np.where(f <= 7, f, 8 + np.arange(72).reshape(12, 6)).astype(int); m = moves(f)
        if m: y, x = m[0][2:]
        else:
            h = [int((f[:, x] > 0).sum()) for x in range(6)]; d = [x for x in range(5) if abs(h[x] - h[x + 1]) > 1]; x = d[0] if d else rnd.randint(0, 4); y = 12 - max(h[x], h[x + 1]) if d else rnd.randint(7, 11)
        if goto(max(1, y), x, tick): press("a", 2, 8, tick)
def puzzle(k):      # k 番めの問題を始める（1〜120）
    ld("pzclear"); n.poke(0x7E0350, k - 1); n.press("a", 3, 30)
    if w(0x350) != k: n.poke(0x7E0350, k)      # 60 番の次だけは，ゲームが番号を進めない
    n.run(410); assert play_on() and w(0x350) == k
if __name__ == "__main__":
    seq("w:800 start:5 w:200 a:5 w:200 a:5 w:120"); sv("menu"); down = "down:4 w:30 "; P = "a:5 w:160 a:5 w:120 a:5 w:120 a:5 w:200 w:330"
    for k, s in (("endless", P), ("score", down + P + " w:300"), ("stage", down * 2 + "a:5 w:160 a:5 w:120 a:5 w:120 a:5 w:120 a:5 w:200 start:5 w:660"), ("puzzle", down * 3 + "a:5 w:160 a:5 w:120 a:5 w:120 a:5 w:120 a:5 w:420"), ("vs", down * 4 + "a:5 w:160 a:5 w:120 a:5 w:120 a:5 w:120 a:5 w:200 start:5 w:240 a:5 w:120 start:5 w:900")):
        ld("menu"); seq(s); t = 0
        while not play_on() and t < 900: n.run(1); t += 1
        print(k, "場面", w(0x2A2), w(0x2A4), "種類", b(0x9FF7)); sv(k)
    ld("puzzle"); goto(11, 1); n.press("a", 2, 0)
    while w(0x2A4) != 0x10: n.run(1)
    n.run(60); sv("pzclear"); n.press("a", 3, 440); sv("pz_play")
    rnd = random.Random(2); ld("endless"); autoplay(3600, rnd); sv("mid")
    while w(0x2A2) == 4: n.hold("r"); n.run(1)
    n.pad = 0; n.run(400); sv("over"); ld("vs"); rnd = random.Random(1)
    for i in range(400):      # おじゃまが 2 つぶん たまった所
        autoplay(20, rnd)
        if ((bd() & 0xF00) == 0x400).sum() >= 9 and w(0x2A2) == 4: break
    print("VS", w(0x2A2), "おじゃま", int(((bd() & 0xF00) == 0x400).sum())); sv("vsmid")
