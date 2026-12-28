"""世界地図（256x256 マス）をゲーム自身に描かせて撮る．
戦闘が終わって地図へ戻る直前の状態（.cache/dq3/ret.st）で，現在地（$2A,$2B）と時刻（$06DF＝70：昼）を書き換えてから A を押すと，
その場所の画面が描かれる．1 画面は 16x15 マス．左端の 8 画素は隠れるので 15 列ぶんを使い，15 マスずつずらして全体を撮る．
主人公の絵が重なるマス（画面中央と，その 1 つ上）は，5 マスずらした 2 回目の撮影で埋める．
出力（どれも ROM 由来の絵なので git に入れない）:
  .cache/dq3/world_full.png  … 4096x4096 の全体図
  .cache/dq3/world_tiles.png … 出てきた 16x16 の絵を重複なしで横 16 枚ずつ並べたもの
  .cache/dq3/world_ids.npy   … 256x256 マスそれぞれが world_tiles.png の何番目の絵か
前提: ret.st（無ければ make_ret() が world.st から歩いて戦闘を起こして作る）．world.st（世界地図に出た直後）も無ければ
      make_world() が電源投入から操作して作る（名前「ああああ」→ 母親について城へ → 王様の話 → 町の西から外へ）
使い方: python3 games/dq3/capture_tiles.py [検算する画面数]
"""
import os, pickle, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT

C = os.path.join(ROOT, ".cache", "dq3")
N = 256


def black(nes):
    return (nes.frame.reshape(-1, 3).sum(1) < 30).mean() > 0.6


def press(nes, name, n=5, after=40):
    nes.hold(name); nes.run(n); nes.pad = 0; nes.run(after)


def keys(nes, script):
    for step in script.split():
        name, n = step.split(":"); n = int(n)
        if name == "w": nes.run(n)
        else: nes.hold(name); nes.run(n); nes.pad = 0; nes.run(2)


def go(nes, d, n):
    for _ in range(n): keys(nes, d + ":16 w:14")


def make_world(nes):
    """電源投入から世界地図に出るまで（解析のときに手で進めた操作をそのまま並べたもの）"""
    nes.run(200)
    keys(nes, "w:200 start:5 w:60 start:5 w:60" + " a:5 w:60" * 7 + " a:5 w:90 a:5 w:90" + " a:5 w:120" * 6)     # ぼうけんのしょ・名前・性別・表示速度
    nes.run(1); keys(nes, "a:5 w:120 " * 12)                                   # 母親の話
    nes.run(1); keys(nes, "b:5 w:60 b:5 w:60")
    nes.run(1); go(nes, "up", 1); go(nes, "left", 5); go(nes, "down", 5); go(nes, "right", 9)      # 階段の前の母親へ
    keys(nes, "w:120" + " a:5 w:120" * 4)
    nes.run(1); keys(nes, "w:600" + " a:5 w:120" * 4 + " b:5 w:60 b:5 w:60")   # 母親について城の前まで
    nes.run(1); go(nes, "up", 60)                                              # まっすぐ北へ：城の 2 階の王様の前まで
    nes.run(1); keys(nes, "a:5 w:100 " * 24 + "b:5 w:40 b:5 w:90")             # 王様の話
    nes.run(1); go(nes, "down", 72)                                            # 町へ戻る
    nes.run(1); go(nes, "up", 4); go(nes, "left", 36)                          # 大通りを西へ：町の外へ
    nes.run(1); nes.run(60)
    assert nes.ram[0x9A] == 0 and (nes.ram[0x2A], nes.ram[0x2B]) == (169, 218), "世界地図に出られなかった"
    st = nes.save_state(); pickle.dump(st, open(os.path.join(C, "world.st"), "wb"))
    return st


