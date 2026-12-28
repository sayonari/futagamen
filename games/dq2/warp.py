"""確認・撮影用：好きなマップの好きな場所へ飛ぶ．
階段に乗ってマップ番号（$31）が変わったコマで，マップ番号と現在地（$16,$17 と，その写し $28,$29，画素単位の $2A〜$2D）を
書き換えると，ゲームがその場所を読み込んで描く．前提：.cache/dq2/warp.st（ローレシア城 1 階の階段の 1 歩下に立った状態）．
無ければ make_warp() が電源投入から操作して作る．"""
import os, pickle, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT

C = os.path.join(ROOT, ".cache", "dq2")
X, Y, MAP = 0x16, 0x17, 0x31


def goto(nes, path):
    for tx, ty in path:
        for _ in range(60):
            x, y = int(nes.ram[X]), int(nes.ram[Y])
            if (x, y) == (tx, ty): break
            d = "right" if x < tx else "left" if x > tx else "down" if y < ty else "up"
            nes.hold(d); nes.run(17); nes.pad = 0; nes.run(16)


def keys(nes, s):
    for k in s.split():
        if k[0] == "w" and k[1:].isdigit(): nes.run(int(k[1:]))
        else: nes.press(k, 4, 14)


def make_warp(nes):
    """電源投入 → 名前「ああああ」（話す速さは FAST）→ 王様たちの話 → 玉座の間の階段を降り，1 歩下へ"""
    nes.run(200); nes.press("start", 5, 62); nes.press("right", 5, 20); nes.press("start", 5, 62)
    for _ in range(4): nes.press("a", 5, 62)
    nes.run(60)
    for _ in range(80): nes.press("a", 5, 60)
    keys(nes, "b b w60")
    assert nes.ram[MAP] == 2, "玉座の間に出られなかった"
    goto(nes, [(6, 6), (3, 6)])
    nes.hold("down"); nes.run(16); nes.pad = 0; nes.run(90)
    assert nes.ram[MAP] == 3
    nes.hold("down"); nes.run(16); nes.pad = 0; nes.run(30)
    nes.hold("up"); nes.run(16); nes.pad = 0; nes.run(90)        # 王様が話しかけてくる
    for _ in range(4): keys(nes, "a w60")
    keys(nes, "b w20 b w20 b w30")
    assert (int(nes.ram[X]), int(nes.ram[Y]), int(nes.ram[MAP])) == (15, 2, 3)
    st = nes.save_state(); pickle.dump(st, open(os.path.join(C, "warp.st"), "wb"))
    return st


def warp_state(nes):
    p = os.path.join(C, "warp.st")
    if os.path.exists(p): return pickle.load(open(p, "rb"))
    os.makedirs(C, exist_ok=True)
    return make_warp(nes)


def warp(nes, S, m, x, y, frames=150, pokes=()):
    """マップ m の (x,y) に立った状態にする．画面の左上のマスは (x-8, y-7)"""
    nes.pad = 0; nes.load_state(S); nes.run(1)
    for a, v in pokes: nes.poke(a, v)
    nes.hold("up")
    for _ in range(120):
        nes.run(1)
        if nes.ram[MAP] != 3: break
    nes.pad = 0
    assert nes.ram[MAP] == 2, "階段でマップが変わらなかった"
    for a, v in ((MAP, m), (X, x), (Y, y), (0x28, x), (0x29, y), (0x2A, x * 16 & 255), (0x2B, x * 16 >> 8), (0x2C, y * 16 & 255), (0x2D, y * 16 >> 8)):
        nes.poke(a, v)
    nes.run(frames)
    return nes.frame.copy()
