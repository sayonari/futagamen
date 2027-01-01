"""魂斗羅の素材を，手元の ROM の表から作る（撮影はしない）．
  tiles.png … 面の全体図で使う 16×16 の絵だけを集めた物（横 64 枚）  art.png … 人物・武器の絵（番号は sprites.json）とボスの絵（地図から切り出す）
  art.js … ART＝絵の場所，CD＝面の地図・武器と敵の置き場所，CHR＝絵の元（上の画面の人物と背景をその場で描く）"""
import base64, json, os, sys
import numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import gamelib
for m in ("romdata",): sys.modules.pop(m, None)
import romdata
ALT = {0: 11, 2: 7, 5: 11, 6: 13, 7: 9}          # この画面から，ボスの前の絵の組と色に変わる（banks.json）
CROP = {"b1": (0, 3208, 16, 104, 200), "b3": (2, 16, 0, 224, 160), "b7": (6, 3712, 0, 96, 176), "b8": (7, 2688, 16, 112, 176), "mouth": (7, 634, 0, 112, 92)}


def atlas(spr, path, width=512):
    x = y = row = 0; pos = {}
    for n, q in sorted(spr.items(), key=lambda k: (-k[1].shape[0], k[0])):
        h, w = q.shape[:2]
        if x + w > width: x, y, row = 0, y + row + 1, 0
        pos[n] = [x, y, w, h]; x += w + 1; row = max(row, h)
    s = np.zeros((y + row + 1, width, 4), np.uint8)
    for n, q in spr.items(): x, y, w, h = pos[n]; s[y:y + h, x:x + w] = q
    Image.fromarray(s).save(path, optimize=True); return pos


def build(g, theme, rom):
    a = os.path.join(theme, "assets"); P = gamelib.prg(rom); C = rom[16 + len(P):]; R = romdata.Rom(P, C); K = json.load(open(os.path.join(HERE, "banks.json"))); ids = {}; pic = []; D = []; full = {}
    for lv in range(8):
        h = R.head(lv); N = R.nreal(lv); d = {"t": "b" if h[0] else "v" if h[1] else "h", "n": N}; D.append(d)
        if h[0]: d["r"] = [{"n": (q := R.enemies(lv, s))[0], "e": q[1:], "g": R.gifts(lv, s) if s < N - 1 else []} for s in range(N)]; continue
        im = [R.paint(lv, R.screen(lv, s), *K[lv][1 if s >= ALT.get(lv, 99) else 0]) for s in range(N)]
        im = np.vstack([q[:240] for q in im[::-1]]) if h[1] else np.hstack(im); full[lv] = im; H, W = im.shape[0] // 16, im.shape[1] // 16; B = im.reshape(H, 16, W, 16, 3).swapaxes(1, 2); d["m"] = []
        for y in range(H):
            q = ""
            for x in range(W):
                k = B[y, x].tobytes()
                if k not in ids: ids[k] = len(pic); pic.append(B[y, x])
                q += chr(0x4E00 + ids[k])
            d["m"].append(q)
        # 縦の面は，出る高さ＝下からの進み．画面の上はしに来たときに出る
        d["e"] = [[e[0], N * 240 - 240 - e[1], e[2], e[3]] if h[1] else e for s in range(N) for e in R.enemies(lv, s)]
    A = np.zeros((-(-len(pic) // 64) * 16, 1024, 3), np.uint8)
    for i, p in enumerate(pic): A[i // 64 * 16:i // 64 * 16 + 16, i % 64 * 16:i % 64 * 16 + 16] = p
    Image.fromarray(A).quantize(128, dither=0).save(os.path.join(a, "tiles.png"), optimize=True); spr = {}
    for n, v in json.load(open(os.path.join(HERE, "sprites.json"))).items():
        w, h = max(q[0] for q in v["p"]) + 8, max(q[1] for q in v["p"]) + 16; o = np.zeros((h, w, 4), np.uint8)
        for x, y, t, at in v["p"][::-1]:
            e = np.frombuffer(C[t:t + 32], np.uint8).reshape(2, 16); q = np.vstack([np.unpackbits(z[:8, None], axis=1) | np.unpackbits(z[8:, None], axis=1) << 1 for z in e]); q = q[:, ::-1] if at & 64 else q; q = q[::-1] if at & 128 else q
            m = q > 0; r = o[y:y + 16, x:x + 8]; r[m, :3] = romdata.RGB[np.array(v["c"])[(at & 3) * 4 + q]][m]; r[m, 3] = 255
        ys, xs = np.nonzero(o[..., 3]); spr[n] = o[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    for n, (lv, x, y, w, h) in CROP.items(): q = full[lv][y:y + h, x:x + w]; spr[n] = np.dstack([q, np.full(q.shape[:2], 255, np.uint8)])
    pos = atlas(spr, os.path.join(a, "art.png"))
    with open(os.path.join(a, "art.js"), "w", encoding="utf-8") as f: f.write("window.ART=" + json.dumps(pos, separators=(",", ":")) + ";window.CD=" + json.dumps(D, ensure_ascii=False, separators=(",", ":"), default=int) + ";window.CHR=\"" + base64.b64encode(C).decode() + "\";\n")
    print("絵 %d 枚" % len(pic))
