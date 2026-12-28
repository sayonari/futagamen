"""迷宮組曲の素材づくり（使う人の ROM から．numpy と Pillow だけ．撮影は要らない）
  assets/tiles.png … 部屋ごとの升目の絵（1 段＝1 部屋，37 個）／ out.png … 城の外の全体図
  assets/map.js    … 部屋の升目・扉・出口・店・隠し物の位置（ROM の表から組み立てる）
  assets/art.png   … ミロン・道具・楽器・敵など／ font.png … 数字
確かめ方と番地は NOTES.md．"""
import importlib.util, json, os
import numpy as np
from PIL import Image
import gamelib

HERE = os.path.dirname(os.path.abspath(__file__))
ROOMS = [1, 2, 4, 5, 6, 7, 8, 10, 11, 12, 13, 14, 15, 16, 18, 19, 20, 21, 22, 23, 24]
ROOMPAL = [(0x21, 0x15, 0x36), (0x19, 0x26, 0x30), (0x16, 0x26, 0x36), (0x0F, 0x27, 0x30)]      # $BBA3
BOSSPAL = [(0x21, 0x15, 0x37), (0x07, 0x27, 0x30), (0x00, 0x30, 0x30), (0x02, 0x15, 0x30)]      # $8A25
SONGPAL = [(0x21, 0x15, 0x37), (0x19, 0x27, 0x31), (0x07, 0x16, 0x37), (0x1A, 0x25, 0x30)]      # $9731
# 道具の番号（$079A＋n）→ 店の札の絵（$AE25 → $B196 の 4 枚組）
ITEMS = [0, 1, 2, 3, 5, 6, 8, 9, 10, 11, 12, 13, 14]


def load():
    s = importlib.util.spec_from_file_location("mkrom", os.path.join(HERE, "mkrom.py")); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); return m


def chain(r, k, v):
    """撃つたびに変わる壁（$A6BC，表 $A8EA）：最後に出る物と，撃つ回数"""
    n = 0
    while 0x18 <= v < 0x1C and n < 8: v = r.b(0xA8EA + k * 4 + v - 0x18); n += 1
    if v in (0x1C, 0x1D): v += 2; n += 1
    return v, n


def table(r):
    D = {"rooms": {}, "outer": [], "shops": [], "boss": []}
    ex = r.exits(); om = r.outside()
    for k in ROOMS:
        m = r.room_map(k); d = {"map": "".join("%02x" % v for v in m.flatten()), "coin": [], "honey": [], "soft": 0}
        for y in range(30):
            for x in range(32):
                v = int(m[y, x])
                if not 0x18 <= v <= 0x1F: continue
                e, n = chain(r, k, v)
                if e == 0x1E: d["coin"].append([x, y, n])
                elif e == 0x1F: d["honey"].append([x, y, n])
                d["soft"] += v < 0x1E
        if k < 9:
            def at(a):
                x, y = r.b(a + 2 * k), r.b(a + 1 + 2 * k)
                if x > 31: return None
                b = int(m[y + 1, x]); return [x, y, 0 if b < 8 or b == 8 or b == 9 else 1 if b == 0x16 else 2]      # すぐ下の升目：0＝あいている，1＝押すと動く岩，2＝こわす壁
            d["exit"] = at(0xDEB7); d["shop"] = at(0xDEC9)
            d["music"] = [r.b(0xD741 + 2 * k), r.b(0xD742 + 2 * k)]
            d["key"] = [[r.b(0xA94A + 4 * k + i), r.b(0xA94B + 4 * k + i)] for i in (0, 2)]
        x, y = r.b(0xD711 + 2 * k), r.b(0xD712 + 2 * k)
        if x < 32 and y < 30: d["bee"] = [x, y]
        d["push"] = [[x, y] for y in range(30) for x in range(32) if m[y, x] == 0x16]
        if len(d["push"]) > 12: d["push"] = []            # 6 番の部屋の天井のように，柄として並んでいるだけの所
        # 出口（端を抜ける所と，扉）．b＝行き先に番人
        out = []
        for t, a, b in ex:
            if a["room"] != k or (t == 0xDF49) != (k < 10 and k != 9) or (t == 0xE00D) != (k >= 0x15): continue
            out.append([a["x"], a["y"], b["room"], b["x"], b["y"], a["f"], b["f"]])
        d["out"] = out; D["rooms"][k] = d
    for x, y, shop, to in r.outer_doors(): D["outer"].append([x, y, int(om[y, x]), shop, to["room"], to["x"], to["y"], to["f"]])
    for i in range(15): D["shops"].append([r.b(0xB305 + i), r.b(0xB2D8 + i) >> 6])      # 値段，2 番めの品（0＝話，1＝パワー $5，2＝ハイパワー $15）
    D["boss"] = [r.b(0xCB9C + i) for i in range(8)]; D["bossx"] = list(r.b(0x8912, 7))
    D["omap"] = "".join("%02x" % v for v in om.flatten())
    return D


