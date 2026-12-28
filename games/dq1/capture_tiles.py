"""地図の 16x16 の絵（世界地図の地形 13 種，町・城・洞窟の 16 種）をゲーム自身に描かせて撮る．
城から外へ出る瞬間（マップ番号 $45 が 1 になったコマ）に現在地（$3A,$3B と，その写し $8E,$8F，画素単位の $90〜$93）を
書き換えると，その場所の画面が描かれる．地形の種類ごとに，その地形が主人公と重ならない位置に来る場所を選んで切り出す．
町の中の絵は，世界地図で町の左隣に立たせて右へ 1 歩入り，マップ番号が変わったコマで同じように現在地を書き換えて撮る．
出力: .cache/dq1/tiles.png（世界地図用．16x16 を横に 13 枚），.cache/dq1/tiles_town.png（町・城・洞窟用．横に 16 枚）
      どちらも ROM 由来の絵なので git には入れない
前提: .cache/dq1/warp.st（城から出た直後の状態）．無ければ make_warp() が最初から操作して作る．
"""
import os, pickle, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT
import gamelib

C = os.path.join(ROOT, ".cache", "dq1")
MAP_PTR, MAP_W = 0x1430, 120      # PRG 内：行ごとの番地表（120 本）．各行は「上位4ビット＝地形，下位4ビット＝連続数−1」


def terrain(rom):
    prg = gamelib.prg(rom); rows = []
    for i in range(MAP_W):
        p = (prg[MAP_PTR + 2 * i] | prg[MAP_PTR + 2 * i + 1] << 8) - 0x8000; row = []
        while len(row) < MAP_W:
            b = prg[p]; p += 1; row += [b >> 4] * ((b & 15) + 1)
        rows.append(row[:MAP_W])
    return np.array(rows, np.uint8)


def goto(nes, path):
    for tx, ty in path:
        for _ in range(60):
            x, y = int(nes.ram[0x3A]), int(nes.ram[0x3B])
            if (x, y) == (tx, ty): break
            d = "right" if x < tx else "left" if x > tx else "down" if y < ty else "up"
            nes.hold(d); nes.run(14); nes.pad = 0; nes.run(30)


def keys(nes, s):
    for k in s.split():
        if k[0] == "w": nes.run(int(k[1:]))
        else: nes.press(k, 4, 12)


def make_warp(nes):
    """電源投入 → 名前「ああああ」→ 王様の話 → 鍵を RAM に入れて扉を開け，階段を降り，城の出口へ"""
    nes.run(300); nes.press("start", 5, 60); nes.press("start", 5, 60)
    for _ in range(4): nes.press("a", 5, 30)
    for _ in range(24): nes.press("a", 5, 120)
    nes.poke(0xBF, 1)                                  # かぎ 1 本
    goto(nes, [(4, 4), (4, 6)]); keys(nes, "a w30 down down down a w60")       # とびら
    goto(nes, [(4, 8), (8, 8)]); keys(nes, "a w30 down down a w150")           # かいだん
    assert nes.ram[0x45] == 4, "城の1階に出られなかった"
    nes.poke(0x3A, 11); nes.poke(0x3B, 29)             # 出口の1つ手前へ
    nes.hold("down"); nes.run(14); nes.pad = 0
    for _ in range(300):
        if nes.ram[0x45] == 1: break
        nes.run(1)
    assert nes.ram[0x45] == 1
    st = nes.save_state(); pickle.dump(st, open(os.path.join(C, "warp.st"), "wb"))
    return st


def warp_state(nes):
    p = os.path.join(C, "warp.st")
    if os.path.exists(p):
        return pickle.load(open(p, "rb"))
    return make_warp(nes)


def view(nes, S, x, y, frames=100):
    """(x,y) に立ったときの画面．画面左上のマスは (x-8, y-7)"""
    nes.load_state(S)
    for a, v in ((0x3A, x), (0x3B, y), (0x8E, x), (0x8F, y), (0x90, x * 16 & 255), (0x91, x * 16 >> 8), (0x92, y * 16 & 255), (0x93, y * 16 >> 8)):
        nes.poke(a, v)
    nes.run(frames)
    return nes.frame.copy()


def capture():
    g = gamelib.game("dq1"); rom = gamelib.rom_bytes(g); T = terrain(rom)
    nes = Nes(game="dq1"); S = warp_state(nes)
    n = int(T.max()) + 1; out = np.zeros((16, 16 * n, 3), np.uint8)
    for t in range(n):
        ys, xs = np.nonzero(T == t)
        # 主人公（画面中央）から 3 マス右に来るように立つ
        for y, x in zip(ys, xs):
            px, py = x - 3, y
            if 8 <= px < MAP_W - 8 and 7 <= py < MAP_W - 8: break
        f = view(nes, S, int(px), int(py))
        cx, cy = (x - (px - 8)) * 16, (y - (py - 7)) * 16
        out[:, t * 16:t * 16 + 16] = f[cy:cy + 16, cx:cx + 16]
    Image.fromarray(out).save(os.path.join(C, "tiles.png"))
    return out, T, nes, S


