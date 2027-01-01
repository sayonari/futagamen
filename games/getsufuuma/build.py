"""月風魔伝の素材を，手元の ROM の表から作る（撮影はしない）．
  tiles.png … 世界地図と 40 のアクション面で使う 16×16 の絵だけを集めた物（横 64 枚）  art.png・art.js … 人物・道具・魔神の絵（番号は sprites.json）と，window.GF＝世界地図・通れる所・出来事・面・迷宮の表"""
import json, os, sys
import numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import gamelib
for m in ("romdata",): sys.modules.pop(m, None)
import romdata
RGB = romdata.RGB


def atlas(spr, path, width=320):
    x = y = row = 0; pos = {}
    for n, q in sorted(spr.items(), key=lambda k: (-k[1].shape[0], k[0])):
        h, w = q.shape[:2]
        if x + w > width: x, y, row = 0, y + row + 1, 0
        pos[n] = [x, y, w, h]; x += w + 1; row = max(row, h)
    s = np.zeros((y + row + 1, width, 4), np.uint8)
    for n, q in spr.items(): x, y, w, h = pos[n]; s[y:y + h, x:x + w] = q
    Image.fromarray(s).save(path, optimize=True); return pos


def build(g, theme, rom):
    a = os.path.join(theme, "assets"); P = gamelib.prg(rom); C = rom[16 + len(P):]; R = romdata.Rom(P, C); T = romdata.tiles(C); ids = {}; pic = []
    def cells(im):
        h, w = im.shape[0] // 16, im.shape[1] // 16; B = im.reshape(h, 16, w, 16, 3).swapaxes(1, 2); m = []
        for y in range(h):
            q = ""
            for x in range(w):
                k = B[y, x].tobytes()
                if k not in ids: ids[k] = len(pic); pic.append(B[y, x])
                q += chr(0x4E00 + ids[k])
            m.append(q)
        return m
    im, ok = R.world(); ev = R.events(); D = {"world": cells(im), "walk": ["".join("1" if v else "0" for v in r) for r in ok], "ev": [], "st": {}, "mz": []}
    for e in ev: D["ev"].append(e + (list(R.dest(e[5])) if e[2] == 0 else []))
    pals = json.load(open(os.path.join(HERE, "pals.json")))
    for f, d in sorted({(e[3], e[4] & 31) for e in ev if e[2] == 0} | {(0, 12), (0, 13), (0, 14)}): k = "%d.%d" % (f, d); D["st"][k] = {"m": cells(R.stage(f, d, pals[k])), "p": R.pages(f, d)[0][0], "it": R.items(f, d)}
    for k in range(3): b, ob = R.maze(k); D["mz"].append({"w": ["".join(str(v) for v in r) for r in b], "ob": ob})
    A = np.zeros((-(-len(pic) // 64) * 16, 1024, 3), np.uint8)
    for i, p in enumerate(pic): A[i // 64 * 16:i // 64 * 16 + 16, i % 64 * 16:i % 64 * 16 + 16] = p
    Image.fromarray(A).quantize(192, dither=0).save(os.path.join(a, "tiles.png"), optimize=True); spr = {}
    for n, q in json.load(open(os.path.join(HERE, "sprites.json"))).items():
        if "b" in q:
            o = np.zeros((16, 16, 4), np.uint8)
            for x, y, t in q["b"]: m = T[t] > 0; o[y:y + 8, x:x + 8][m, :3] = RGB[np.array(q["c"])[T[t]] & 63][m]; o[y:y + 8, x:x + 8][m, 3] = 255
        else:
            w, h = max(p[0] for p in q["p"]) + 8, max(p[1] for p in q["p"]) + 16; o = np.zeros((h, w, 4), np.uint8)
            for x, y, t, u, at in q["p"][::-1]:
                c = np.vstack([T[t], T[u]]); c = c[:, ::-1] if at & 64 else c; c = c[::-1] if at & 128 else c; m = c > 0; r = o[y:y + 16, x:x + 8]; r[m, :3] = RGB[np.array(q["c"])[(at & 3) * 4 + c] & 63][m]; r[m, 3] = 255
        ys, xs = np.nonzero(o[..., 3]); spr[n] = o[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    pos = atlas(spr, os.path.join(a, "art.png"))
    with open(os.path.join(a, "art.js"), "w", encoding="utf-8") as f: f.write("window.ART=" + json.dumps(pos, separators=(",", ":")) + ";window.GF=" + json.dumps(D, ensure_ascii=False, separators=(",", ":"), default=int) + ";\n")
    print("絵 %d 枚" % len(pic))
