"""試験用：ボスの部屋の近くから始まる写しの ROM を .cache に作り（元の ROM は変えない），ボス戦の場面を作る．
  python3 games/akumajou/bossrig.py        … .cache/akumajou/boss<面>.st （むち・ハートは作った状態）"""
import os, pickle, sys
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path.insert(0, os.path.join(R, "tools"))
C = os.path.join(R, ".cache", "akumajou")
# 面: (y, 画面の番号, 画面の中の x, 部屋, 歩く向き)
AT = {3: (0xC0, 1, 0x80, 0, "right"), 6: (0x90, 0, 0x80, 1, "left"), 9: (0x70, 4, 0x80, 0, "right"), 12: (0xB0, 3, 0x80, 0, "right"), 15: (0xC0, 0, 0x80, 1, "left"), 18: (0xB0, 0, 0x80, 1, "left")}


def patched():
    d = bytearray(open(os.path.join(R, "roms", "akumajou.nes"), "rb").read())
    for s, (y, sc, x, r, _) in AT.items(): o = 16 + 0x1C000 + 0xA02 + s * 2; d[o] = y | sc; d[o + 1] = x | r
    p = os.path.join(C, "boss_test.nes"); open(p, "wb").write(d); return p


def goto(n, s):
    """遊んでいる場面から，面 s を正しい絵で始める（面をこえたときの処理を呼ぶ）"""
    n.poke(0x29, s); n.poke(0x19, 8); n.poke(0x18, 0xC); k = 0
    for _ in range(400):
        n.run(5); r = n.ram
        if r[0x18] == 5 and r[0x45] == 64 and r[0x28] == s and r[0x434]: k += 1
        if k > 6: return True
    return False


def start(n, easy=False):
    n.run(300)
    if easy: n.press("select", 5, 30)
    n.press("start", 6); n.run(900)


if __name__ == "__main__":
    from nesrun import Nes
    from PIL import Image
    import numpy as np
    n = Nes(rom=patched()); fr = []
    for easy in (0, 1):
        n.lib.retro_reset(); start(n, easy); base = n.save_state(); print("やさしい" if easy else "ふつう", "旗", n.ram[0x1C] & 1)
        for s in AT:
            n.load_state(base); goto(n, s); n.poke(0x70, 2); n.poke(0x71, 90); k = 0; n.hold(AT[s][4])
            while not n.ram[0x48] and k < 600: n.run(4); n.poke(0x45, 64); n.poke(0x5B, 200); k += 4
            n.pad = 0
            for _ in range(40): n.run(5); n.poke(0x45, 64)
            r = n.ram.astype(int); print(s, "始まり", k, "場所", r[0x40] + r[0x41] * 256, r[0x3F], "敵", [(i, hex(r[0x434 + i] & 0x7F), hex(r[0x31C + i]), r[0x584 + i]) for i in range(0x1C) if r[0x434 + i] and r[0x31C + i]], "HP", r[0x1A9])
            pickle.dump(n.save_state(), open(os.path.join(C, "boss%d%s.st" % (s, "e" if easy else "")), "wb")); fr.append(n.frame.copy())
    Image.fromarray(np.vstack([np.hstack(fr[:6]), np.hstack(fr[6:])])).save(os.path.join(C, "boss.png"))
