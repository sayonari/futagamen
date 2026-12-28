"""敵 82 体の絵をゲーム自身に描かせて撮る．
世界地図を歩いて敵が決まった瞬間（$0663 に敵の種類が入ったコマ）の状態を作り，種類（$0663）と数（$066C）を書き換えて進めると，その敵が 1 体で現れる．
敵は背景のタイル（番号 $8D 以上）とスプライトの重ね描きなので，そのマスだけを画面から写し取る．黒は，外側につながっている所だけを透明にし，体の中の黒は残す．
出力（ROM 由来．git に入れない）: .cache/dq2/mons.png，.cache/dq2/mons.json（敵ごとの [x, y, 幅, 高さ]）
1 体およそ 110 コマ，全部で 9 千コマほど（ほかに，電源投入から世界地図に出るまでの操作）．
使い方: python3 games/dq2/capture_mons.py"""
import json, os, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import warp
from nesrun import Nes

C = warp.C; N = 82; KIND, NUM, HP = 0x663, 0x66C, 0x693


def encounter(nes):
    warp.warp(nes, warp.warp_state(nes), 1, 180, 60, 150)
    old = None; prev = []
    for i in range(3000):
        nes.hold("left" if (i // 4) % 2 == 0 else "right")
        for k in range(24):
            if k == 16: nes.pad = 0
            nes.run(1); r = nes.ram; now = [int(r[KIND + 11 * g]) for g in range(4)]
            if old is not None and now != old and 1 <= min(now) <= N and r[0x31] == 1:
                nes.pad = 0
                for _ in range(300):               # 枠番号が割り当てられる直前まで進めておくと，1 体ごとの待ちが短くなる
                    s = nes.save_state(); nes.run(1)
                    if any(nes.ram[KIND + 11 * g + 1] != 0xFF for g in range(4) if now[g] != 0xFF) or nes.ram[0x94] == 4: return prev[0]
                    prev = (prev + [s])[-8:]
            old = now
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
    nes.load_state(S)
    for g in range(4): nes.poke(KIND + 11 * g, m if g == 0 else 0xFF); nes.poke(NUM + 11 * g, 1 if g == 0 else 0)
    prev = None; same = 0
    for f in range(200):
        nes.run(4); r = nes.ram
        if r[0x94] != 4 or r[0x691] != 1 or r[0x692] != 0 or r[HP] == 0: continue
        nt = nes.vpeek(0x2000, 960).reshape(30, 32); key = nt[:18].tobytes() + r[0x200:0x300].tobytes() + nes.vpeek(0x3F00, 32).tobytes()
        same = same + 1 if key == prev and (nt[:20] >= 0x8D).any() else 0; prev = key
        if same >= 3: break
    big = nt >= 0x8D; big[19:] = False; inside = np.repeat(np.repeat(big, 8, 0), 8, 1); o = nes.ram[0x200:0x300].reshape(-1, 4)
    for y, t, a, x in o:
        if 40 < y < 150 and x <= 248:                 # スプライトは，色の付いている画素だけ（下に窓のふちが重なることがある）
            b = nes.vpeek(0x1000 + int(t) * 16, 16); v = np.unpackbits(b[:8, None], axis=1) | np.unpackbits(b[8:, None], axis=1)
            if a & 64: v = v[:, ::-1]
            if a & 128: v = v[::-1]
            inside[int(y) + 1:int(y) + 9, int(x):int(x) + 8] |= v > 0
    return cutout(nes.frame.copy(), inside), int(r[HP]) | int(r[HP + 1]) << 8


def capture():
    nes = Nes(game="dq2"); S = encounter(nes); print("敵が出た（ここまで %d コマ）" % nes.frames, flush=True); pics = {}; hp = []; total = 0
    for m in range(1, N + 1):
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
