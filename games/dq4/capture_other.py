"""別の世界（$65≠0）の地図を，地上（capture_world.py）と同じ方法でゲーム自身に描かせて撮る．ちがいは $65 に世界の番号を書くことだけ．
  1 … ゴットサイドのある島（64×64 マスのまわりは海）   3 … 地底（64×64 マスで，横にも くり返して描かれる）
  2 は意味のある地図にならない（遊んでいて 2 になる所は見つけていない）
出力（ROM 由来なので git に入れない）：.cache/dq4/other1.png，other3.png（1024×1024）
使い方: python3 games/dq4/capture_other.py"""
import os, sys, time
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import capture_world as cw
C = cw.C; N = 64


def view(nes, S, w, x, y, pal=None, limit=400):
    """世界 w の (x,y) に立ったときの画面．pal（色の控え $05FC〜 と，画面の色そのもの）が同じになり，明るさが落ち着いたコマを取る（海の動きをそろえるため）"""
    nes.load_state(S); nes.poke(0x42, x & 255); nes.poke(0x43, y & 255); nes.poke(0x65, w)
    if pal is None: nes.run(150); return nes.ram[0x5FC:0x609].tobytes(), nes.vpeek(0x3F00, 16).tobytes()
    nes.run(60); prev = -1
    for _ in range(limit):
        nes.run(1); m = float(nes.frame.mean())
        if nes.ram[0x5FC:0x609].tobytes() == pal[0] and nes.vpeek(0x3F00, 16).tobytes() == pal[1] and m > 1 and m == prev: return nes.frame[..., :3].copy()
        prev = m
    # [multi] 別の版では，この場所で敵に出会うことがある．乱数（$13）を変えてやり直す（この印の間は，素材の版の計算に入らない．基準の版では通らない）
    for rnd in range(0, 256, 37):
        nes.load_state(S); nes.poke(0x13, rnd); nes.poke(0x42, x & 255); nes.poke(0x43, y & 255); nes.poke(0x65, w); nes.run(60); prev = -1
        for _ in range(limit):
            nes.run(1); m = float(nes.frame.mean())
            if nes.ram[0x5FC:0x609].tobytes() == pal[0] and nes.vpeek(0x3F00, 16).tobytes() == pal[1] and m > 1 and m == prev: return nes.frame[..., :3].copy()
            prev = m
    # [/multi]
    raise RuntimeError("世界 %d (%d,%d) の画面が出そろわない" % (w, x, y))


def capture():
    t0 = time.time(); nes = cw.Nes(game="dq4"); S = cw.warp_state(nes); n0 = nes.frames
    for w in (1, 3):
        pal = view(nes, S, w, 32, 20); full = np.zeros((N * 16, N * 16, 3), np.uint8); got = np.zeros((N, N), bool); bad = 0
        for cy in range(4, N + 7, 7):
            for cx in range(4, N + 7, 7):
                f = view(nes, S, w, cx, cy, pal)
                for r in range(15):
                    for c in range(1, 16):
                        x, y = cx - 8 + c, cy - 7 + r
                        if (c, r) == (8, 7) or not (0 <= x < N and 0 <= y < N): continue
                        q = f[r * 16:r * 16 + 16, c * 16:c * 16 + 16]; d = full[y * 16:y * 16 + 16, x * 16:x * 16 + 16]
                        if got[y, x]: bad += int((d != q).any())
                        else: d[:] = q; got[y, x] = True
        assert got.all(), "写っていないマスがある"
        Image.fromarray(full).save(os.path.join(C, "other%d.png" % w)); print("世界 %d：重なったマスの食い違い %d，色 %s" % (w, bad, pal[0].hex(" ")), flush=True)
    print("%d コマ，%.0f 秒" % (nes.frames - n0, time.time() - t0))


if __name__ == "__main__": capture()
