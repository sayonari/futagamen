"""ゲーム自身に走らせて，全サーキットの小さなコース図（画面上部の枠の中）と，コース上の位置（$66）ごとの点の場所を記録する．
道路の灰色を見てハンドルを切る簡単な自動運転で走り，残り時間（$78）を書き換えて時間切れにならないようにする．
1 つのサーキットは 2 周でゴールになり，次のサーキットへ進む（$B6 が 1 増える）．
出力: .cache/f1race/circuits/c<N>.png（点を消したコース図）と circuits.json（ROM 由来の絵なので git には入れない）
  python3 games/f1race/capture_circuits.py      （数分）"""
import json, os, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gl

OUT = os.path.join(gl.CACHE, "circuits"); os.makedirs(OUT, exist_ok=True)
LIMIT = int(os.environ.get("F1_CIRCUITS", "10"))      # 何番目のサーキットまで撮るか
BOX = (168, 12, 244, 52)      # 画面上部のコース図の枠（x0, y0, x1, y1）．左どなりの TIME・SCORE の字が入らない範囲


def gray_center(fr, y):
    row = fr[y].astype(int)
    m = (abs(row[:, 0] - row[:, 1]) < 12) & (abs(row[:, 1] - row[:, 2]) < 12) & (row[:, 0] > 90) & (row[:, 0] < 200)
    xs = np.nonzero(m)[0]
    return xs.mean() if len(xs) > 20 else None


def auto(n):
    """道路（灰色）の中心へ寄せる．速度が出たら HI ギアへ（十字キー下）"""
    fr = n.frame; c = gray_center(fr, 200); c2 = gray_center(fr, 170); car = int(n.ram[0x30B]) + 8; btn = ["a"]
    t = c if c is not None else c2
    if t is not None:
        if c2 is not None: t = 0.6 * t + 0.4 * c2
        if t > car + 4: btn.append("right")
        elif t < car - 4: btn.append("left")
    if n.ram[0x47] == 0 and n.ram[0x61] >= 2: btn.append("down")
    return btn


def start(g, skill=0):
    if not g.has("title"): g.n.run(200); g.save("title")
    g.load("title")
    for _ in range(skill): g.seq("select:5 w:20")
    g.seq("start:5 w:120 start:5 w:300")


if __name__ == "__main__":
    g = gl.G(); n = g.n; start(g); infos = []; x0, y0, x1, y1 = BOX
    cur = -1; dots = {}; crops = []; maxpos = 0
    def flush():
        if cur < 0 or not crops: return
        a = np.array(crops); med = np.median(a, axis=0).astype(np.uint8)       # 点は動くので中央値を取ると消える
        Image.fromarray(med).save(os.path.join(OUT, "c%d.png" % (cur + 1)))
        infos.append({"circuit": cur, "len": maxpos + 2, "file": "c%d.png" % (cur + 1), "dots": sorted([k, v[0], v[1]] for k, v in dots.items())})
        print(cur + 1, "len", maxpos + 2, "dots", len(dots), flush=True)
    for i in range(200000):
        if i % 4 == 0: n.poke(0x78, 9)
        n.hold(*auto(n)); n.run(1); r = n.ram
        c = int(r[0xB6])
        if c != cur:
            flush()
            if c < cur or c >= LIMIT: break
            cur = c; dots = {}; crops = []; maxpos = 0
        if r[0x79] != 7 or int(r[0x61]) * 100 + int(r[0x62]) * 10 + int(r[0x63]) < 20: continue
        crop = n.frame[y0:y1, x0:x1]
        w = (crop.min(axis=2) > 230)
        pos = int(r[0x66]); maxpos = max(maxpos, pos)
        if w.sum() >= 4:
            ys, xs = np.nonzero(w)
            if pos not in dots: dots[pos] = [round(float(xs.mean()), 1), round(float(ys.mean()), 1)]
        if i % 16 == 0: crops.append(crop.copy())
        if i % 5000 == 0: print("  ", i, "circuit", c + 1, "pos", pos, flush=True); n.screenshot(os.path.join(gl.CACHE, "capture_last.png"), 1)
    json.dump({"box": [x1 - x0, y1 - y0], "skill": 0, "circuits": infos}, open(os.path.join(OUT, "circuits.json"), "w"))
