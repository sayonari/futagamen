"""桃太郎伝説の素材を，手元の ROM の表から作る（撮影はしない）．
  world.png … 世界の地図（1 マス 4 点）  tile.png … 地図ごとのマスの絵（行＝地図，16×16）  art.png・art.js … 鬼・村の人の絵（kit.js の K.spr）と，window.MD＝地図・出入り口・人・店・鬼・品・術・天の声の表"""
import json, os, re, sys
import numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import gamelib
sys.modules.pop("romdata", None)
import romdata


def solid(o):
    """外とつながっていない透き間（輪郭の黒）を黒でうめる．明るい紙の上に置いても形が見えるように"""
    h, w = o.shape[:2]; z = np.zeros((h + 2, w + 2), bool); a = np.pad(o[..., 3] > 0, 1); q = [(0, 0)]; z[0, 0] = True
    while q:
        y, x = q.pop()
        for j, i in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if 0 <= j < h + 2 and 0 <= i < w + 2 and not z[j, i] and not a[j, i]: z[j, i] = True; q.append((j, i))
    k = ~z & ~a; k = k[1:-1, 1:-1]; o = o.copy(); o[k] = (24, 16, 24, 255)
    g = np.pad(o[..., 3] > 0, 1); e = (g[:-2, 1:-1] | g[2:, 1:-1] | g[1:-1, :-2] | g[1:-1, 2:]) & ~g[1:-1, 1:-1]; o[e] = (24, 16, 24, 255); return o


def atlas(spr, path, width=512):
    x = y = row = 0; pos = {}
    for n, q in sorted(spr.items(), key=lambda k: (-k[1].shape[0], k[0])):
        h, w = q.shape[:2]
        if x + w > width: x, y, row = 0, y + row + 1, 0
        pos[n] = [x, y, w, h]; x += w + 1; row = max(row, h)
    s = np.zeros((y + row + 1, width, 4), np.uint8)
    for n, q in spr.items(): x, y, w, h = pos[n]; s[y:y + h, x:x + w] = q
    Image.fromarray(s).save(path, optimize=True); return pos


def special(R):
    """鬼ごとの技：戦いのプログラムが呼ぶ部品（番地）から拾う"""
    b = R.P[13 * 16384:14 * 16384]; W = lambda a: b[a - 0x8000] | b[a - 0x7FFF] << 8; ent = [W(0xAA1E + i * 2) + 1 for i in range(R.NMON)]; S = sorted(set(ent)) + [0xAAEC]
    H = {0xAAEC: "heal", 0xAB2A: "heal2", 0xAB62: "jewel", 0xAB75: "bolt", 0xAB88: "art", 0xAC07: "stink", 0xAC32: "fire", 0xAC63: "curse", 0xACAC: "flame", 0xACDD: "breath", 0xAD41: "ice", 0xAD78: "snow", 0xADC5: "mud", 0xADFE: "laugh", 0xAE21: "crush", 0xAE54: "mute", 0xAE8C: "bite", 0xAED8: "thunder", 0xAEFA: "sleep", 0xAF13: "sleep2", 0xAF65: "tail", 0xAF79: "fog", 0xAFCF: "fart", 0xB010: "coil", 0xB07C: "coil", 0xB0BB: "press", 0xB10A: "gold", 0xB170: "sharp", 0xB1B3: "sharp", 0xB1E9: "sharp", 0xB23A: "sharp", 0xB441: "steal", 0xB457: "steal"}; o = []
    for e in ent:
        q = []
        for a in range(e, next(s for s in S if s > e)):
            if b[a - 0x8000] == 0x20 and W(a + 1) in H and H[W(a + 1)] not in q and H[W(a + 1)] != "art": q.append(H[W(a + 1)])
        o.append(q)
    return o