MAP_TBL = 0x1520                   # PRG 内：マップ一覧（5 バイトずつ：データ番地2，幅−1，高さ−1，外側の地形）


def submap(rom, i):
    """町・城・洞窟のマップ（1 マス 4 ビット）を 2 次元配列で返す"""
    prg = gamelib.prg(rom); r = prg[MAP_TBL + i * 5:MAP_TBL + i * 5 + 5]
    p = (r[0] | r[1] << 8) - 0x8000; w, h = r[2] + 1, r[3] + 1
    d = np.frombuffer(prg[p:p + (w * h + 1) // 2], np.uint8)
    return np.stack([d >> 4, d & 15], -1).ravel()[:w * h].reshape(h, w)


def setpos(nes, x, y):
    for a, v in ((0x3A, x), (0x3B, y), (0x8E, x), (0x8F, y), (0x90, x * 16 & 255), (0x91, x * 16 >> 8), (0x92, y * 16 & 255), (0x93, y * 16 >> 8)):
        nes.poke(a, v)


def town_view(nes, S, ex, ey, m, x, y, frames=110):
    """世界地図の (ex,ey) にある町（マップ番号 m）へ入り，その中の (x,y) に立ったときの画面"""
    nes.load_state(S); setpos(nes, ex - 1, ey); nes.run(100)
    nes.hold("right")
    for _ in range(200):
        nes.run(1)
        if nes.ram[0x45] == m: break
    nes.pad = 0
    assert nes.ram[0x45] == m, "マップ %d に入れなかった" % m
    setpos(nes, x, y); nes.run(frames)
    return nes.frame.copy()


TOWNS = {3: (25, 89), 4: (43, 43), 7: (104, 10), 8: (48, 41), 9: (2, 2), 10: (73, 102), 11: (102, 72), 13: (81, 1), 14: (108, 109)}


def capture_town():
    """町の 16 種の絵．人物の写り込みを避けるため，種類ごとに別々の場所を最大 5 か所撮って画素ごとの多数決を取る"""
    g = gamelib.game("dq1"); rom = gamelib.rom_bytes(g)
    nes = Nes(game="dq1"); S = warp_state(nes)
    maps = {m: submap(rom, m) for m in TOWNS}
    out = np.zeros((16, 16 * 16, 3), np.uint8); rng = np.random.RandomState(0)
    for t in range(16):
        cells = [(m, x, y) for m, a in maps.items() for y, x in zip(*np.nonzero(a == t))
                 if 4 <= x < a.shape[1] - 4 and 3 <= y < a.shape[0] - 3]
        if not cells:
            cells = [(m, x, y) for m, a in maps.items() for y, x in zip(*np.nonzero(a == t))]
        assert cells, "種類 %X が町のマップに無い" % t
        rng.shuffle(cells); got = []
        for m, x, y in cells:
            if len(got) >= 5: break
            a = maps[m]; dx = 3 if x >= 3 else -3
            px, py = int(x - dx), int(y)
            try:
                f = town_view(nes, S, TOWNS[m][0], TOWNS[m][1], m, px, py)
            except AssertionError:
                continue          # ほこらは左からは入れない
            cx, cy = (x - (px - 8)) * 16, (y - (py - 7)) * 16
            got.append(f[cy:cy + 16, cx:cx + 16].astype(np.int32))
        st = np.stack(got); code = st[..., 0] << 16 | st[..., 1] << 8 | st[..., 2]
        code.sort(axis=0); mid = code[len(got) // 2]
        out[:, t * 16:t * 16 + 16] = np.stack([mid >> 16 & 255, mid >> 8 & 255, mid & 255], -1)
        print("町の絵 %X：%d か所" % (t, len(got)), flush=True)
    Image.fromarray(out).save(os.path.join(C, "tiles_town.png"))
    return out


def compose(T, tiles):
    n = tiles.shape[1] // 16
    tl = np.stack([tiles[:, i * 16:i * 16 + 16] for i in range(n)])
    return tl[T].transpose(0, 2, 1, 3, 4).reshape(T.shape[0] * 16, T.shape[1] * 16, 3)


if __name__ == "__main__":
    if sys.argv[1:2] == ["town"]:
        capture_town(); sys.exit()
    tiles, T, nes, S = capture()
    world = compose(T, tiles)
    Image.fromarray(world).save(os.path.join(C, "world_full.png"))
    # 検算：ばらばらの場所を実際に描かせ，組み立てた絵と画素単位で比べる（主人公のマスは除く）
    bad = 0; rng = np.random.RandomState(1); n = int(sys.argv[1]) if len(sys.argv) > 1 else 40
    for _ in range(n):
        x, y = int(rng.randint(8, MAP_W - 8)), int(rng.randint(7, MAP_W - 8))
        f = view(nes, S, x, y)
        ref = world[(y - 7) * 16:(y + 8) * 16, (x - 8) * 16:(x + 8) * 16]
        d = (f != ref).any(-1); d[112:128, 128:144] = False; d[:, :8] = False      # 主人公のマスと，画面左端の隠れる 8 画素は除く
        if d.any(): bad += 1; print("ちがい", x, y, int(d.sum()))
    print("検算 %d 画面中 不一致 %d" % (n, bad))
