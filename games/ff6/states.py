"""FF6 の確認用の状態を作る（作った状態．話を通した物ではない）： python3 games/ff6/states.py [地図番号,横,縦 …]
  何も付けなければ，はじめから自動で町の戦いまで進めて town.st と fight.st を置き，そこから mid_town・mid_world・late_town・late_world・battle_<番号> を作る
  地図番号を付けると，その地図へ移った s<番号>.st を作る
仕組み：場面を動かす命令の列（イベント）を，使われていない本体 RAM（$7EB000）に書き，読み取り位置（$E5〜$E7）をそこへ向ける．戻り先（$0594）も入れておくと，終わったあと普通に歩ける．下画面の中では使わない"""
import os, pickle, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT
C = os.path.join(ROOT, ".cache", "ff6"); os.makedirs(C, exist_ok=True); n = Nes(game="ff6")
PAL = [2, 1, 4, 4, 0, 0, 0, 3, 3, 4, 5, 3, 3, 5]
STORY = [1, 3, 4, 8, 0x10, 0x16, 0x1A, 0x1E, 0x1F, 0x44, 0x45, 0x46, 0x53]
LATER = [0x5D, 0x6A, 0x70, 0x76, 0x79, 0x238, 0x89, 0x90, 0x99, 0x9D, 0xA4, 0xB3, 0xAC, 0xC7, 0xCA, 0xCC]


def save(k): pickle.dump(n.save_state(), open(os.path.join(C, k + ".st"), "wb"))
def load(k): n.load_state(pickle.load(open(os.path.join(C, k + ".st"), "rb"))); n.run(1)
def w16(a, v): n.poke(a, v & 255); n.poke(a + 1, v >> 8)


def bit(k, on=True):
    a = 0x7E1E80 + (k >> 3); v = int(n.peek(a)[0]); n.poke(a, v | 1 << (k & 7) if on else v & ~(1 << (k & 7)))


def event(code, wait):
    for i, v in enumerate(code + [0xFE]): n.poke(0x7EB000 + i, v)
    for i, v in enumerate((0, 0, 0xCA, 0, 0, 0xCA)): n.poke(0x7E0594 + i, v)
    n.poke(0x7E05C7, 1); n.poke(0x7E00E8, 3); n.poke(0x7E00E9, 0); n.poke(0x7E00E5, 0); n.poke(0x7E00E6, 0xB0); n.poke(0x7E00E7, 0x7E); n.run(wait)


def warp(m, x, y): event([0x6A, m & 255, (m | 0x800) >> 8, x, y, 0, 0x96, 0x3A], 300)
def battle(k): event([0x4D, k, 0x3F], 430)


def first():
    town = 0; n.run(300); [(n.press("start", 5, 300)) for _ in range(2)]
    for i in range(420):
        b = n.peek(0x7E1503)[0]; n.press("a", 4, 16)
        if not n.peek(0x7E1EB9)[0] & 0x80 and b == 0xC0 and not n.peek(0x7E1EB9)[0]:
            town += n.peek(0x7E0082)[0] == 19
            if town == 2: save("town")      # 町に入って1歩目．先へ進むと番兵との戦いの直前になり，ほかの場面へ移れない
            n.hold("up"); n.run(40); n.pad = 0
        if b == 0xC1 and town > 2: n.run(200); save("fight"); break


def make(party, late):
    load("town"); n.run(60); c = []
    for k in range(14): c += [0x7F, k, k, 0x40, k, k, 0x3D, k, 0x37, k, k, 0x43, k, PAL[k], 0xD4, 0xE0 + k, 0xD4, 0xF0 + k]
    event(c + sum([[0x3F, k, 0] for k in range(16)], []) + sum([[0x3F, k, 1] for k in party], []) + [0x46, 1, 0x45, 0x47], 300)
    for k in range(16): n.poke(0x7E1614 + k * 37, 0); n.poke(0x7E1615 + k * 37, 0)
    for k in range(14):
        a = 0x7E1600 + k * 37; hp, mp = (900 + k * 90, 300) if late else (380 + k * 13, 70); n.poke(a + 8, (38 if late else 16) + k % 3); w16(a + 9, hp); w16(a + 11, hp); w16(a + 13, mp); w16(a + 15, mp)
    for i in range(4): n.poke(0x7E1A69 + i, (0x3FFFFFF if late else 0x2F) >> 8 * i & 255); n.poke(0x7E161E + party[i] * 37, i)
    n.poke(0x7E1D28, 255 if late else 7); n.poke(0x7E1CF7, 255 if late else 7)
    for k in range(12):
        for s in range(54): n.poke(0x7E1A6E + k * 54 + s, 255 if (s * 7 + k * 3) % 5 < (3 if late else 1) else (s * 13 + k * 17) % 100 if (s + k) % 3 == 0 else 0)
    for i, x in enumerate((0xE9, 0xEA, 0xF0, 0xF1, 0xF2, 0xFD, 0xFE)): n.poke(0x7E1869 + i, x); n.poke(0x7E1969 + i, 9 + i * 7)
    for k in STORY + (LATER if late else []): bit(k)
    for k in ((0, 1, 3, 7, 8, 10, 12, 13) if late else (3, 7, 8, 9, 10, 12, 13)) + (14, 15): bit(0x2F0 + k, False)
    for k in (14, 15): bit(0x2E0 + k, False); n.poke(0x7E1850 + k, 0)


if len(sys.argv) > 1:
    for a in sys.argv[1:]: m, x, y = map(int, a.split(",")); load("mid_town"); warp(m, x, y); save("s%d" % m)
else:
    first()
    for k, party, late, town, world in (("mid", (0, 1, 4, 5), 0, (0x4B, 30, 30), (0, 100, 110)), ("late", (0, 2, 5, 6), 1, (0x9E, 30, 30), (1, 146, 205))):
        make(party, late); warp(*town); n.run(60); save(k + "_town"); warp(*world); n.run(60); save(k + "_world")
        for b in ((20, 64, 22) if not late else (89, 138, 151, 96)): load(k + "_town"); battle(b); save("battle_%d" % b)
