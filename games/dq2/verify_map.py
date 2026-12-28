"""地図の検算：ROM から組み立てた絵と，ゲームに実際に描かせた画面を画素単位で比べる．
主人公のマスと画面の左端 8 画素は除く．人物（スプライト）は除けないので，1 画面あたりの不一致の画素数で判定する．
あわせて NES の色番号 → 画面の色（maps.NESRGB）を学習して表示する（引数 learn）．
使い方: python3 games/dq2/verify_map.py [learn]"""
import os, sys, collections
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import maps, warp
from nesrun import Nes
import gamelib


def index_image(rom, m):
    """マップ全体を「NES の色番号」の絵にする"""
    k = maps.kind(m); off = 0 if m == 1 else maps.header(rom, m)[7]
    T = maps.world(rom) if m == 1 else maps.submap(rom, m)
    b = maps.bank(rom, 2); pt = maps.patterns(rom, m); pal = maps.palette(rom, off)
    tl = np.zeros((36 if k == 0 else 32, 16, 16), np.uint8)
    for t in range(len(tl)):
        d = b[maps.TILEDEF[k] - 0x8000 + t * 5:maps.TILEDEF[k] - 0x8000 + t * 5 + 5]
        idx = np.zeros((16, 16), np.uint8)
        idx[:8, :8], idx[:8, 8:], idx[8:, :8], idx[8:, 8:] = pt[d[0]], pt[d[1]], pt[d[2]], pt[d[3]]
        tl[t] = np.array(pal[d[4] & 3], np.uint8)[idx] & 0x3F
    return tl[T].transpose(0, 2, 1, 3).reshape(T.shape[0] * 16, T.shape[1] * 16), T


def crop(img, x, y, fill):
    """(x,y) に立ったときの画面（240x256）にあたる部分．地図の外は fill"""
    out = np.full((240, 256) + img.shape[2:], fill, img.dtype)
    x0, y0 = (x - 8) * 16, (y - 7) * 16
    sx0, sy0 = max(0, x0), max(0, y0); sx1, sy1 = min(img.shape[1], x0 + 256), min(img.shape[0], y0 + 240)
    if sx1 > sx0 and sy1 > sy0: out[sy0 - y0:sy1 - y0, sx0 - x0:sx1 - x0] = img[sy0:sy1, sx0:sx1]
    return out


SAMPLES = [(1, 214, 60), (1, 100, 100), (1, 30, 60), (1, 150, 200), (1, 60, 50), (1, 110, 190), (1, 240, 230), (1, 128, 128), (1, 70, 130), (1, 200, 20),
           (3, 12, 12), (5, 11, 12), (6, 12, 12), (7, 12, 12), (9, 10, 10), (0x0B, 12, 12), (0x0C, 14, 10), (0x0F, 12, 12), (0x10, 12, 12), (0x11, 10, 16),
           (0x14, 12, 12), (0x15, 12, 12), (0x16, 12, 12), (2, 5, 5), (0x19, 5, 5), (0x1C, 4, 4),
           (0x2B, 6, 20), (0x2C, 16, 16), (0x2E, 14, 14), (0x34, 14, 14), (0x38, 12, 20), (0x3C, 20, 30), (0x40, 16, 20), (0x43, 4, 14),
           (0x44, 12, 10), (0x49, 12, 12), (0x50, 22, 22), (0x58, 12, 12), (0x60, 8, 8), (0x66, 8, 8)]

if __name__ == "__main__":
    g = gamelib.game("dq2"); rom = gamelib.rom_bytes(g)
    nes = Nes(game="dq2"); S = warp.warp_state(nes)
    votes = collections.defaultdict(collections.Counter); shots = []
    for m, x, y in SAMPLES:
        f = warp.warp(nes, S, m, x, y); idx, T = index_image(rom, m)
        e = crop(idx, x, y, 255); shots.append((m, x, y, f, e))
        for c in np.unique(e):
            if c == 255: continue
            px = f[e == c].astype(int); code = px[:, 0] << 16 | px[:, 1] << 8 | px[:, 2]
            votes[int(c)].update(collections.Counter(code.tolist()))
    learned = {c: v.most_common(1)[0][0] for c, v in votes.items()}
    if "learn" in sys.argv:
        print("NESRGB = {" + ", ".join("0x%02X: (%d, %d, %d)" % (c, v >> 16, v >> 8 & 255, v & 255) for c, v in sorted(learned.items())) + "}")
        for c, v in sorted(votes.items()): print("%02X" % c, [("%06X" % k, n) for k, n in v.most_common(3)])
        rgb = {c: (v >> 16, v >> 8 & 255, v & 255) for c, v in learned.items()}
    else: rgb = maps.NESRGB
    bad = 0
    for m, x, y, f, e in shots:
        lut = np.zeros((256, 3), np.uint8)
        for c, v in rgb.items(): lut[c] = v
        ref = lut[e]; d = (f != ref).any(-1) & (e != 255)
        # 暗がり・入るまで見えない部屋（黒），塔の「見えていない所」（外側の地形の絵で塗られる）のマスは比べない
        hid = lut[np.array(maps.palette(rom, maps.header(rom, m)[7])[0])[0] & 0x3F] if m != 1 else None
        bt = maps.tiles(rom, m, 44)[0x28:0x2C] if maps.kind(m) == 3 else None
        for cy in range(0, 240, 16):
            for cx in range(0, 256, 16):
                c = f[cy:cy + 16, cx:cx + 16]
                if not c.any() or (bt is not None and (c == bt).all((1, 2, 3)).any()): d[cy:cy + 16, cx:cx + 16] = False
        d[104:124, 124:148] = False; d[:, :8] = False
        n = int(d.sum()); cells = sum(int(d[cy:cy + 16, cx:cx + 16].any()) for cy in range(0, 240, 16) for cx in range(0, 256, 16))
        print("マップ %02X (%d,%d)：不一致 %d 画素（%d マス）" % (m, x, y, n, cells)); bad += cells > 12
    print("検算 %d 画面中，不一致の多い画面 %d" % (len(shots), bad))
