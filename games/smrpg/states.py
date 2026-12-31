"""いろいろな部屋の状態を作る（下画面の確認用）： python3 games/smrpg/states.py [部屋（16進） 横 縦] …  → .cache/smrpg/R<部屋>.st
はじめから遊んで3つめの部屋の手前まで進み（.cache/smrpg/pre5.st），出口の行き先を書き替えた写しの ROM（.cache の中だけ．すぐ消す）で，その部屋へ入る．
横・縦は人物データの升目（宝箱と同じ数を入れると，その下に立つ）．例： 0CC 4 28 ／ 057 3 61 ／ 079 7 90"""
import os, pickle, subprocess, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT
import gamelib
C = os.path.join(ROOT, ".cache", "smrpg"); os.makedirs(C, exist_ok=True); PRE = os.path.join(C, "pre5.st")
def w(n, a): b = n.peek(a, 2); return int(b[0]) | int(b[1]) << 8
def go(n, s):
    for op in s.split():
        k, _, v = op.partition(":"); n.pad = 0
        if k != "w": n.hold(*k.split("+"))
        n.run(int(v)); n.pad = 0
def first():
    n = Nes(game="smrpg"); go(n, "w:600 " + "start:5 w:30 a:5 w:80 " * 47 + "w:30 w:25" + " right+up:60 w:20" * 3 + " right+up:50 w:20 left+down:40 w:20 right:20 up:30 right+up:50 w:100"); keep = []
    pickle.dump(n.save_state(), open(os.path.join(C, "r2.st"), "wb"))
    for i in range(1500):      # 敵と戦いながら，奥の扉まで歩く
        x, y = w(n, 0x4002000) // 16, w(n, 0x4002002) // 16
        if x < 100 or y > 1000: go(n, "a:4 w:16")
        else:
            keep = (keep + [n.save_state()])[-3:]; d = (757 - y) * 2 - (x - 144); go(n, ("right" if d > 16 else "up" if d < -16 else "right+up") + ":5")
            if i % 7 == 0: go(n, "a:3 w:2")
        if w(n, 0x5000030) != 4: pickle.dump(keep[0], open(PRE, "wb")); return True
    return False
def enter(l, x, y):
    g = gamelib.game("smrpg"); raw = bytearray(open(g["rom_path"], "rb").read()); a = raw[0x1D2D6C] | raw[0x1D2D6D] << 8; o = 0x1D0000 + a; raw[o] = l & 255; raw[o + 1] = raw[o + 1] & 0xFE | l >> 8; raw[o + 5] = x; raw[o + 6] = y
    f = os.path.join(C, "patched_%03X.sfc" % l); open(f, "wb").write(raw); n = Nes(rom=f); os.remove(f); n.run(5); n.load_state(pickle.load(open(PRE, "rb"))); n.hold("right", "up")
    for _ in range(80):
        if w(n, 0x5000030) != 4: break
        n.run(1)
    n.pad = 0; n.run(230); pickle.dump(n.save_state(), open(os.path.join(C, "R%03X.st" % l), "wb")); n.screenshot(os.path.join(C, "R%03X.png" % l), 1); print("%03X" % l, w(n, 0x5000030) == l)
if __name__ == "__main__":
    a = sys.argv[1:]
    if a[:1] == ["--first"]: print("はじめの部屋", first())
    elif len(a) == 3: enter(int(a[0], 16), int(a[1]), int(a[2]))
    if len(a) != 3 and a[:1] != ["--first"]:
        if not os.path.exists(PRE): subprocess.run([sys.executable, __file__, "--first"])
        for i in range(0, len(a), 3): subprocess.run([sys.executable, __file__] + a[i:i + 3])
