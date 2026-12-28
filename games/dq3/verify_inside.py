"""町・城・洞窟の中の地図の確かめ：下画面が使う表（$7400 地形，$7200 絵の番号，$7300 色の組）から，ゲームの画面の並び（PPU の名前表・属性表）を組み直して比べる．
  python3 games/dq3/verify_inside.py [か所の数]      （先に capture_tiles.py・explore_places.py を動かしておく）
主人公のまわり 15×13 マス．屋根の付いたマスは，外にいるあいだは屋根の絵が出るので別に数える．"""
import json, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import explore_places as ep

N = int(sys.argv[1]) if len(sys.argv) > 1 else 12
nes = ep.ct.Nes(game="dq3"); S = ep.ct.ret_state(nes); ng = done = 0
for p in json.load(open(os.path.join(ep.C, "places.json"))):
    if p["map"] is None or done >= N: continue
    r, _ = ep.enter(nes, S, p)
    if r is None: continue
    done += 1; W, H, px, py = r["mw"], r["mh"], r["px"], r["py"]
    m = nes.peek(0x7400, W * H).reshape(H, W); mch = nes.peek(0x7200, 128).reshape(32, 4); mat = nes.peek(0x7300, 32) & 3
    nt = [nes.vpeek(0x2000 + k * 0x400, 0x400) for k in range(4)]; big = np.zeros((60, 64), int); at = np.zeros((30, 32), int)
    for k in range(4):
        Y, X = (k >> 1) * 30, (k & 1) * 32; big[Y:Y + 30, X:X + 32] = nt[k][:960].reshape(30, 32)
        for y in range(15):
            for x in range(16): at[Y // 2 + y, X // 2 + x] = nt[k][960 + (y // 2) * 8 + x // 2] >> ((y % 2) * 4 + (x % 2) * 2) & 3
    best = (-1, 0, 0, 0)
    for oy in range(30):                   # 画面のずれ（スクロール）は，いちばん合う所を探す
        for ox in range(32):
            ok = n = roof = 0
            for y in range(-6, 7):
                for x in range(-7, 8):
                    if not (0 <= py + y < H and 0 <= px + x < W): continue
                    v = int(m[py + y, px + x])
                    if v >= 0x20: roof += 1; continue
                    Y, X = (oy + y) % 30, (ox + x) % 32; n += 1; ok += (big[Y * 2:Y * 2 + 2, X * 2:X * 2 + 2].ravel() == mch[v]).all() and at[Y, X] == mat[v]
            if ok > best[0]: best = (ok, n, roof, 0)
    ng += best[0] < best[1] * 0.9; print("%-8s マップ %3d %2dx%2d  合ったマス %d / %d（屋根つき %d）" % (p["kind"], r["map"], W, H, best[0], best[1], best[2]), flush=True)
print("合格" if done and not ng else "NG %d" % ng, done, "か所"); sys.exit(bool(ng))
