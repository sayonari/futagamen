"""グーニーズの素材：エリアの地図（部屋ごとに切り出し，紙の上に詰めて並べ直す），持ち物と人物の絵，隠し品・牢屋・ドア・はしごの場所の表．
絵と表はどれも手元の ROM から作る（git には入れない）．先に次の2つを動かす（game.json の steps）：
  capture_map.py（全ページの絵），capture_items.py（持ち物の絵）
物の場所は PRG 内の物体の表から読む（NOTES.md「物体の表」）．人物の組（置き場所・絵の番号・色）は sprites.json（動かした時の人物の表 $0200 から写した番号だけ）"""
import json, os
import numpy as np
from PIL import Image
import gamelib

# 部屋の置き場所（エリア → {部屋の左端のページ: (列, 段)}）．はしごでつながる部屋は上下にぴったり重ね，つながらない部屋は空いた所へ寄せる
LAY = {1: {106: (0, 0)}, 2: {16: (0.95, 0), 13: (2, 0), 21: (0, 1), 113: (0, 2.12)}, 3: {25: (0, 0), 35: (0, 1)},
       4: {36: (3.1, 0), 45: (2.1, 1), 55: (2.1, 2), 67: (4.1, 3), 77: (4.1, 4), 136: (0, 3.12), 144: (0, 4.24)},
       5: {51: (0, 0), 62: (1, 1), 72: (1, 2), 150: (0, 3.12), 160: (0, 4.12)}, 6: {83: (0, 0)},
       7: {85: (2, 0), 93: (0, 1), 185: (0, 2.12), 191: (0, 3.24)}, 8: {196: (0, 0)}, 9: {97: (0, 0)}}
SOLID = 88          # このページは岩だけ（右端の部屋の奥）．スクロールで入れないので使わない


def objects(prg, page):
    B = lambda a: prg[a - 0x8000]
    rng = [(B(0xBCA8 + 2 * i), B(0xBCA9 + 2 * i)) for i in range(10)]
    idx = B(0xD161 + page); base = 0xD22B + idx * 16; out = []
    for k in range(8):
        b0, t = B(base + 2 * k), B(base + 2 * k + 1)
        if t == 0xFF: continue
        cls = next((i for i, (lo, hi) in enumerate(rng) if lo <= t < hi), 10)
        out.append((t, b0 & 0xF8, B(0xBCC9 + B(0xBCBE + cls) + (b0 & 7))))
    return out


def atlas(spr, a, width=256):
    x = y = row = 0; pos = {}; items = sorted(spr.items(), key=lambda k: -k[1].shape[0])
    for n, q in items:
        h, w = q.shape[:2]
        if x + w > width: x, y, row = 0, y + row + 1, 0
        pos[n] = [x, y, w, h]; x += w + 1; row = max(row, h)
    s = np.zeros((y + row + 1, width, 4), np.uint8)
    for n, q in items: x, y, w, h = pos[n]; s[y:y + h, x:x + w] = q
    Image.fromarray(s).save(os.path.join(a, "art.png"), optimize=True)
    with open(os.path.join(a, "art.js"), "w") as f: f.write("window.ART=" + json.dumps(pos, separators=(",", ":")) + ";")


def men(T, path):
    out = {}
    for n, d in json.load(open(path)).items():
        W, H = max(q[0] for q in d["t"]) + 8, max(q[1] for q in d["t"]) + 8; im = np.zeros((H, W, 4), np.uint8)
        for x, y, t, f in d["t"]:
            q = T[t]; q = q[:, ::-1] if f & 64 else q; q = q[::-1] if f & 128 else q
            for v in (1, 2, 3): im[y:y + 8, x:x + 8][q == v] = tuple(d["c"][str(f & 3)][v - 1]) + (255,)
        out[n] = im
    return out


def build(g, theme, rom):
    prg = gamelib.prg(rom); T = gamelib.chr_tiles(rom); c = g["cache"]; a = os.path.join(theme, "assets")
    for f in ("map/map.json", "icons.png", "icons.json"):
        assert os.path.exists(os.path.join(c, f)), "素材がありません．games/goonies/ で capture_map.py と capture_items.py を実行してください"
    gamelib.font_png([T[512 + 0x30 + i] for i in range(48)], os.path.join(a, "font.png"))
    s = men(T, os.path.join(os.path.dirname(os.path.abspath(__file__)), "sprites.json"))
    ic = np.array(Image.open(os.path.join(c, "icons.png")).convert("RGBA"))
    for i, n in enumerate(json.load(open(os.path.join(c, "icons.json")))):
        q = ic[:, i * 16:i * 16 + 16]; ys, xs = np.nonzero(q[..., 3]); s[n] = q[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    atlas(s, a)
    meta = json.load(open(os.path.join(c, "map", "map.json"))); os.makedirs(os.path.join(a, "map")); pg = {}
    for n, m in meta.items():
        im = Image.open(os.path.join(c, "map", "area%s.png" % n)).convert("RGB")
        for p, (x, y) in m["pages"].items(): pg[int(p)] = (int(n), im.crop((x, y, x + 256, y + m["ph"])))
    data = {"areas": {}, "btn": [list(prg[0x5082:0x508C]), list(prg[0x508C:0x5096])]}
    for n, lay in LAY.items():
        rooms = []; pages = {}
        for lo, hi in meta[str(n)]["rooms"]:
            hi = min(hi, SOLID - 1) if lo < SOLID else hi; col, row = lay[lo]; x, y = round(col * 256), round(row * 176); rooms.append([lo, hi, x, y, (hi - lo + 1) * 256])
            for p in range(lo, hi + 1): pages[p] = [x + (p - lo) * 256, y]
        W, H = max(r[2] + r[4] for r in rooms), max(r[3] + 176 for r in rooms); im = Image.new("RGBA", (W, H))
        for p, (x, y) in pages.items(): im.paste(pg[p][1], (x, y))
        im.quantize(48, method=Image.Quantize.FASTOCTREE).save(os.path.join(a, "map", "area%d.png" % n), optimize=True)
        spots, cages, ports, lock = [], [], [], None
        for p, (px, py) in sorted(pages.items()):
            for t, x, y in objects(prg, p):
                X, Y = px + x, py + y - 48          # 絵の中の位置（上の帯 48 ドットぶんを引く）
                if t < 0x18: spots.append([t, p, X, Y])
                elif t < 0x20: cages.append([t - 0x18, p, X, Y])
                elif t in (0x30, 0x31): lock = [p, X, Y]
                elif t == 0x38: ports.append([0, p, X + 8, Y + 16, p + 100 if p < 100 else p - 100])     # どくろのドア：±100 ページ
                elif t == 0x42: ports.append([1, p, X + 4, 168 + py, p + 10])                             # 下へ出るはしご・つた
                elif y == 0x30 and any(u == 0x42 and abs(v - x) < 8 for u, v, _ in objects(prg, p - 10)): ports.append([2, p, X + 4, 8 + py, p - 10])      # 上へ出るはしご
        ports = [q + [pg[q[4]][0] if q[4] in pg else 0] for q in ports]
        data["areas"][n] = {"w": W, "h": H, "pages": pages, "rooms": rooms, "spots": spots, "cages": cages, "ports": ports, "lock": lock}
    with open(os.path.join(a, "data.js"), "w") as f: f.write("window.GOONIES_DATA=" + json.dumps(data, separators=(",", ":")) + ";")
