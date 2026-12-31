"""ワリオランドの素材：コースの地図・扉・宝の場所（wl.py が手元の ROM から取り出す）と，宝・ワリオの絵（場所は recipe.json）"""
import base64, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image
import wl

WCOL = {0: "#f0b020", 1: "#f0b020", 2: "#e07828", 3: "#40b0e0", 4: "#e04838"}
TCOL = ["#e8b830", "#58b8e8", "#e86090", "#e8d050", "#d88838", "#70c860", "#e8b830", "#c878e0", "#e8a048", "#50c8b8", "#e86848", "#e8c040", "#5890e8", "#d0a060", "#b8b8d0"]


def build(g, theme, rom):
    R = wl.Rom(rom); b64 = lambda b: base64.b64encode(bytes(b)).decode(); out = os.path.join(theme, "assets"); L = []; G = {}; Q = {}
    for lv in range(43):
        c = R.course(lv); s = []
        for gf, q in c.pop("sets"): G.setdefault(gf, len(G)); Q.setdefault(q, len(Q)); s.append([G[gf], Q[q]])
        c["s"] = s; m = c["m"]; z = bytearray(); i = 0      # 地図は，同じマスの続きを縮めて持つ
        while i < 8192:
            j = i
            while j < 8192 and m[j] == m[i] and j - i < 255: j += 1
            z += bytes([m[i], j - i]); i = j
        c["m"] = b64(z); L.append(c)
    rec = json.load(open(os.path.join(g["dir"], "recipe.json"))); sheet = np.zeros((64, 700, 4), np.uint8); A = {}; x = 0; rgb = lambda h: [int(h[i:i + 2], 16) for i in (1, 3, 5)]; mix = lambda a, b, t: [int(p * (1 - t) + q * t) for p, q in zip(a, b)]
    for n, l, c in [("t" + k, v, TCOL[int(k) - 1]) for k, v in rec["t"].items()] + [("w" + k, v, WCOL[int(k)]) for k, v in rec["w"].items()]:
        c = rgb(c); pal = [mix(c, [255] * 3, .82), c, mix(c, [30, 0, 40], .55), [24, 12, 24]]; w = max(e[0] for e in l) + 8; h = max(e[1] for e in l) + 8
        for px, py, o, f, ob in reversed(l):
            for r in range(8):
                for k in range(8):
                    v = (rom[o + r * 2] >> (7 - k) & 1) | (rom[o + r * 2 + 1] >> (7 - k) & 1) << 1
                    if v: X = x + px + (7 - k if f & 1 else k); Y = py + (7 - r if f & 2 else r); sheet[Y, X, :3] = pal[ob >> (2 * v) & 3]; sheet[Y, X, 3] = 255
        A[n] = [x, 0, w, h]; x += w + 2
    Image.fromarray(sheet[:, :x]).save(os.path.join(out, "art.png"), optimize=True)
    D = {"L": L, "G": [b64(R.gfx(k)) for k in G], "Q": [b64(R.quads(k)) for k in Q]}
    open(os.path.join(out, "data.js"), "w", encoding="utf-8").write("window.ART = " + json.dumps(A) + ";\nwindow.WL = " + json.dumps(D, separators=(",", ":"), default=int) + ";\n")
