"""FF5 の確認用の状態を作る（作った状態．話を通した物ではない）： python3 games/ff5/states.py [地図番号,横,縦 …]
  何も付けなければ，はじめから自動で世界の地図まで進めて start.st を置き，そこから mid_town・mid_world（第1世界）・w1_world（第2）・late_town・late_world（第3）・b<番号>（戦い）を作る．地図番号を付けると s<番号>.st
仕組み：テントを使うと動く場面の「待つ」命令の間に，読み取り位置（$0BD6〜8）を自分で書いた命令の列（$7EF000）へ向ける．下画面の中では使わない"""
import os, pickle, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT
import gamelib
C = os.path.join(ROOT, ".cache", "ff5"); os.makedirs(C, exist_ok=True); n = Nes(game="ff5"); ROM = n.peek(0xD15500, 30), [n.peek(0xD17000 + i * 80, 80) for i in range(4)]
W0 = [0x1D, 0x17, 0x1C, 0x1E, 0x23, 0x25]; W1 = W0 + [0x27, 0x2F, 0x31, 0x35, 0x39, 0x3C, 0x49, 0x4D, 0x55]; W2 = W1 + [0x58, 0x5B, 0x5F, 0x64, 0x66, 0x6B, 0x6F, 0x72, 0x75, 0x79]; EARLY = (21, 0, 1, 2, 8, 9, 10)


def save(k): pickle.dump(n.save_state(), open(os.path.join(C, k + ".st"), "wb"))
def load(k): n.load_state(pickle.load(open(os.path.join(C, k + ".st"), "rb"))); n.run(1)
def w16(a, v): n.poke(a, v & 255); n.poke(a + 1, v >> 8)
def word(a): b = n.peek(a, 2); return int(b[0]) | int(b[1]) << 8


def script(code, wait):
    n.poke(0x7E0ADA, 0)
    for i, b in enumerate(code + [0xFF]): n.poke(0x7EF000 + i, b)
    n.poke(0x7E0BD6, 0xFF); n.poke(0x7E0BD7, 0xEF); n.poke(0x7E0BD8, 0x7E); n.run(wait); n.poke(0x7E0B46, 0); n.poke(0x7E0B44, 0); n.run(20)


def warp(m, x, y): return [0xE0, m & 255, (m >> 8) | 0x80, (0x80 | x) if m > 4 else x, y, 0]


def first():
    n.run(300); free = 0
    for i in range(1500):
        n.press("a", 4, 16)
        if i % 6 == 5 and i < 480: n.press("start", 4, 10)
        if i > 480 and i % 3 == 0: n.hold(("up", "left", "down", "right")[i // 12 % 4]); n.run(12); n.pad = 0
        free = free + 1 if i > 480 and word(0x7E0AD6) == 0 and n.peek(0x7E1F03)[0] == 0xC0 and not n.peek(0x7E0B58)[0] and n.peek(0x7E0ADC)[0] in (0, 1) and n.peek(0x7E0AD8)[0] > 100 else 0
        if free > 25: break
    save("start"); n.run(60); n.poke(0x7E0640, 0xF0); n.poke(0x7E0740, 9)
    for b, w in (("x", 90), ("a", 60), ("a", 40), ("a", 40)): n.press(b, 5, w)
    n.press("a", 4, 1)
    for _ in range(600):
        n.run(1)
        if n.peek(0x7E0BDE)[0] == 0x74 and n.peek(0x7E0BD8)[0] == 0xC9: break
    save("inj")


def make(name, code, lv, jobs, flags, late=False, wait=600):
    load("inj")
    for i in range(4):
        a = 0x7E0500 + i * 80
        for k, v in enumerate(ROM[1][i]): n.poke(a + k, v)
        n.poke(a, (int(ROM[1][i][0]) & 8) | (0, 1, 4 if late else 2, 3)[i]); n.poke(a + 1, jobs[i]); n.poke(a + 2, lv + i % 3); hp = 300 + lv * 20 + i * 17; mp = 30 + lv * 3; w16(a + 6, hp); w16(a + 8, hp); w16(a + 10, mp); w16(a + 12, mp); n.poke(a + 0x3A, 1 + i % 2); w16(a + 0x3B, 5 + i * 4)
        for j in range(22): w16(0x7E0843 + i * 44 + j * 2, ((i * 5 + j * 3) % 5 if late or j < 14 else 0) << 12 | (j * 7 + i * 11) % 60)
    for i, v in enumerate(ROM[0]): n.poke(0x7E0990 + i, v)
    for k in range(3): n.poke(0x7E0840 + k, sum(1 << (7 - (j & 7)) for j in range(22) if j >> 3 == k and (late or j in EARLY)))
    for k, v in enumerate((0x24, 0x50, 0x81, 0x02)): n.poke(0x7E0960 + k, v)
    for k in flags: a = 0x7E0A14 + (k >> 3); n.poke(a, int(n.peek(a)[0]) | 1 << (k & 7))
    script(code, wait); save(name)


if len(sys.argv) > 1:
    for a in sys.argv[1:]: m, x, y = map(int, a.split(",")); make("s%d" % m, warp(m, x, y), 25, (0, 8, 9, 2), W1)
else:
    first(); J = (0, 8, 9, 2); K = (5, 13, 12, 4)
    make("mid_town", warp(64, 30, 30), 12, J, W0); make("mid_world", warp(0, 158, 147), 12, J, W0); make("w1_world", warp(1, 140, 120), 25, J, W1)
    make("late_world", warp(2, 150, 140), 42, K, W2, True); make("late_town", warp(378, 20, 20), 42, K, W2, True)
    for b in (0, 1, 5, 18, 46, 53): make("b%d" % b, [0xBD, b, 0xFF], 20, J, W0, wait=700)
