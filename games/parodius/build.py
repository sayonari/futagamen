"""パロディウスだ！の素材：面の横長の絵とボスの写真，出てくる敵の台本と絵（capture_stages.py が先に作る），自機・カプセル・ベルの絵（sprites.json の番号と色を手元の ROM の CHR から）．
drops.json＝カプセル（4）・ベル（6）を落とした隊の出る位置と高さ（自動で撃ちながら全部の面を1回通して記録した数．絵ではない）"""
import json, os, shutil
import numpy as np
from PIL import Image
import gamelib
SAME = {13: "0_13", 16: "0_16"}; SKIP = {"4": {70, 87, 95, 97, 99, 100, 101, 102, 108}, "7": {69, 106}, "1": set(), "0": set()}      # ほかの面のほうがきれいな絵／船の部品など，敵ではない物


def build(g, theme, rom):
    here = os.path.dirname(os.path.abspath(__file__)); a = os.path.join(theme, "assets"); c = os.path.join(g["cache"], "stages"); d = json.load(open(os.path.join(c, "data.json"))); M = Image.open(os.path.join(c, "men.png")).convert("RGBA"); s = {}
    for k, (x, y, w, h) in d["men"].items():
        st, t = k.split("_")
        if int(t) not in SKIP.get(st, ()): x, y, w, h = d["men"].get(SAME.get(int(t), k), d["men"][k]); s[k] = np.array(M.crop((x, y, x + w, y + h)))
    b = rom[16 + rom[4] * 16384:]
    for n, q in json.load(open(os.path.join(here, "sprites.json"))).items():
        im = np.zeros((max(t[1] for t in q["t"]) + 8, max(t[0] for t in q["t"]) + 8, 4), np.uint8)
        for x, y, t, f in q["t"]:
            v = np.unpackbits(np.frombuffer(b[t * 16:t * 16 + 16], np.uint8).reshape(2, 8, 1), axis=2); v = v[0] + v[1] * 2; v = v[:, ::-1] if f & 64 else v; v = v[::-1] if f & 128 else v
            for p in (1, 2, 3): im[y:y + 8, x:x + 8][v == p] = tuple(q["c"][str(f & 3)][p - 1]) + (255,)
        ys, xs = np.nonzero(im[..., 3]); s[n] = im[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    x = y = row = 0; P = {}; S = np.zeros((1600, 512, 4), np.uint8)
    for n, q in sorted(s.items(), key=lambda k: -k[1].shape[0]):
        h, w = q.shape[:2]
        if x + w > 512: x, y, row = 0, y + row + 1, 0
        S[y:y + h, x:x + w] = q; P[n] = [x, y, w, h]; x += w + 1; row = max(row, h)
    Image.fromarray(S[:y + row + 1]).save(os.path.join(a, "art.png"), optimize=True)
    with open(os.path.join(a, "art.js"), "w") as f: f.write("window.ART=" + json.dumps(P, separators=(",", ":")) + ";")
    for i in range(9):
        for k in "sb": shutil.copy(os.path.join(c, "%s%d.png" % (k, i)), a)
    wave = [[w for w in W if "%d_%d" % (i, w[3]) in P] for i, W in enumerate(d["wave"])]
    with open(os.path.join(a, "data.js"), "w") as f: f.write("window.PAR=" + json.dumps({"len": d["len"], "wave": wave, "drop": json.load(open(os.path.join(here, "drops.json")))}, separators=(",", ":")) + ";")
