"""悪魔城伝説の素材を，手元の ROM の表から作る（撮影はしない）．
  tiles.png … 全 135 部屋で使う 16×16 の絵だけを集めた物（横 64 枚）  art.png・art.js … 人物・品物・ボスの絵（番号は sprites.json）と，window.AD＝部屋の地図・階段・ロウソク・壁・出口の表，CHR＝人物の絵の元（上の画面の敵をそのまま小さく描く）"""
import base64, json, os, sys
import numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import gamelib
for m in ("romdata",): sys.modules.pop(m, None)
import romdata
# ブロックの終わり（ボスか，分かれ道）の部屋．(面, ブロック): 部屋
GOAL = {(0, 3): 0, (1, 2): 2, (1, 5): 0, (2, 2): 0, (2, 4): 0, (3, 2): 1, (3, 4): 1, (4, 2): 2, (5, 3): 0, (6, 2): 0, (7, 4): 1, (7, 6): 0, (8, 4): 0, (9, 1): 2, (10, 6): 2, (11, 2): 0, (12, 2): 0, (13, 3): 1, (14, 2): 1}


def atlas(spr, path, width=320):
    x = y = row = 0; pos = {}
    for n, (q, ox, oy) in sorted(spr.items(), key=lambda k: (-k[1][0].shape[0], k[0])):
        h, w = q.shape[:2]
        if x + w > width: x, y, row = 0, y + row + 1, 0
        pos[n] = [x, y, w, h, ox, oy]; x += w + 1; row = max(row, h)
    s = np.zeros((y + row + 1, width, 4), np.uint8)
    for n, (q, _, _) in spr.items(): x, y, w, h = pos[n][:4]; s[y:y + h, x:x + w] = q
    Image.fromarray(s).save(path, optimize=True); return pos


def build(g, theme, rom):
    a = os.path.join(theme, "assets"); P = gamelib.prg(rom); C = rom[16 + len(P):]; R = romdata.Rom(P, C); ids = {}; pic = []; rooms = {}
    for t in R.all():
        im = R.room(*t); h, w = im.shape[0] // 16, im.shape[1] // 16; B = im.reshape(h, 16, w, 16, 3).swapaxes(1, 2); m = []
        for y in range(h):
            q = ""
            for x in range(w):
                k = B[y, x].tobytes()
                if k not in ids: ids[k] = len(pic); pic.append(B[y, x])
                q += chr(0x4E00 + ids[k])
            m.append(q)
        rooms["%d.%d.%d" % t] = {"m": m, "v": 1 if R.orient(*t) & 0x80 else 0, "c": R.spawns(*t)[0], "w": R.walls(*t), "x": R.exits(*t)}
    rooms["2.2.0"]["x"].append([1016, 160, "R", -1, 0])      # 森の分かれ道（地図の画面へ）
    # 先へ進む出口に印を付ける
    for s in range(15):
        for b in range(R.nsec[s]):
            n = R.nroom[s][b]; goal = {GOAL[(s, b)]} if (s, b) in GOAL else {r for r in range(n) for e in rooms["%d.%d.%d" % (s, b, r)]["x"] if e[3] == b + 1}; dist = {r: 0 for r in goal}
            for _ in range(n):
                for r in range(n):
                    for e in rooms["%d.%d.%d" % (s, b, r)]["x"]:
                        if e[3] == b and e[4] in dist and dist[e[4]] + 1 < dist.get(r, 99): dist[r] = dist[e[4]] + 1
            for r in range(n):
                for e in rooms["%d.%d.%d" % (s, b, r)]["x"]: e.append(1 if e[3] == b + 1 or e[3] == b and dist.get(e[4], 99) < dist.get(r, 99) else 0)
    for k, i in (('2.2.0', 0), ('2.2.1', 1), ('2.2.0', 2)): rooms[k]['x'][i][5] = 1      # まん中は通れないので，上の部屋を回る
    A = np.zeros((-(-len(pic) // 64) * 16, 1024, 3), np.uint8)
    for i, p in enumerate(pic): A[i // 64 * 16:i // 64 * 16 + 16, i % 64 * 16:i % 64 * 16 + 16] = p
    Image.fromarray(A).quantize(128, dither=0).save(os.path.join(a, "tiles.png"), optimize=True); spr = {}
    def crop(im): ys, xs = np.nonzero(im[..., 3]); return im[ys.min():ys.max() + 1, xs.min():xs.max() + 1], int(xs.min()), int(ys.min())
    for n, (gr, f, banks, pal, force) in json.load(open(os.path.join(HERE, "sprites.json"))).items():
        im, x0, y0 = R.sprite(gr, f, banks, pal, force); im, dx, dy = crop(im); spr[n] = (im, x0 + dx, y0 + dy)
    def tile(bank, t): d = np.frombuffer(C[bank * 1024 + t * 16:bank * 1024 + t * 16 + 16], np.uint8); return np.unpackbits(d[:8, None], axis=1) | np.unpackbits(d[8:, None], axis=1) << 1
    def paint(q, pal): o = np.zeros(q.shape + (4,), np.uint8); m = q > 0; o[m, :3] = romdata.RGB[np.array(pal)[q] & 63][m]; o[m, 3] = 255; return o
    for i, n in enumerate(("trevor", "grant", "syfa", "alucard")):        # 上の画面の右上に出る顔
        spr["f_" + n] = (paint(np.vstack([np.hstack([tile(0x42, 8 + i * 2 + y * 16 + x) for x in (0, 1)]) for y in range(3)]), [15, 0x16, 0x26, 0x20]), 0, 0)
    def tall(bank, t): return np.vstack([tile(bank, t), tile(bank, t + 1)])
    spr["p1"] = (paint(np.hstack([tall(1, 0x22), tall(1, 0x24)]), [15, 15, 0x21, 0x38]), 0, 0); spr["p2"] = (paint(np.hstack([tall(0x43, 0x18), tall(0x43, 0x1A)]), [15, 15, 0x21, 0x38]), 0, 0)
    h = tall(1, 0x2A), tall(1, 0x2C); q = np.hstack([h[1][:, ::-1], h[0][:, ::-1]]); spr["p3"] = (paint(q, [15, 15, 0x16, 0x25]), 0, 0)
    pos = atlas(spr, os.path.join(a, "art.png"))
    with open(os.path.join(a, "art.js"), "w", encoding="utf-8") as f: f.write("window.ART=" + json.dumps(pos, separators=(",", ":")) + ";window.AD=" + json.dumps(rooms, ensure_ascii=False, separators=(",", ":"), default=int) + ";window.CHR=\"" + base64.b64encode(C).decode() + "\";\n")
    print("絵 %d 枚" % len(pic))
