"""解析と試験の台：状態を読みこみ，ボタンを押し，画面を並べて残す（.cache/sweethome/）．
  s = Sim("play"); s.p("a", 30); s.p("right", 20, hold=40); s.snap(); s.sheet("x"); s.save("y")"""
import os, pickle, sys
H = os.path.dirname(os.path.abspath(__file__)); R = os.path.dirname(os.path.dirname(H)); sys.path.insert(0, os.path.join(R, "tools"))
import numpy as np
from PIL import Image
from nesrun import Nes
C = os.path.join(R, ".cache", "sweethome")


class Sim:
    def __init__(s, state=None, core=None):
        s.n = Nes(game="sweethome", **({"core": core} if core else {})); s.fr = []; s.n.run(3)
        if state: s.load(state)
    def load(s, k): s.n.load_state(pickle.load(open(os.path.join(C, k + ".st"), "rb"))); s.n.run(1); return s
    def save(s, k): pickle.dump(s.n.save_state(), open(os.path.join(C, k + ".st"), "wb"))
    def w(s, k): s.n.run(k); return s
    def p(s, b, after=12, hold=5): s.n.hold(*b.split("+")); s.n.run(hold); s.n.pad = 0; s.n.run(after); return s
    def snap(s): s.fr.append(s.n.frame.copy()); return s
    def sheet(s, name, cols=5, z=1):
        f = s.fr; r = -(-len(f) // cols); o = np.zeros((r * 244, min(cols, len(f)) * 260, 3), np.uint8) + 90
        for i, q in enumerate(f): o[i // cols * 244:i // cols * 244 + 240, i % cols * 260:i % cols * 260 + 256] = q
        im = Image.fromarray(o); im = im.resize((im.width * z, im.height * z), 0) if z != 1 else im; im.save(os.path.join(C, name + ".png")); s.fr = []; return os.path.join(C, name + ".png")
    def m(s, a, n=1): b = s.n.peek(a, n); return int(b[0]) if n == 1 else b.tobytes()
    def warp(s, r, x, y, who=None, wait=150):
        """いまの人（と同じ組）を 部屋 r のマス (x, y) へ．部屋の読みこみはゲーム自身にさせる"""
        n = s.n; c = s.m(0x6179); g = [c]; a = s.m(0x616A + c)
        if a in (1, 2): g.append(s.m(0x616F + c))
        if a == 2: g.append(s.m(0x6174 + c))
        for k in g:
            n.wpoke(0x61FD + k, r); px, py = x * 16 + 8, y * 16 + 8
            for base, v in ((0x69CA, px >> 8), (0x6A38, px & 255), (0x6AA6, py >> 8), (0x6B14, py & 255)): n.wpoke(base + k, v)
            n.poke(0x451 + k, px >> 8); n.poke(0x46C + k, px & 255); n.poke(0x4A2 + k, py >> 8); n.poke(0x4BD + k, py & 255)
        n.wpoke(0x658A + c, 1); n.poke(0x52, 0); n.poke(0x53, 0); n.poke(0x51, 1); s.w(wait); return s
    def pos(s): c = s.m(0x6179); return s.m(0x4B), (s.m(0x451 + c) << 8 | s.m(0x46C + c)) >> 4, (s.m(0x4A2 + c) << 8 | s.m(0x4BD + c)) >> 4
    def seq(s, t):
        """"a:5,60 right:40 shot" 名前:押すコマ,待つコマ"""
        for q in t.split():
            if q == "shot": s.snap(); continue
            k, _, v = q.partition(":"); v = [int(x) for x in v.split(",")] if v else []
            if k == "w": s.w(v[0])
            else: s.p(k, v[1] if len(v) > 1 else 12, v[0] if v else 5)
        return s
