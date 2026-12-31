"""F-ZERO の運転手：ゲームが持っている道すじの表（$7E1200／$7E1400）を目標に，ボタン操作だけで走る．状態づくりと試験（states.py，test_race.py）が使う"""
import math, os, pickle, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT
import numpy as np
C = os.path.join(ROOT, ".cache", "fzero"); os.makedirs(C, exist_ok=True)
n = Nes(game="fzero")
def w(a): b = n.peek(a, 2); return int(b[0]) | int(b[1]) << 8
def u(a): return int(n.peek(a)[0])
def save(s): pickle.dump(n.save_state(), open(os.path.join(C, s + ".st"), "wb"))
def load(s): n.run(1); n.load_state(pickle.load(open(os.path.join(C, s + ".st"), "rb")))
def menu():
    """グランプリの，車を決めてリーグを選ぶ画面まで"""
    n.run(300); n.press("start", 5, 100); n.press("start", 5, 100); n.press("b", 5, 100); n.press("b", 5, 100)
def enter(course):
    """リーグの画面から，コースの番号（0〜14）を書いてレースの頭（走り出せる所）まで"""
    n.press("b", 5, 20); n.poke(0x7E0053, course)
    for i in range(1200):
        n.run(1)
        if u(0x7E0054) == 2 and u(0x7E0055) == 3 and u(0x7E00C2): return True
    return False
class Driver:
    def __init__(s):
        k = u(0x7E00AD); q = np.frombuffer(n.peek(0x7E1200, 0x400).tobytes(), "<u2").astype(int); s.k = k; s.p = [(q[i], q[256 + i]) for i in range(k + 1)]
    def step(s, look=520, frames=2):
        x, y = w(0x7E0B70), w(0x7E0B90); i = u(0x7E0D00); d = 0; j = i
        while True:
            j = (j + 1) % (s.k + 1); d = math.hypot(s.p[j][0] - x, s.p[j][1] - y)
            if d > look or (j - i) % (s.k + 1) > 8: break
        px, py = s.p[(j - 1) % (s.k + 1)]; tx, ty = s.p[j]; L = math.hypot(tx - px, ty - py) or 1; side = ((x - px) * (ty - py) - (y - py) * (tx - px)) / L      # 道すじからの横のずれ
        s.i2 = max(-160, min(160, getattr(s, "i2", 0) * 0.98 + side * 0.03)) if abs(side) < 200 else 0; k2 = side * 0.6 + s.i2; tx -= (ty - py) / L * k2; ty += (tx - px) / L * k2
        e = (math.atan2(tx - x, y - ty) - u(0x7E0BD1) / 192 * 2 * math.pi + math.pi) % (2 * math.pi) - math.pi
        b = ["b"] if abs(e) < 0.8 or w(0x7E0B20) < 0x300 else []
        if abs(e) > 0.05: b.append("right" if e > 0 else "left")
        if abs(e) > 0.45: b.append("r" if e > 0 else "l")
        n.hold(*b); n.run(frames)
