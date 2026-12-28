"""敵 195 種の絵をゲーム自身に描かせて撮る（ROM では縮めてしまわれているので，表からは組み立てない）．
世界地図を歩いて敵が出る直前（敵の組が $6E45〜 に決まってから，絵が読み込まれる前）の状態を作り，組の種類（$6E45）と数（$6E49）を書き換えて進めると，その敵が 1 体で現れる．
敵は背景のタイル（番号 $8D 以上）とスプライトの重ね描きなので，そのマスだけを画面から写し取る．黒は，外側につながっている所だけを透明にし，体の中の黒は残す．
出力（ROM 由来．git に入れない）: .cache/dq4/mons.png，.cache/dq4/mons.json（敵ごとの [x, y, 幅, 高さ]，出たときの HP）
1 体およそ 110 コマ，全部で 2 万 2 千コマほど．
使い方: python3 games/dq4/capture_mons.py"""
import json, os, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import capture_world as cw
from nesrun import Nes

C = cw.C; N = 0xC3; KIND, NUM, HP = 0x6E45, 0x6E49, 0x727E


def encounter(nes):
    nes.load_state(cw.warp_state(nes)); nes.poke(0x42, 164); nes.poke(0x43, 50); nes.run(200); hist = []
    for i in range(3000):
        nes.hold("left" if i % 2 == 0 else "right")
        for k in range(20):
            if k == 16: nes.pad = 0
            hist = (hist + [nes.save_state()])[-46:]; nes.run(1)
            if nes.peek(0x7200)[0] == 0xFF and nes.peek(0x7205)[0] == 0: nes.pad = 0; return hist[0]
    raise RuntimeError("敵が出なかった")


def cutout(rgb, inside):
    dark = (rgb.sum(-1) == 0) | ~inside; pad = np.pad(dark, 1, constant_values=True); out = np.zeros_like(pad); out[0] = out[-1] = True; out[:, 0] = out[:, -1] = True
    while True:
        g = out.copy(); g[1:] |= out[:-1]; g[:-1] |= out[1:]; g[:, 1:] |= out[:, :-1]; g[:, :-1] |= out[:, 1:]; g &= pad
        if (g == out).all(): break
        out = g
    a = np.dstack([rgb, np.where(out[1:-1, 1:-1] | ~inside, 0, 255).astype(np.uint8)]); a[a[..., 3] == 0] = 0
    ys, xs = np.nonzero(a[..., 3]); return a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]


def shoot(nes, S, m):
    nes.load_state(S); nes.wpoke(KIND, m); nes.wpoke(NUM, 1)
    for g in range(1, 4): nes.wpoke(KIND + g, 0xFF); nes.wpoke(NUM + g, 0)
    prev = None; same = 0; nes.run(44); nt = None
    for f in range(100):
        nes.run(4); r = nes.ram; nt = nes.vpeek(0x2000, 960).reshape(30, 32); key = nt[10:18].tobytes() + r[0x200:0x240].tobytes() + nes.vpeek(0x3F00, 16).tobytes()
        same = same + 1 if key == prev and (nt[3:18] >= 0x8D).any() and nes.vpeek(0x3F01, 1)[0] == 0x30 else 0; prev = key
        if same >= 3: break
    big = nt >= 0x8D; big[18:] = False; big[:2] = False
    if m == 186:                                         # ベロリンマンは分かれて出るので，左はしの 1 体だけ
        cols = np.nonzero(big.any(0))[0]; big[:, next(c for c in range(cols[0], 32) if not big[:, c].any()):] = False
    inside = np.repeat(np.repeat(big, 8, 0), 8, 1); o = nes.ram[0x200:0x300].reshape(-1, 4)
    for y, t, a, x in o:
        if 24 < y < 150 and x <= 248 and t:               # スプライトは，色の付いている画素だけ
            b = nes.vpeek(int(t) * 16, 16); v = np.unpackbits(b[:8, None], axis=1) | np.unpackbits(b[8:, None], axis=1)
            if a & 64: v = v[:, ::-1]
            if a & 128: v = v[::-1]
            inside[int(y) + 1:int(y) + 9, int(x):int(x) + 8] |= v > 0
    h = nes.peek(HP, 2); return cutout(nes.frame.copy(), inside), int(h[0]) | (int(h[1]) & 3) << 8


def capture():
    nes = Nes(game="dq4"); S = encounter(nes); print("敵が出た（ここまで %d コマ）" % nes.frames, flush=True); pics = {}; hp = []; total = 0
    for m in range(N):
        pics[m], h = shoot(nes, S, m); hp.append(h); total += nes.frames - S[1]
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
