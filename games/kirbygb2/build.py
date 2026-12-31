"""星のカービィ２の素材：178 の部屋の地図・扉・置いてある物（k2.py が手元の ROM から取り出す）と，物と仲間の絵（場所は recipe.json）"""
import base64, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image
import k2

ITEM = {60: "r", 61: "k", 62: "c", 130: "?", 161: "D", 76: "u", 104: "u", 106: "u", 77: "t", 75: "e", 78: "e", 79: "s", 10: 0, 210: 0, 24: 1, 13: 2, 18: 3, 20: 3, 26: 4, 15: 5, 80: 6}
COL = dict(an1="#d8a060", an2="#58a0e0", an3="#8878d8", bag="#e8c890", drop="#58c8f0", tomato="#e84848", drink="#58c078", up="#f07898", star="#f8c830", fire="#f07028", paras="#e878a8", stone="#a89078", cutter="#e8b040", needle="#70a848", spark="#f0d030", ice="#68b8f0")


def build(g, theme, rom):
    R = k2.Rom(rom); b64 = lambda b: base64.b64encode(bytes(b)).decode(); out = os.path.join(theme, "assets"); rooms, st = R.stages(); S = {}; L = []
    for d in rooms:
        s = S.setdefault(d["set"], len(S)); m = d["m"]; z = bytearray(); i = 0
        while i < len(m):
            j = i
            while j < len(m) and m[j] == m[i] and j - i < 255: j += 1
            z += bytes([m[i], j - i]); i = j
        L.append(dict(w=d["w"], h=d["h"], x=d["x"], y=d["y"], m=b64(z), s=s, dr=[[q["x"], q["y"], q["k"], q["to"], q["sc"][0] if q["sc"] else 0] for q in d["dr"]], it=[[x, y, ITEM[k]] for x, y, k in d["it"] if k in ITEM]))
    T = []
    for k in S: a, b = R.tiles(k); T.append([b64(a), b64(b)])
    rgb = lambda h: [int(h[i:i + 2], 16) for i in (1, 3, 5)]; mix = lambda a, b, t: [int(p * (1 - t) + q * t) for p, q in zip(a, b)]; sheet = np.zeros((48, 700, 4), np.uint8); A = {}; x = 0; cache = {}
    def tile(s):
        if isinstance(s, int): return rom[s:s + 16]
        o, i = s
        if o not in cache: cache[o] = R.dec(o)
        return cache[o][i:i + 16]
    for n, l in json.load(open(os.path.join(g["dir"], "recipe.json"))).items():
        c = rgb(COL[n]); pal = [mix(c, [255] * 3, .85), mix(c, [255] * 3, .25), mix(c, [40, 0, 50], .45), [32, 12, 40]]; w = max(e[0] for e in l) + 8; h = max(e[1] for e in l) + 8
        for px, py, o, f, ob in reversed(l):
            t = tile(o)
            for r in range(8):
                for k in range(8):
                    v = (t[r * 2] >> (7 - k) & 1) | (t[r * 2 + 1] >> (7 - k) & 1) << 1
                    if v: X = x + px + (7 - k if f & 1 else k); Y = py + (7 - r if f & 2 else r); sheet[Y, X, :3] = pal[ob >> (2 * v) & 3]; sheet[Y, X, 3] = 255
        A[n] = [x, 0, w, h]; x += w + 2
    for i, c in enumerate(["#f07898", "#f07028", "#e878a8", "#a89078", "#e8b040", "#70a848", "#e8c820", "#58b0f0"]):      # 能力の札（いまの能力の絵）
        c = rgb(c); pal = [[255, 255, 255], mix(c, [255] * 3, .35), c, mix(c, [30, 0, 40], .72)]
        for q in range(4):
            t = rom[0x1D83E + 64 * i + 16 * q:][:16]; px, py = (q >> 1) * 8, (q & 1) * 8
            for r in range(8):
                for k in range(8): sheet[py + r, x + px + k] = pal[(t[r * 2] >> (7 - k) & 1) | (t[r * 2 + 1] >> (7 - k) & 1) << 1] + [255]
        A["a%d" % (i - 1)] = [x, 0, 16, 16]; x += 18
    Image.fromarray(sheet[:, :x]).save(os.path.join(out, "art.png"), optimize=True)
    D = {"R": L, "S": [[q["lv"], q["no"], q["rooms"]] for q in st], "T": T}
    open(os.path.join(out, "data.js"), "w", encoding="utf-8").write("window.ART = " + json.dumps(A) + ";\nwindow.KB = " + json.dumps(D, separators=(",", ":"), default=int) + ";\n")
