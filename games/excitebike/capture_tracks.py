"""ゲーム自身に走らせて，全 5 コースの 1 周ぶんの全体図を作る．
SELECTION A でコースを選び，アクセル（A）を押し続けて走らせ，横スクロール（$12 の増分）に合わせて画面をつなぐ．
自分のバイクが写らないよう，画面の右側（x=96〜255）だけを使う．
コースのデータの読み出し位置（$ED）が変わったときの横位置も記録する（下画面はこれで現在地を出す）．
出力: .cache/excitebike/tracks/track<N>.png と tracks.json（ROM 由来の絵なので git には入れない）
  python3 games/excitebike/capture_tracks.py"""
import json, os, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gl

OUT = os.path.join(gl.CACHE, "tracks"); os.makedirs(OUT, exist_ok=True)
Y0, Y1, X0 = 40, 192, 96


def start(g, mode, track):
    """タイトルから mode（0=A，1=B）・コース track（0〜4）でレースを始め，スタート前の状態にする"""
    if not g.has("title"): g.n.run(240); g.save("title")
    g.load("title")
    for _ in range(mode): g.seq("select:5 w:20")
    g.seq("start:5 w:120")
    for _ in range(track): g.seq("right:5 w:20")
    g.seq("start:5 w:300")


def capture(g, track):
    n = g.n; start(g, 0, track)
    canvas = np.zeros((Y1 - Y0, 40 * 256, 3), np.uint8); X = 0; last = int(n.ram[0x12]); table = {}; lap = None; laps0 = None
    crashes = 0; prev_st = 0
    for f in range(9000):
        n.hold("a"); n.run(1); r = n.ram
        s = int(r[0x12]); X += (s - last) & 255; last = s
        if laps0 is None and r[0x57]: laps0 = int(r[0x57])
        if lap is None:
            ed = int(r[0xED])
            if ed not in table: table[ed] = X
            x0 = 0 if f == 0 else X0
            canvas[:, X + x0:X + 256] = n.frame[Y0:Y1, x0:256]
            if laps0 and r[0x57] < laps0: lap = X; end = X + 300
        elif X > end: break
        if r[0xF2] == 1 and prev_st != 1: crashes += 1
        prev_st = int(r[0xF2])
    n.pad = 0
    info = {"track": track, "lap": lap, "laps": laps0, "width": lap + 256, "ed": sorted(table.items()), "file": "track%d.png" % (track + 1), "crashes": crashes}
    Image.fromarray(canvas[:, :lap + 256]).save(os.path.join(OUT, info["file"]))
    return info


if __name__ == "__main__":
    g = gl.G(); infos = []
    for t in range(5):
        i = capture(g, t); infos.append(i)
        print(i["track"], "lap", i["lap"], "laps", i["laps"], "ed", len(i["ed"]), i["ed"][:6], "crashes", i["crashes"])
    json.dump(infos, open(os.path.join(OUT, "tracks.json"), "w"))
