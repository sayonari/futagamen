"""エキサイトバイクの素材：字，バイクの絵，全 5 コースの全体図，コースの障害の表．
先に python3 games/excitebike/capture_tracks.py で .cache/excitebike/tracks/ に絵と位置の表を作っておく．障害の表（種類・位置・レーン）は，全体図の色から拾う（features）．"""
import json, os
import numpy as np
from PIL import Image
import gamelib


def atlas(spr, path_png, path_js, width=256):
    """{名前: (h,w,4) の配列} を1枚に詰める → art.png と位置の表 art.js"""
    x = y = row = 0; pos = {}; items = sorted(spr.items(), key=lambda k: -k[1].shape[0])
    for n, q in items:
        h, w = q.shape[:2]
        if x + w > width: x, y, row = 0, y + row + 1, 0
        pos[n] = [x, y, w, h]; x += w + 1; row = max(row, h)
    s = np.zeros((y + row + 1, width, 4), np.uint8)
    for n, q in items: x, y, w, h = pos[n]; s[y:y + h, x:x + w] = q
    Image.fromarray(s).save(path_png, optimize=True)
    with open(path_js, "w") as f: f.write("window.ART=" + json.dumps(pos, separators=(",", ":")) + ";")


def rgba(q, col):
    o = np.zeros(q.shape + (4,), np.uint8)
    for v in (1, 2, 3):
        if col[v - 1]: o[q == v] = col[v - 1] + (255,)
    return o


def spans(xs, gap):
    """とびとびの x を，すき間 gap までまとめて [始め, 終わり, 数] の列に"""
    rr = []
    for x in xs:
        if rr and x - rr[-1][1] <= gap: rr[-1][1] = int(x); rr[-1][2] += 1
        else: rr.append([int(x), int(x), 1])
    return rr


def features(im):
    """コース図（高さ 152）から障害を拾う → [x, 幅, 種類, 高さ, レーンのビット（1＝いちばん奥 … 8＝いちばん手前）]
    種類：0 小さなコブ，1 山，2 高い山，3 大ジャンプ台，4 奥だけの台，5 溝，6 冷える矢印，7 泥（高架の下の草むらも）"""
    a = np.array(im.convert("RGB")).astype(int); H = 136; eq = lambda c: np.abs(a - np.array(c)).sum(2) < 30
    def top(q):
        v, c = np.unique(q.reshape(-1, 3), axis=0, return_counts=True); return [tuple(int(z) for z in v[i]) for i in np.argsort(-c)]
    bg = top(a[46:60])[0]; rest = [c for c in top(a[60:H]) if c != bg and sum(c) > 30][:3]; two = sorted(rest[1:], key=sum); ol, pk, void = eq(two[0]), eq(two[1]), eq(bg)      # 地の外・道・影・日なたの色はコースごとに違う
    dark = ol | pk; up, lo = dark[86:112].sum(0), dark[112:H].sum(0); flat = np.ones(a.shape[1], bool); hill, out = [], []
    for x0, x1, _ in spans(np.nonzero((up >= 15) | (lo >= 15))[0], 3):
        flat[max(0, x0 - 2):x1 + 3] = False; w = x1 - x0 + 1
        if w < 7: continue
        col = dark[40:H, x0:x1 + 1]; h = H - 40 - int(np.nonzero(col.any(1))[0].min()); u, l = up[x0:x1 + 1].max() >= 15, lo[x0:x1 + 1].max() >= 15; b = 15 if u and l else 3 if u else 12
        if w < 8 and h < 52: continue      # 溝のふち
        if hill and h < 60 and hill[-1][3] < 60 and x0 - hill[-1][0] - hill[-1][1] <= 10 and hill[-1][1] < 12: hill[-1][1] = x1 - hill[-1][0] + 1; continue      # コブは左右が別の色で2つに見える
        hill.append([x0, w, 0, h, b])
    for q in hill: q[2] = 7 if q[3] > 80 and q[4] == 12 else 0 if q[3] < 60 else 3 if q[3] > 90 else 4 if q[4] != 15 else 2 if q[3] >= 70 else 1; out.append(q)
    for ln in range(4):
        y0 = 87 + 12 * ln
        for x0, x1, c in spans(np.nonzero(pk[y0:y0 + 12].sum(0) * flat >= 1)[0], 6):
            if 5 <= x1 - x0 <= 24 and c >= 5: out.append([x0, x1 - x0 + 1, 6, 0, 1 << ln])
        for x0, x1, c in spans(np.nonzero(ol[y0:y0 + 12].sum(0) * flat >= 5)[0], 6):
            if 10 <= x1 - x0 <= 40 and c >= 8: out.append([x0, x1 - x0 + 1, 7, 0, 1 << ln])
    out = [q for q in out if q[2] != 7 or not any(z[2] == 6 and abs(z[0] - q[0]) < 16 for z in out)]
    for x0, x1, _ in spans(np.nonzero(void[88:H].sum(0) >= 14)[0], 2):
        if x1 - x0 > 30: q = void[88:H, x0 + 8:x1 - 8]; u, l = q[4:20].mean() > .6, q[28:44].mean() > .6; out.append([x0, x1 - x0 + 1, 5, 0, 15 if u and l else 3 if u else 12])
    mud = {}      # 同じ所の泥は1つにまとめる
    for q in [q for q in out if q[2] == 7]:
        k = next((k for k in mud if abs(k - q[0]) < 12), None)
        if k is None: mud[q[0]] = q
        else: mud[k][4] |= q[4]
    return sorted([q for q in out if q[2] != 7] + list(mud.values()))


def build(g, theme, rom):
    tiles = gamelib.chr_tiles(rom); assets = os.path.join(theme, "assets")
    gamelib.font_png([tiles[256 + i] for i in range(48)], os.path.join(assets, "font.png"), plane=3)     # 字は色 3（地は色 2）
    src = os.path.join(g["cache"], "tracks")
    assert os.path.exists(os.path.join(src, "tracks.json")), "先に python3 games/excitebike/capture_tracks.py を実行してください"
    infos = json.load(open(os.path.join(src, "tracks.json"))); keep = []
    for i in infos:
        im = Image.open(os.path.join(src, i["file"])); im.convert("P", palette=Image.ADAPTIVE, colors=32).save(os.path.join(assets, i["file"]), optimize=True)
        keep.append({"track": i["track"], "lap": i["lap"], "width": i["width"], "file": i["file"], "ed": i["ed"], "h": 152, "fe": features(im)})
    with open(os.path.join(assets, "tracks.js"), "w") as f: f.write("window.EB_TRACKS=" + json.dumps(keep, separators=(",", ":")) + ";")
    bike = lambda n, col: rgba(np.hstack([np.vstack([tiles[t] for t in c]) for c in ((0xFC, n, n + 1), (n + 2, n + 3, n + 4), (0xFC, n + 5, n + 6))]), col)
    s = {k: bike(0x11, c) for k, c in (("bike", ((214, 40, 30), (30, 30, 60), (255, 255, 255))), ("ghost", ((120, 200, 255), (60, 120, 200), (235, 248, 255))))}
    atlas(s, os.path.join(assets, "art.png"), os.path.join(assets, "art.js"))