def build(g, theme, rom):
    a = os.path.join(theme, "assets"); R = romdata.Rom(gamelib.prg(rom)); spr = {}; N = lambda i: R.msg(i).replace("\n", "").strip("　")
    Image.fromarray(R.picture(0)).resize((1024, 1024), Image.BOX).quantize(128, dither=0).save(os.path.join(a, "world.png"), optimize=True)
    P = np.zeros((73 * 16, 128 * 16, 3), np.uint8); maps = []; over = {}
    for m in range(73):
        if m == 39: maps.append(0); continue
        H = R.head(m); T = R.tiles(m); C = R.cells(m); use = sorted(set(T.flatten().tolist())); ix = {t: i for i, t in enumerate(use)}; at = R.at(3, H["attr"], 128); assert len(use) <= 128
        for t in use: P[m * 16:m * 16 + 16, ix[t] * 16:ix[t] * 16 + 16] = C[t]
        maps.append({"w": T.shape[1], "h": T.shape[0], "t": "".join(chr(0x30 + ix[t]) for t in T.flatten().tolist()), "s": "".join("1" if at[t] & 0x80 else "0" for t in use), "b": list(R.at(15, 0xD972 + m * 4, 4)), "d": R.doors(m), "e": list(R.at(15, 0xD7C4 + m * 2, 2)), "r": ix.get(6, -1), "k": ix.get(0x20, -1), "p": R.people(m)})
    Image.fromarray(P).quantize(256, dither=0).save(os.path.join(a, "tile.png"), optimize=True)
    for i in range(1, 103): spr["m%d" % i] = solid(R.monpic(i)[0])
    spr["m0"] = solid(R.monpic(0)[0]); S = json.load(open(os.path.join(HERE, "sprites.json"))); spr["walk"] = R.npc(None); [spr.__setitem__(k, solid(R.portrait([n for t in q for n in t]))) for k, q in S.items()]; [spr.__setitem__("pet%d" % k, solid(R.pet(k))) for k in range(3)]; [spr.__setitem__("n%d" % k, R.npc(k)) for k in range(46)]
    for k, q in spr.items(): ys, xs = np.nonzero(q[..., 3]); spr[k] = q[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    pos = atlas(spr, os.path.join(a, "art.png")); st = []
    for x, y, m in R.statues():
        q = re.search(r"(?:(\d)つ(みぎ|ひだり))?　?(?:(\d)つ(まえ|うしろ))?の\n", R.msg(m)) if 0x9A <= m < 0xD8 else None
        st.append([x, y, 72, (int(q[1]) if q[2] == "みぎ" else -int(q[1])) * 4 if q and q[1] else 0, (int(q[3]) if q[4] == "まえ" else -int(q[3])) * 4 if q and q[3] else 0] if len(st) >= 40 else [x, y, 0])
    z = R.zones(); L = R.lists(13, 0xBA3C, max(z) + 1); k = list(R.at(15, 0xDD7A, 33)); D2 = R.lists(15, 0xDD9B, max(k) + 1)
    eq = [list(R.at(11, R.w(11, 0xB112 + i * 2), 16)) for i in range(8)]
    D = {"map": maps, "item": [N(i) for i in range(64)], "st": [list(R.at(15, 0xFA43 + (i + 1) * 4, 3)) for i in range(64)], "buy": [R.price(R.at(14, 0x9D94 + (i + 1) * 2)[0]) for i in range(64)], "sell": [R.price(R.at(14, 0x9D95 + (i + 1) * 2)[0]) for i in range(54)],
         "art": [N(0x41 + i) for i in range(8)], "cost": list(R.at(14, 0x91C8, 8)), "mon": [N(0x32F + i) for i in range(103)], "ms": [R.mon(i) for i in range(103)], "sp": special(R), "vil": [N(0x1F4 + i) for i in range(15)],
         "zone": z, "zl": L, "dl": [D2[v] for v in k], "box": R.boxes(), "statue": st, "shop": [R.shop(v) for v in range(10)], "inn": [R.w(14, 0xA32C + v * 2) for v in range(16)], "uranai": [[R.price(p) for p in R.at(14, 0xA257 + v * 3, 3)] for v in range(16)],
         "tz": [[R.w(14, 0xAA71 + i * 2), list(R.at(14, 0xAA7B + i * 4, 4))] for i in range(5)], "sushi": [[i, R.price(p)] for i, p in zip(R.at(14, 0x9FCF, 3), R.at(14, 0x9FD2, 3))], "doin": [[i, R.price(p)] for i, p in zip(R.at(14, 0x9F34, 7), R.at(14, 0x9F3B, 7))],
         "lv": [list(R.at(15, 0xF904 + i * 5, 5)) for i in range(45)], "exp": [R.w(15, 0xF9EA + i * 2) for i in range(46)], "eq": [[q[0], q[1:q.index(0, 1)]] for q in eq], "key": list(R.at(11, 0xB0DB, 4)), "kana": [romdata.T[v] for v in R.at(11, 0xBE25, 128)[::2]], "daku": [romdata.T[v].strip("　") for v in R.at(11, 0xBE24, 128)[::2]], "pos": list(R.at(11, 0xBDFD, 39)),
         "kb": list(R.at(11, 0xB76D, 65)), "ti": list(R.at(11, 0xB717, 48)), "pct": [list(R.at(13, 0x91D5 + i * 19, 19)) for i in range(11)], "cd": list(R.at(13, 0x8880, 11)), "rows": list(R.at(13, 0x92CC, 1014))}
    with open(os.path.join(a, "art.js"), "w", encoding="utf-8") as f: f.write("window.ART=" + json.dumps(pos, separators=(",", ":")) + ";window.MD=" + json.dumps(D, ensure_ascii=False, separators=(",", ":"), default=int) + ";\n")
    print("鬼 103，地図 72，つづら %d" % len(D["box"]))