def make_ret(nes):
    """世界地図の上（world.st）で上下に歩いて敵を出し，HP を保ちながら倒して，地図へ戻る 1 つ手前の状態を作る"""
    p = os.path.join(C, "world.st")
    nes.load_state(pickle.load(open(p, "rb")) if os.path.exists(p) else make_world(nes)); nes.run(1)
    for i in range(2000):
        press(nes, "up" if (i // 3) % 2 == 0 else "down", 16, 16)
        if black(nes): break
    assert black(nes), "敵が出なかった"
    nes.run(240); prev = None
    for i in range(400):
        st = nes.save_state(); nes.poke(0x71C, 15); press(nes, "a")
        if not black(nes): break
        prev = st
    pickle.dump(prev, open(os.path.join(C, "ret.st"), "wb"))
    return prev


def ret_state(nes):
    p = os.path.join(C, "ret.st")
    return pickle.load(open(p, "rb")) if os.path.exists(p) else make_ret(nes)


def view(nes, S, x, y, t=70):
    """世界地図の (x,y) に立ったときの画面．画面の (列 c, 行 r) のマスは地図の (x-8+c, y-7+r)"""
    nes.load_state(S); nes.poke(0x2A, x & 255); nes.poke(0x2B, y & 255); nes.poke(0x6DF, t)
    press(nes, "a", 5, 120)
    return nes.frame.copy()


def capture():
    nes = Nes(game="dq3"); S = ret_state(nes)
    full = np.zeros((N * 16, N * 16, 3), np.uint8); done = np.zeros((N, N), bool); diff = 0
    for ox, oy in ((7, 7), (12, 12)):
        for cy in range(oy, oy + N + 15, 15):
            for cx in range(ox, ox + N + 15, 15):
                f = view(nes, S, cx, cy)
                for r in range(15):
                    for c in range(1, 16):
                        if c == 8 and r in (6, 7): continue          # 主人公が重なるマス
                        mx, my = (cx - 8 + c) % N, (cy - 7 + r) % N
                        t = f[r * 16:r * 16 + 16, c * 16:c * 16 + 16]
                        if done[my, mx]:
                            if (full[my * 16:my * 16 + 16, mx * 16:mx * 16 + 16] != t).any(): diff += 1
                        else:
                            full[my * 16:my * 16 + 16, mx * 16:mx * 16 + 16] = t; done[my, mx] = True
            print("撮影", (ox, oy), cy, flush=True)
    print("撮れたマス", int(done.sum()), "/", N * N, " 2 回の撮影で食い違ったマス", diff)
    Image.fromarray(full).save(os.path.join(C, "world_full.png"))
    return full, nes, S


def index(full):
    """16x16 の絵を重複なしにまとめる → (番号の配列, 絵の並び)"""
    t = full.reshape(N, 16, N, 16, 3).transpose(0, 2, 1, 3, 4).reshape(N * N, -1)
    u, inv = np.unique(t, axis=0, return_inverse=True)
    cnt = np.bincount(inv.ravel()); order = np.argsort(-cnt); rank = np.empty_like(order); rank[order] = np.arange(len(order))
    ids = rank[inv.ravel()].reshape(N, N); tiles = u[order].reshape(-1, 16, 16, 3)
    rows = (len(tiles) + 15) // 16; sheet = np.zeros((rows * 16, 256, 3), np.uint8)
    for i, tl in enumerate(tiles): sheet[i // 16 * 16:i // 16 * 16 + 16, i % 16 * 16:i % 16 * 16 + 16] = tl
    return ids, sheet, len(tiles)


if __name__ == "__main__":
    if sys.argv[1:2] == ["world"]:      # 電源投入からの操作のやり直しだけを試す
        os.makedirs(C, exist_ok=True); n = Nes(game="dq3"); make_world(n); print("世界地図に出た", n.ram[0x2A], n.ram[0x2B]); sys.exit()
    full, nes, S = capture()
    ids, sheet, n = index(full)
    print("絵の種類", n)
    Image.fromarray(sheet).save(os.path.join(C, "world_tiles.png")); np.save(os.path.join(C, "world_ids.npy"), ids.astype(np.uint16))
    # 検算：ばらばらの場所を実際に描かせ，組み立てた絵と画素単位で比べる（主人公のマスと左端の 1 列は除く）
    bad = 0; rng = np.random.RandomState(1); k = int(sys.argv[1]) if len(sys.argv) > 1 else 40
    for _ in range(k):
        x, y = int(rng.randint(8, N - 8)), int(rng.randint(8, N - 8))
        f = view(nes, S, x, y)
        ref = full[(y - 7) * 16:(y + 8) * 16, (x - 8) * 16:(x + 8) * 16]
        d = (f != ref).any(-1); d[96:128, 128:144] = False; d[:, :16] = False
        if d.any(): bad += 1; print("ちがい", x, y, int(d.sum()))
    print("検算 %d 画面中 不一致 %d" % (k, bad))