def build(g, theme, rom):
    mk = load(); r = mk.Rom(rom); A = os.path.join(theme, "assets")
    # 部屋の升目
    sheet = np.zeros((len(ROOMS) * 16, 37 * 16, 3), np.uint8)
    for i, k in enumerate(ROOMS): sheet[i * 16:i * 16 + 16] = np.hstack(r.metas(k)[0])
    Image.fromarray(sheet).save(os.path.join(A, "tiles.png"), optimize=True)
    mt = r.outside_metas(); Image.fromarray(np.vstack([np.hstack([mt[v] for v in row]) for row in r.outside()])).save(os.path.join(A, "out.png"), optimize=True)
    D = table(r); D["order"] = ROOMS
    open(os.path.join(A, "map.js"), "w", encoding="utf-8").write("window.MK=" + json.dumps(D, separators=(",", ":")) + ";\n")
    # 絵
    P = {}; S = lambda n, i, sh, pal=ROOMPAL: P.__setitem__(n, r.sprite(i, sh, pal))
    for n, i in (("me", 0), ("me2", 1), ("meback", 4)): P[n] = r.frame(i, 2, ROOMPAL[0])
    for n, i in (("bee", 0x42), ("key", 0x46), ("music", 0x33)): S(n, i, 2)
    for n, i in (("crown", 0x49), ("wand", 0x4A)): S(n, i, 4)
    for n, i in (("note", 0x0D), ("notes", 0x1E), ("sharp", 0x11), ("flat", 0x58)): S(n, i, 0, SONGPAL)
    P["crystal"] = r.sprite(4, 0, BOSSPAL)
    for j in range(7): S("in%d" % j, r.b(0xC0FA + j), 0, SONGPAL)      # 演奏の場面で並ぶ楽器（取った順）
    for i in ITEMS:
        t = r.b(0xB196 + r.b(0xAE25 + i) * 4, 4); P["it%d" % i] = r.block(3, list(t), 2, (0x16, 0x26, 0x37))
    T = r.metas(1)[0]; a = np.full((32, 16, 4), 255, np.uint8); a[:16, :, :3] = T[8]; a[16:, :, :3] = T[9]; P["door"] = a
    for n, v in (("coin", 30), ("honey", 31)): a = np.full((16, 16, 4), 255, np.uint8); a[:, :, :3] = T[v]; P[n] = a
    for j in range(1, 8): P["boss%d" % j] = r.boss(0, BOSSPAL[r.b(0xCBA3 + j) & 3])
    W, x, y, rh, pos = 512, 0, 0, 0, {}
    for n in sorted(P, key=lambda n: (-P[n].shape[0], n)):
        h, w = P[n].shape[:2]
        if x + w > W: x, y, rh = 0, y + rh + 1, 0
        pos[n] = [x, y, w, h]; x += w + 1; rh = max(rh, h)
    im = np.zeros((y + rh, W, 4), np.uint8)
    for n, (x, y, w, h) in pos.items(): im[y:y + h, x:x + w] = P[n]
    Image.fromarray(im).save(os.path.join(A, "art.png"), optimize=True)
    # 部屋に居る者の絵（番号 0〜$69．上段＝小部屋 1〜7，下段＝それ以外）
    foe = np.zeros((7 * 16 * 2, 256, 4), np.uint8)
    for s, sh in enumerate((2, 4)):
        for i in range(0x6A): yy = (s * 7 + i // 16) * 16; foe[yy:yy + 16, i % 16 * 16:i % 16 * 16 + 16] = r.sprite(i, sh, ROOMPAL)
    Image.fromarray(foe).save(os.path.join(A, "foe.png"), optimize=True)
    open(os.path.join(A, "art.js"), "w", encoding="utf-8").write("window.ART=" + json.dumps(pos, separators=(",", ":")) + ";\n")
    T = r.tiles(2); f = [T[i] for i in range(10)] + [T[0x17]]
    gamelib.font_png(f, os.path.join(A, "font.png"))
