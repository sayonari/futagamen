"""下の世界（アレフガルド）の地図を，上の世界（capture_tiles.py）と同じ方法でゲーム自身に描かせて撮る．ちがいは $2F（下の世界の印）に 2 を書くことだけ．
地図は横 158 × 縦 139 マスほどで，その外は まっ黒なので，写った範囲だけを切り取る．
出力（ROM 由来なので git に入れない）：.cache/dq3/under_ids.npy … 各マスが world_tiles.png の何番目の絵か（上の世界に無い絵は，その後ろの番号）
  .cache/dq3/under_tiles.png … 上の世界の絵の後ろに，下の世界だけの絵を足したもの
使い方: python3 games/dq3/capture_under.py [検算する画面数]"""
import os, sys, time
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import capture_tiles as ct
C = ct.C; W, H = 180, 165      # 撮る範囲（まわりに外側の黒が入るように広めに取る）


def view(nes, S, x, y):
    nes.load_state(S); nes.poke(0x2A, x & 255); nes.poke(0x2B, y & 255); nes.poke(0x2F, 2); nes.poke(0x6DF, 70); ct.press(nes, "a", 5, 120)
    return nes.frame.copy()


def capture(check=6):
    t0 = time.time(); nes = ct.Nes(game="dq3"); S = ct.ret_state(nes); n0 = nes.frames
    full = np.zeros((H * 16, W * 16, 3), np.uint8); done = np.zeros((H, W), bool); diff = 0
    for ox, oy in ((7, 7), (12, 12)):                       # 2 回目は，1 回目に主人公が重なったマスを埋める
        for cy in range(oy, H, 15):
            for cx in range(ox, W, 15):
                f = view(nes, S, cx, cy)[..., :3]
                for r in range(15):
                    for c in range(1, 16):
                        mx, my = cx - 8 + c, cy - 7 + r
                        if c == 8 and r in (6, 7) or not (0 <= mx < W and 0 <= my < H): continue
                        t = f[r * 16:r * 16 + 16, c * 16:c * 16 + 16]; d = full[my * 16:my * 16 + 16, mx * 16:mx * 16 + 16]
                        if done[my, mx]: diff += int((d != t).any())
                        else: d[:] = t; done[my, mx] = True
    lit = full.reshape(H, 16, W, 16, 3).max(axis=(1, 3, 4)) > 0; w, h = int(np.nonzero(lit.any(0))[0].max()) + 1, int(np.nonzero(lit.any(1))[0].max()) + 1
    assert lit[:h, :w].all() and done[:h, :w].all(), "地図の中に撮れていないマスがある"
    bad = 0; rng = np.random.RandomState(2)
    for _ in range(check):
        x, y = int(rng.randint(8, w - 8)), int(rng.randint(8, h - 8)); f = view(nes, S, x, y)[..., :3]; d = (f != full[(y - 7) * 16:(y + 8) * 16, (x - 8) * 16:(x + 8) * 16]).any(-1); d[96:128, 128:144] = False; d[:, :16] = False; bad += int(d.any())
    sheet = np.array(Image.open(os.path.join(C, "world_tiles.png")).convert("RGB")); tiles = [sheet[i // 16 * 16:i // 16 * 16 + 16, i % 16 * 16:i % 16 * 16 + 16] for i in range(int(np.load(os.path.join(C, "world_ids.npy")).max()) + 1)]
    n = len(tiles); at = {t.tobytes(): i for i, t in enumerate(tiles)}; ids = np.zeros((h, w), np.uint16)
    for y in range(h):
        for x in range(w):
            t = full[y * 16:y * 16 + 16, x * 16:x * 16 + 16]; k = t.tobytes()
            if k not in at: at[k] = len(tiles); tiles.append(t.copy())
            ids[y, x] = at[k]
    s = np.zeros((-(-len(tiles) // 16) * 16, 256, 3), np.uint8)
    for i, t in enumerate(tiles): s[i // 16 * 16:i // 16 * 16 + 16, i % 16 * 16:i % 16 * 16 + 16] = t
    Image.fromarray(s).save(os.path.join(C, "under_tiles.png")); np.save(os.path.join(C, "under_ids.npy"), ids)
    print("下の世界 %d×%d マス，絵 %d 種（下だけの絵 %d），2 回の撮影で食い違ったマス %d，検算 %d 画面中 不一致 %d，%d コマ，%.0f 秒" % (w, h, len(tiles), len(tiles) - n, diff, check, bad, nes.frames - n0, time.time() - t0))


if __name__ == "__main__": capture(int(sys.argv[1]) if len(sys.argv) > 1 else 6)
