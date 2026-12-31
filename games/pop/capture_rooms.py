"""ゲーム自身に描かせて，全部の面（1〜20 と とくべつの1面，練習の5面）の部屋の絵を撮る．人物は入れず，背景だけを組み立てる．
電源投入 → 1面 → やられて「続ける」の間に面の番号（$7E0544）を書くと その面が始まる．見えている部屋の番号（$7E04E2）を書くと，画面がその部屋になる．
出力: .cache/pop/rooms/<面の番号>.png（横6×縦4 部屋．1部屋 240×192．ROM 由来の絵なので git には入れない）"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
import numpy as np
from PIL import Image
from nesrun import Nes, ROOT
from retro import tiles
C = os.path.join(ROOT, ".cache", "pop", "rooms"); LEVELS = list(range(20)) + [21, 22, 23, 24, 25, 26]


def over(n):
    """背景3枚を重ねた絵（奥から 3・2・1）．n.bg() を3回呼んで重ねたのと同じ絵．見えている所のマスだけを，まとめて計算する（ブラウザの中の Python では，1マスずつ回すと1部屋に 40 ミリ秒かかる）"""
    _, inf = n.bg_info(); v = n.vram; v = np.concatenate([v, v]); m = v.view("<u2"); pal = n.palette(); out = np.zeros((224, 256, 3), np.uint8)
    for k in (2, 1, 0):
        i = inf[k]
        if not i["on"]: continue
        w, h, s = i["w"], i["h"], i["size"] // 8; oy, ox = (i["y"] + 1) % (h * s * 8), i["x"] % (w * s * 8)
        r, c = ((oy // 8 + np.arange(29)) % (h * s))[:, None], ((ox // 8 + np.arange(33)) % (w * s))[None]; y, x, sy, sx = r // s, c // s, r % s, c % s
        e = m[(i["map"] >> 1) + (x & 31) + (y & 31) * 32 + (x > 31) * 1024 + (y > 31) * (2048 if w == 64 else 1024)].astype(np.int32); fx, fy = (e & 0x4000) > 0, (e & 0x8000) > 0
        a = tiles(v[i["chr"]:i["chr"] + 1024 * 8 * i["bpp"]].tobytes(), i["bpp"])[((e & 1023) + np.where(fx, s - 1 - sx, sx) + 16 * np.where(fy, s - 1 - sy, sy)) & 1023]; a[fx] = a[fx][:, :, ::-1]; a[fy] = a[fy][:, ::-1]
        p = i["pal"] + ((e >> 10 & 7) << i["bpp"] if i["bpp"] < 8 else e * 0); q = (p[:, :, None, None] + a) & 255
        a, q = (z.transpose(0, 2, 1, 3).reshape(29 * 8, 33 * 8)[oy % 8:oy % 8 + 224, ox % 8:ox % 8 + 256] for z in (a, q)); on = a > 0; out[on] = pal[q[on]]
    return out[16:208, 8:248]


def hold(n, rm, y, x):
    """王子を部屋の床に立たせ続ける（落ちて画面が変わらないように）"""
    for b in (0x7E0457, 0x7E0467):
        for a, v in ((11, rm), (1, 72 + x * 16), (2, 62 + y * 64), (4, x), (5, y), (6, 0), (7, 0), (8, 0)): n.poke(b + a, v)
    n.poke(0x7E0508, 3)


def grab(n, rm, y, x):
    hold(n, rm, y, x); n.run(1); hold(n, rm, y, x); n.poke(0x7E04E2, rm); last = None; same = 0
    for i in range(80):
        n.run(2); hold(n, rm, y, x)
        if n.peek(0x7E04E2)[0] != rm: n.poke(0x7E04E2, rm)
        if i < 8: continue
        s = int(n.vram[:0x8000:3].astype(np.int64).sum()); same = same + 1 if s == last else 0; last = s
        if same >= 5 and n.frame.max() > 0: break
    return over(n)


def main():
    os.makedirs(C, exist_ok=True); n = Nes(game="pop"); n.run(800); n.press("start", 5, 200); n.press("a", 5, 200); n.run(900); n.poke(0x7E0508, 0); n.run(600); dead = n.save_state()
    for lv in LEVELS:
        n.load_state(dead); n.run(1); n.poke(0x7E0544, lv); n.press("a", 8, 500); r = n.ram; assert r[0x579] == lv, "面 %d が始まりません" % lv
        T = r[0x1E710:0x1E9E0].reshape(24, 3, 10); O = r[0x1E170:0x1E440].reshape(24, 3, 10); F = r[0x1EFB0:0x1F0B0]; st = n.save_state(); sheet = np.zeros((4 * 192, 6 * 240, 3), np.uint8)
        for rm in range(24):
            if len(set(T[rm].ravel())) <= 1: continue
            c = [(y, x) for y in range(3) for x in range(10) if F[T[rm, y, x]] & 3 == 1 and O[rm, y, x] in (0, 11, 23)]; y, x = c[len(c) // 2] if c else (0, 5)
            n.load_state(st); n.run(1); sheet[rm // 6 * 192:rm // 6 * 192 + 192, rm % 6 * 240:rm % 6 * 240 + 240] = grab(n, rm, y, x)
        Image.fromarray(sheet).save(os.path.join(C, "%d.png" % lv)); print("面", lv, "コマ", n.frames, flush=True)


if __name__ == "__main__": main()
