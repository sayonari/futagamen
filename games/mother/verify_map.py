"""地図の検算：好きな場所からゲームを始めて（warp.py）ゲームに描かせた画面と，ROM から組み立てた絵（maps.py）を画素単位で比べる．
  python3 games/mother/verify_map.py        … 下の PLACES を順に試し，一致しない画素の割合を出す．並べた絵は .cache/mother/shots/verify_map.png
人物（スプライト）の分は不一致として数えられる．"""
import os, pickle, sys
sys.path.insert(0, "tools"); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image
from nesrun import Nes
import maps, warp
C = ".cache/mother"
PLACES = [(46, 104), (84, 110), (40, 56), (24, 78), (130, 70), (200, 64), (205, 110), (166, 210), (110, 236), (160, 156), (225, 190), (230, 244), (60, 60), (100, 150), (8, 47), (150, 240)]

if __name__ == "__main__":
    nes = Nes(game="mother")
    W = maps.World(nes.romdata); rows = []; tot = []
    for cx, cy in PLACES:
        warp.start_at(nes, cx, cy)
        r = nes.ram; area = int(r[0x14])
        shot = nes.frame.copy()
        ref = W.render(cx - 1, cy - 1, 7, 7, area)
        best = None                                   # 位置合わせ：画面の左上が地図のどこに当たるかを総当たりで探す
        for oy in range(0, 64 * 3 - 1):
            for ox in range(0, 129, 8):
                sub = ref[oy:oy + 240, ox:ox + 256]
                if sub.shape[:2] != (240, 256): continue
                d = (np.abs(sub.astype(int) - shot.astype(int)).sum(axis=2) > 24).mean()
                if best is None or d < best[0]: best = (d, ox, oy)
        d, ox, oy = best
        sub = ref[oy:oy + 240, ox:ox + 256]
        diff = (np.abs(sub.astype(int) - shot.astype(int)).sum(axis=2) > 24)
        vis = shot.copy(); vis[diff] = (255, 0, 255)
        rows.append(np.hstack([shot, sub, vis])); tot.append(d)
        print("区画(%3d,%3d) 区域%02X  不一致 %.2f%%  画面の左上＝区画の左上から(%d,%d)画素" % (cx, cy, area, d * 100, ox - 64, oy - 64))
    os.makedirs(os.path.join(C, "shots"), exist_ok=True)
    n = len(rows); half = (n + 1) // 2
    a = np.vstack(rows[:half]); b = np.vstack(rows[half:] + [np.zeros_like(rows[0])] * (half - (n - half)))
    Image.fromarray(np.hstack([a, b])).save(os.path.join(C, "shots", "verify_map.png"))
    print("平均 %.2f%%" % (100 * sum(tot) / len(tot)))
