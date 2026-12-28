"""世界地図（256x256 マス）の絵を，ゲーム自身に描かせた画面をつなぎ合わせて作る．
バトランドの町から外へ出るとき，画面が暗くなっている間（出口を踏んでから 40 コマ目あたり）に
世界地図上の位置（$42,$43）を書き換えると，その場所の画面が描かれる．これを少しずつずらして全域を撮る．
主人公が重なるマスは，隣の画面から取る（どのマスも 2 回以上写るようにずらしてある）．
出力: .cache/dq4/world_full.png（4096x4096．ROM 由来の絵なので git には入れない）
前提: .cache/dq4/warp.st（町の出口を踏んで 40 コマ目の状態）．無ければ make_warp() が電源投入から操作して作る．
使い方: python3 games/dq4/capture_world.py [test]
"""
import os, pickle, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT

C = os.path.join(ROOT, ".cache", "dq4")
BOOT = ("w:200 w:200 start:5 w:120 a:5 w:60 a:5 w:60 a:5 w:60 a:5 w:60 a:5 w:60 "          # ぼうけんのしょをつくる → 名前「ああああ」
        + "a:5 w:60 a:5 w:60 a:5 w:90 a:5 w:90 a:5 w:90 a:5 w:120 a:5 w:120 a:5 w:120 a:5 w:120 a:5 w:120 a:5 w:120 a:5 w:120 "
        + "down:4 w:10 down:4 w:10 down:4 w:10 down:4 w:10 down:4 w:10 " + "right:4 w:10 " * 9   # 「おわり」へ
        + "a:5 w:90 a:5 w:90 a:5 w:90 a:5 w:150 a:5 w:150 "                                    # おとこ → 表示速度 1
        + "a:5 w:100 " * 30)                                                                   # 第一章の語りと王様の話


def keys(nes, s):
    for step in s.split():
        name, n = step.split(":")
        if name == "w": nes.run(int(n))
        else: nes.hold(name); nes.run(int(n)); nes.pad = 0; nes.run(2)


def pos(nes): return int(nes.ram[0x44]), int(nes.ram[0x45])


def goto(nes, path, tries=60):
    for tx, ty in path:
        for _ in range(tries):
            x, y = pos(nes)
            if (x, y) == (tx, ty): break
            d = "right" if x < tx else "left" if x > tx else "down" if y < ty else "up"
            nes.hold(d); nes.run(16); nes.pad = 0; nes.run(4)
        assert pos(nes) == (tx, ty), "(%d,%d) へ行けなかった（今 %s）" % (tx, ty, pos(nes))


def to_town(nes):
    """電源投入から，王の間を出てバトランドの町の通り（19,29）まで"""
    nes.run(200); keys(nes, BOOT)
    nes.press("b", 5, 40); nes.press("b", 5, 40)
    assert nes.ram[0x63] == 2 and nes.ram[0x64] == 1 and pos(nes) == (16, 21), "王の間から始まっていない"
    nes.hold("down"); nes.run(16 * 40); nes.pad = 0; nes.run(40)
    assert nes.ram[0x64] == 0, "城から出られなかった"
    goto(nes, [(19, 29)])


def make_warp(nes):
    to_town(nes)
    goto(nes, [(14, 29), (14, 40)])
    nes.hold("down"); nes.run(21); nes.pad = 0; nes.run(19)
    st = nes.save_state(); pickle.dump(st, open(os.path.join(C, "warp.st"), "wb"))
    return st


def warp_state(nes):
    p = os.path.join(C, "warp.st")
    if os.path.exists(p): return pickle.load(open(p, "rb"))
    os.makedirs(C, exist_ok=True)
    return make_warp(nes)


DAY = bytes([0x0F, 0x30, 0x21, 0x12, 0x00, 0x3A, 0x2A, 0x1A, 0x27, 0x2A, 0x17, 0x38, 0x2A])   # 昼の世界地図のパレット（$05FC〜．3・4 番目は海の動きで入れ替わる）


def view(nes, S, x, y, limit=400):
    """世界地図の (x,y) に立ったときの画面．画面の列 c・行 r のマスは (x-8+c, y-7+r)．主人公は列 8・行 7．
    画面が出そろうまでのコマ数は場所で変わるので，RAM にあるパレットの控え（$05FC〜）が昼の色になり，
    海の動きが同じ向きで，画面の明るさが落ち着いたコマを取る（待ちすぎると つよさ の小窓が出る）"""
    nes.load_state(S); nes.poke(0x42, x & 255); nes.poke(0x43, y & 255); nes.run(60)
    prev = -1
    for n in range(limit):
        nes.run(1); m = float(nes.frame.mean())
        if nes.ram[0x5FC:0x609].tobytes() == DAY and m > 1 and m == prev:
            return nes.frame.copy()
        prev = m
    raise RuntimeError("(%d,%d) の画面が出そろわない" % (x, y))


def capture(step_x=7, step_y=6, log=True):
    nes = Nes(game="dq4"); S = warp_state(nes)
    N = 256; out = np.zeros((N * 16, N * 16, 3), np.uint8); got = np.zeros((N, N), np.uint8); bad = 0
    for cy in range(0, N, step_y):
        for cx in range(0, N, step_x):
            f = view(nes, S, cx, cy)
            for r in range(0, 15):
                for c in range(1, 16):
                    if (c, r) == (8, 7): continue                 # 主人公のマス
                    wx, wy = (cx - 8 + c) & 255, (cy - 7 + r) & 255
                    cell = f[16 * r:16 * r + 16, 16 * c:16 * c + 16]
                    dst = out[wy * 16:wy * 16 + 16, wx * 16:wx * 16 + 16]
                    if got[wy, wx]:
                        if (dst != cell).any(): bad += 1          # 重なった所の絵が違う（検算）
                    else: dst[:] = cell; got[wy, wx] = 1
        if log: print("y=%d  ちがい %d" % (cy, bad), flush=True)
    assert got.all(), "写っていないマスがある"
    Image.fromarray(out).save(os.path.join(C, "world_full.png"))
    print("重なったマスの絵の不一致: %d" % bad)
    return out


if __name__ == "__main__":
    if sys.argv[1:2] == ["test"]:
        import time
        nes = Nes(game="dq4"); S = warp_state(nes); t = time.time()
        pts = ((164, 46), (100, 100), (77, 28), (70, 98), (210, 210), (140, 133), (0, 0), (255, 128))
        fs = []
        for (x, y) in pts: fs.append(view(nes, S, x, y)); print((x, y), nes.frames - S[1], "コマ")
        print("1 枚 %.2f 秒" % ((time.time() - t) / len(pts)))
        Image.fromarray(np.vstack([np.hstack(fs[:4]), np.hstack(fs[4:])])).save(os.path.join(C, "warp_test.png"))
    else:
        capture()
