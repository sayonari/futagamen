"""魂斗羅スピリッツの素材を，手元の ROM の圧縮された表から作る（撮影はしない）．
  m1・m3・m4・m6.png … 横の面の全体図で使う 16×16 の絵（すけた所は背景）  bg1・bg3〜bg6.png … 遠くの景色  top2・top5.png … 見下ろしの面の全体図（1024×1024）
  art.png … ボスと主人公の絵  art.js … ART＝絵の場所，CD＝面の地図と，置いてある武器・敵"""
import json, os, sys
import numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import gamelib
for m in ("romdata",): sys.modules.pop(m, None)
import romdata
# ボスの絵：名前 → (面, 遠くの景色の画面, x, y, 幅, 高さ)
BOSS = {"tank": (1, 5, 78, 92, 104, 94), "turtle": (1, 11, 96, 44, 160, 150), "craft": (3, 3, 48, 52, 162, 67), "skeleton": (3, 5, 28, 66, 200, 128), "fort": (4, 4, 148, 0, 108, 224), "heart": (6, 1, 128, 36, 128, 148), "beast": (6, 3, 128, 92, 128, 104), "wing": (6, 5, 92, 60, 104, 116), "face": (6, 7, 0, 0, 256, 108), "brain": (6, 10, 92, 0, 72, 64)}

SY5 = bytes([0xC0, 0, 0x80, 0, 0x80, 0, 0xA0, 0, 0x80, 1, 0x80, 1, 0x80, 1, 0x60, 1])


def atlas(spr, path, width=560):
    x = y = row = 0; pos = {}
    for n, q in sorted(spr.items(), key=lambda k: (-k[1].shape[0], k[0])):
        h, w = q.shape[:2]
        if x + w > width: x, y, row = 0, y + row + 1, 0
        pos[n] = [x, y, w, h]; x += w + 1; row = max(row, h)
    s = np.zeros((y + row + 1, width, 4), np.uint8)
    for n, q in spr.items(): x, y, w, h = pos[n]; s[y:y + h, x:x + w] = q
    Image.fromarray(s).save(path, optimize=True); return pos


def build(g, theme, rom):
    a = os.path.join(theme, "assets"); R = romdata.Rom(rom); D = {}; spr = {}; far = {}; WORM = {}
    for s in (1, 3, 4, 6):
        b1, b2 = R.side(s); far[s] = b2; WORM[s] = b1; P = romdata.places(s); N = romdata.SIDE[s]["n"]; d = D[s] = {"n": N, "p": [P[p] for p in range(N)], "up": list(romdata.SIDE[s]["up"]), "m": []}; ids = {}; pic = []
        for p in range(N):
            B = b1[p].reshape(16, 16, 16, 16, 4).swapaxes(1, 2); q = ""
            for y in range(16):
                for x in range(16):
                    k = B[y, x].tobytes()
                    if k not in ids: ids[k] = len(pic); pic.append(B[y, x])
                    q += chr(0x4E00 + ids[k])
            d["m"].append(q)
        A = np.zeros((-(-len(pic) // 64) * 16, 1024, 4), np.uint8)
        for i, p in enumerate(pic): A[i // 64 * 16:i // 64 * 16 + 16, i % 64 * 16:i % 64 * 16 + 16] = p
        Image.fromarray(A).save(os.path.join(a, "m%d.png" % s), optimize=True); print("面 %d の絵 %d 枚" % (s, len(pic)))
        if s != 4:
            f = np.hstack(b2[:2]) if s == 1 else np.hstack([b2[0], b2[0]])
            if s == 1: f = f.copy(); f[152:, 256:] = f[152:, :256]          # 2 枚めの下に，乗る戦車の絵が置いてある
            Image.fromarray(f[..., :3] * (f[..., 3:] > 0)).quantize(64, dither=0).save(os.path.join(a, "bg%d.png" % s), optimize=True)
        else:          # 4 面の道と空（bg5）
            for k, q in ((4, b2[0]), (5, b2[2])): Image.fromarray(np.hstack([q, q])[..., :3]).quantize(64, dither=0).save(os.path.join(a, "bg%d.png" % k), optimize=True)
        if s in romdata.SPAWN:
            d["e"] = []
            for p, pos, t, x, y, v in romdata.spawns(rom, s):
                c, r = P[p]; d["e"].append([c * 256 + x, r * 256 - pos + y, t, v] if romdata.climb(s, p) else [c * 256 + pos + x, r * 256 + y, t, v])
    i = rom.find(SY5); D["sy"] = [rom[i + k] | rom[i + k + 1] << 8 for k in range(32, 64, 2)]          # 5 面の降りる所の高さ（2 面の表のすぐ後ろ）
    for s in (2, 5): Image.fromarray(R.top(s)[0]).quantize(96, dither=0).save(os.path.join(a, "top%d.png" % s), optimize=True)
    for n, (s, p, x, y, w, h) in BOSS.items():
        q = far[s][p][y:y + h, x:x + w]; ys, xs = np.nonzero(q[..., 3]); spr[n] = q[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    q = WORM[6][3][:150, 120:256]; ys, xs = np.nonzero(q[..., 3]); spr["worm"] = q[ys.min():ys.max() + 1, xs.min():xs.max() + 1]; q = WORM[1][8][40:216]; ys, xs = np.nonzero(q[..., 3]); spr["barricade"] = q[:, 168:256]
    t = R.top(12)[0][190:350, 150:330]; spr["machine"] = np.dstack([t, (np.abs(t.astype(int) - t[0, 0]).sum(2) > 0) * 255]).astype(np.uint8); t = R.top(15)[0][440:584, 464:608]; spr["sand"] = np.dstack([t, np.full(t.shape[:2], 255)]).astype(np.uint8)
    for n, v in json.load(open(os.path.join(HERE, "sprites.json"))).items():
        o = np.zeros((max(q[1] for q in v["p"]) + 8, max(q[0] for q in v["p"]) + 8, 4), np.uint8); C = romdata.rgb(np.array(v["c"], "<u2").tobytes())
        for x, y, at, f in v["p"][::-1]:
            b = rom[at:at + 32] if isinstance(at, int) else R.un(at[0])[at[1]:at[1] + 32]; q = romdata.chars(b)[0]; q = q[:, ::-1] if f & 64 else q; q = q[::-1] if f & 128 else q; m = q > 0; r = o[y:y + 8, x:x + 8]; r[m, :3] = C[(f >> 1 & 7) * 16 + q][m]; r[m, 3] = 255
        spr[n] = o
    pos = atlas(spr, os.path.join(a, "art.png"))
    with open(os.path.join(a, "art.js"), "w", encoding="utf-8") as f: f.write("window.ART=" + json.dumps(pos, separators=(",", ":")) + ";window.CD=" + json.dumps(D, ensure_ascii=False, separators=(",", ":"), default=int) + ";\n")
