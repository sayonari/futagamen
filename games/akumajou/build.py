"""悪魔城ドラキュラの素材を，手元の ROM の表から作る（撮影はしない）．
  map<0〜6>.png … 絵の組ごとに，部屋の全体図を縦に並べた物（上の 16 ドットは捨てる）
  art.png・art.js … 人物・品物の絵（kit.js の K.spr．敵は「e組_番号」で，[x, y, 幅, 高さ, 足もとからのずれ x, y]）と，window.AK＝{rooms, candles, treasures, walls, doors}"""
import json, os, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import romdata, gamelib
# 名前: (絵を読む面, 絵の番号)
ART = {"simon": (1, 1), "bag": (1, 0x49), "h1": (1, 0x4A), "h2": (1, 0x26), "whip": (1, 0x6F), "pork": (1, 0x4B), "dagger": (1, 0x50), "boom": (1, 0x27), "rosary": (1, 0x72), "water": (1, 0x2B), "axe": (1, 0x4C), "potion": (1, 0x2C), "watch": (1, 0x2D), "two": (1, 0x51), "three": (1, 0x52), "up": (1, 0xE5), "crown": (4, 0xDF), "chest": (4, 0xE0), "moai": (4, 0xE2), "orb": (1, 0xA2), "candle": (1, 0x31),
       "b0": (3, 0xA1), "b1": (6, 0x78), "b2": (9, 0x69), "b3": (12, 0x91), "b4": (15, 0xC2), "b6": (18, 0x7A), "fleaman": (12, 0x82), "scythe": (15, 0xC6), "ghoul": (1, 0x20), "fish": (3, 0x3F), "pill": (9, 0x53)}
SETS = [1, 4, 7, 10, 13, 16, 18]          # 絵の組ごとの，代わりの面
# 敵の絵（動かして見た番号．NOTES.md）
FOES = [n for r in "20-25 3a-3d 3f-49 53-55 57 64-65 67-6a 73-76 78-7b 7d-7e 82-86 88-8b 8f-92 9a-a1 b1-b8 be-bf c2-d5".split() for n in range(int(r[:2], 16), int(r[-2:], 16) + 1)]


def atlas(spr, path_png, width=512):
    x = y = row = 0; pos = {}
    for n, (q, ox, oy) in sorted(spr.items(), key=lambda k: (-k[1][0].shape[0], k[0])):
        h, w = q.shape[:2]
        if x + w > width: x, y, row = 0, y + row + 1, 0
        pos[n] = [x, y, w, h, ox, oy]; x += w + 1; row = max(row, h)
    s = np.zeros((y + row + 1, width, 4), np.uint8)
    for n, (q, _, _) in spr.items(): x, y, w, h = pos[n][:4]; s[y:y + h, x:x + w] = q
    Image.fromarray(s).save(path_png, optimize=True); return pos


def build(g, theme, rom):
    a = os.path.join(theme, "assets"); R = romdata.Rom(gamelib.prg(rom)); V = {}; art = {}
    vram = lambda s: V.setdefault(R.u8(7, 0xC8D4 + s), None) or V.__setitem__(R.u8(7, 0xC8D4 + s), R.vram(s)) or V[R.u8(7, 0xC8D4 + s)]
    def put(name, s, n):
        q = R.sprite(vram(s), n)
        if q is None: return
        im, ox, oy = q; ys, xs = np.nonzero(im[..., 3])
        if len(ys) == 0: return
        im = im[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        if im.shape[0] <= 96 and im.shape[1] <= 96: art[name] = (im, int(ox + xs.min()), int(oy + ys.min()))
    for n, (s, k) in ART.items(): put(n, s, k)
    # 伯爵は，体と頭が別の絵
    b, h = R.sprite(vram(18), 0xD0)[0], R.sprite(vram(18), 0xD2)[0]; w = max(b.shape[1], h.shape[1] + 4); im = np.zeros((b.shape[0] + 15, w, 4), np.uint8); im[15:, :b.shape[1]] = b; r = im[:h.shape[0], 4:4 + h.shape[1]]; m = h[..., 3] > 0; r[m] = h[m]; art["b5"] = (im, 0, 0)
    for k, s in enumerate(SETS):
        for n in FOES: put("e%d_%x" % (k, n), s, n)
    for n in range(1, 0x1A): put("s%x" % n, 1, n)
    pos = atlas(art, os.path.join(a, "art.png")); rooms = []; rows = {}; D = {"candles": [], "treasures": [], "walls": [], "doors": []}
    for s in range(19):
        k = R.u8(7, 0xC8D4 + s) - 3; rooms.append([])
        for r in range(len(R.rooms(s))):
            im = R.room(s, r)[16:]; L = rows.setdefault(k, []); rooms[s].append([k, sum(len(i) for i in L), im.shape[1]]); L.append(im)
        D["candles"].append([[[x, y, it] for x, y, it, _ in R.spawns(s, r)[0] if it & 15 not in (0, 1)] for r in range(len(R.rooms(s)))])
        D["treasures"].append(R.treasures(s)); D["walls"].append(R.walls(s)); b = R.at(7, 0xFC7D + s * 2, 2); D["doors"].append([b[0] & 1, b[0] & 0xFE, b[1]])
    for k, L in rows.items():
        w = max(i.shape[1] for i in L); o = np.zeros((sum(len(i) for i in L), w, 3), np.uint8); y = 0
        for i in L: o[y:y + len(i), :i.shape[1]] = i; y += len(i)
        Image.fromarray(o).quantize(16, dither=0).save(os.path.join(a, "map%d.png" % k), optimize=True)
    D["rooms"] = rooms
    with open(os.path.join(a, "art.js"), "w", encoding="utf-8") as f: f.write("window.ART=" + json.dumps(pos, separators=(",", ":")) + ";window.AK=" + json.dumps(D, separators=(",", ":"), default=int) + ";")
