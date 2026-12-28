"""敵 139 体の絵をゲーム自身に描かせて撮る（ROM では縮めてしまわれているので，表からは組み立てない）．
世界地図（world.st）を歩いて敵が出た瞬間（$32 が $FD になったコマ）の状態を作り，敵の番号（$056D）と数（$0571）を書き換えて進めると，
その敵が 1 体で現れる．敵は背景のタイル（番号 $90 以上）で描かれるので，画面の並びと絵と色（PPU）からじかに写し取る．
色番号 0（黒）は，外側につながっている所だけを透明にし，体の中の黒は残す．
出力（ROM 由来．git に入れない）: .cache/dq3/mons.png（1 枚にまとめた絵），.cache/dq3/mons.json（敵ごとの [x, y, 幅, 高さ]）
1 体およそ 80 コマ，全部で 1 万 2 千コマほど．
使い方: python3 games/dq3/capture_mons.py"""
import json, os, pickle, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import capture_tiles as ct
from dq3text import RGB

C = ct.C; N = 139


def encounter(nes):
    os.makedirs(C, exist_ok=True)
    p = os.path.join(C, "world.st")
    nes.load_state(pickle.load(open(p, "rb")) if os.path.exists(p) else ct.make_world(nes)); nes.run(1)
    for i in range(4000):
        nes.hold("up" if (i // 3) % 2 == 0 else "down")
        for k in range(32):
            if k == 16: nes.pad = 0
            nes.run(1)
            if nes.ram[0x32] == 0xFD: nes.pad = 0; return nes.save_state()
    raise RuntimeError("敵が出なかった")


def cutout(ix, rgb):
    """色番号の絵 ix（0＝黒）から，外につながる 0 を透明にした RGBA を作る"""
    h, w = ix.shape; pad = np.pad(ix == 0, 1, constant_values=True); out = np.zeros_like(pad); out[0] = out[-1] = True; out[:, 0] = out[:, -1] = True
    while True:
        g = out.copy(); g[1:] |= out[:-1]; g[:-1] |= out[1:]; g[:, 1:] |= out[:, :-1]; g[:, :-1] |= out[:, 1:]; g &= pad
        if (g == out).all(): break
        out = g
    a = np.dstack([rgb, np.where(out[1:-1, 1:-1], 0, 255).astype(np.uint8)]); a[a[..., 3] == 0] = 0
    ys, xs = np.nonzero(a[..., 3]); return a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]


def shoot(nes, S, m):
    nes.load_state(S); nes.poke(0x56D, m); nes.poke(0x571, 1)
    for k in range(1, 4): nes.poke(0x56D + k, 0xFF); nes.poke(0x571 + k, 0)
    prev = None
    for f in range(400):
        nes.run(4); r = nes.ram
        if not (int(r[0x500]) | int(r[0x501])): continue                    # HP が入るまでは絵の準備中
        nt = nes.vpeek(0x2000, 960).reshape(30, 32); key = nt.tobytes()
        if key == prev: break
        prev = key
    base = nes.vpeek(0x1000, 4096); at = nes.vpeek(0x23C0, 64); pal = nes.vpeek(0x3F00, 16)
    ys, xs = np.nonzero(nt[:18] >= 0x90); y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    ix = np.zeros(((y1 - y0) * 8, (x1 - x0) * 8), np.uint8); rgb = np.zeros(ix.shape + (3,), np.uint8)
    for y in range(y0, y1):
        for x in range(x0, x1):
            t = int(nt[y, x])
            if t < 0x90: continue
            b = base[t * 16:t * 16 + 16]; v = np.unpackbits(b[:8, None], axis=1) | np.unpackbits(b[8:, None], axis=1) << 1
            q = at[y // 4 * 8 + x // 4] >> ((y & 2) * 2 + (x & 2)) & 3; s = np.s_[(y - y0) * 8:(y - y0) * 8 + 8, (x - x0) * 8:(x - x0) * 8 + 8]
            ix[s] = v
            for k in (1, 2, 3): rgb[s][v == k] = RGB[pal[q * 4 + k] & 63]
    return cutout(ix, rgb), int(r[0x500]) | int(r[0x501]) << 8


def capture():
    nes = ct.Nes(game="dq3"); S = encounter(nes); pics = {}; hp = []; f0 = nes.frames
    total = 0
    for m in range(N):
        a = nes.frames; pics[m], h = shoot(nes, S, m); total += nes.frames - S[1]; hp.append(h)
        if m % 20 == 0: print("敵", m, "/", N, pics[m].shape, flush=True)
    W, x, y, rh, pos = 1024, 0, 0, 0, {}
    for m in sorted(pics, key=lambda m: (-pics[m].shape[0], m)):
        h, w = pics[m].shape[:2]
        if x + w > W: x, y, rh = 0, y + rh + 1, 0
        pos[m] = [x, y, w, h]; x += w + 1; rh = max(rh, h)
    sheet = np.zeros((y + rh, W, 4), np.uint8)
    for m, (x, y, w, h) in pos.items(): sheet[y:y + h, x:x + w] = pics[m]
    Image.fromarray(sheet).save(os.path.join(C, "mons.png"), optimize=True); json.dump({"pos": pos, "hp": hp}, open(os.path.join(C, "mons.json"), "w"))
    print("敵の絵", N, "体，", total, "コマ")


if __name__ == "__main__": capture()
