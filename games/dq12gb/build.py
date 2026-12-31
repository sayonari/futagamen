"""ドラゴンクエストI・II（ゲームボーイ）の素材．どれも手元の ROM から作る（dist/ にだけ置く）．
  assets/data.js   … 地図・階段・宝箱・敵・道具・経験値の表（取り出しは dq12.py）
  assets/cells.png … 地図のマスの絵（16×16 を 64 列．同じ絵は1つにまとめる）
  assets/world1.png，world2.png … 世界地図の縮図（1マス4ドット，3ドット）
  assets/art.png，art.js … 敵 122 体と4人の姿
  assets/font.png  … ゲームの字（濁点つきの字も合成して並べる）"""
import base64, json, os, sys, unicodedata
sys.path.insert(0, os.path.dirname(os.path.realpath(__file__)))
import numpy as np
from PIL import Image
import dq12, draw, names

HERO = [("h0", [0x6020B, 0x60013, 0x6022B, 0x60443], "0000df4280490000"), ("p0", [0x60823, 0x60833, 0x60843, 0x60853], "0000df4280490000"), ("p1", [0x60A2B, 0x60A3B, 0x60A4B, 0x60A5B], "0000df4220372000"), ("p2", [0x60C33, 0x60C43, 0x60C53, 0x60C63], "0000ff7f1f602000")]
SPELL = [["ホイミ", "ギラ", "ラリホー", "レミーラ", "マホトーン", "リレミト", "ルーラ", "トヘロス", "ベホイミ", "ベギラマ"], [],
         ["ホイミ", "ギラ", "キアリー", "マホトーン", "ルーラ", "リレミト", "ベホイミ", "トラマナ", "ベギラマ", "スクルト", "ザラキ", "ザオリク", "メガンテ"],
         ["ベホイミ", "ラリホー", "バギ", "マヌーサ", "トヘロス", "ルカナン", "キアリー", "ベホマ", "リレミト", "イオナズン", "ザオリク", "パルプンテ", "アバカム"]]
b64 = lambda b: base64.b64encode(bytes(b)).decode()


def clear(a, bg):
    """まわりとつながった bg 色を抜いた，見える所の印"""
    h, w = a.shape; out = np.zeros((h + 2, w + 2), bool); m = np.ones((h + 2, w + 2), bool); m[1:-1, 1:-1] = np.isin(a, bg); st = [(0, 0)]; out[0, 0] = True
    while st:
        y, x = st.pop()
        for p in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if 0 <= p[0] < h + 2 and 0 <= p[1] < w + 2 and m[p] and not out[p]: out[p] = True; st.append(p)
    return ~out[1:-1, 1:-1]


def font(rom, out):
    t = list(draw.tiles(rom[0xC * 0x4000:0xC * 0x4000 + 16 * (256 + 195)]) == 3); F = dq12.FONT; cells = [t[i] for i in range(174)]; chars = list(F); mk = {"゛": t[F.index("゛")], "゜": t[F.index("゜")]}
    for m, c in (("゛", "゙"), ("゜", "゚")):
        for i, ch in enumerate(F):
            n = unicodedata.normalize("NFC", ch + c)
            if len(n) == 1 and n != ch:
                a = t[i].copy(); q = mk[m]; ys, xs = np.nonzero(q); a[ys.min():ys.max() + 1, xs.min():xs.max() + 1] = q[ys.min():ys.max() + 1, xs.min():xs.max() + 1]; cells.append(a); chars.append(n)
    for i, k in enumerate(dq12.KANJI): cells.append(t[256 + i]); chars.append(k)
    n = len(cells); a = np.zeros(((n + 15) // 16 * 8, 128, 4), np.uint8)
    for i, c in enumerate(cells): y, x = divmod(i, 16); a[y * 8:y * 8 + 8, x * 8:x * 8 + 8][c] = 255
    Image.fromarray(a).save(out, optimize=True); return ["".join(chars[i:i + 16]) for i in range(0, n, 16)]


def build(g, theme, rom):
    R = dq12.Rom(rom); A = R.areas(); out = os.path.join(theme, "assets"); D = {}; items = [""] + R.names(0xE, 0x460A, 101); NM = names.AREA
    a = 0x5416; mn = [""] + R.names(0xE, a, 122); D["items"] = items; D["spells"] = SPELL; D["font"] = font(rom, os.path.join(out, "font.png"))
    # 経験値
    e1 = [0] + [R.w(0x30, 0x75FC + 2 * i) for i in range(29)]; p = 0x75FC + 58; ex = [e1]
    for _ in range(3):
        L = []
        while not L or L[-1] < 1000000: q = R.b(0x30, p, 3); L.append(q[0] | q[1] << 8 | q[2] << 16); p += 3
        ex.append(L)
    D["exp"] = ex
    # 敵
    sheet = []; art = {}; X = Y = H = 0; pos = []
    def put(name, im):
        nonlocal X, Y, H
        h, w = im.shape[:2]
        if X + w > 512: X = 0; Y += H + 1; H = 0
        pos.append((X, Y, im)); art[name] = [X, Y, w, h]; X += w + 1; H = max(H, h)
    D["mons"] = [0]
    for k in range(1, 123):
        m = R.mon(k); d, pl = R.monpic(m); T = draw.tiles(d); P = draw.pal(pl)[0]; w, h = m["w"], m["h"]; im = np.ones((h * 8, w * 8), np.uint8)
        for i in range(min(len(T), w * h)): y, x = divmod(i, w); im[y * 8:y * 8 + 8, x * 8:x * 8 + 8] = T[i]
        put("m%d" % k, np.dstack([P[im], clear(im, [1]) * 255]).astype(np.uint8)); q = m["raw"]
        D["mons"].append([mn[k], m["hp"], m["atk"], m["df"], m["agi"], m["ex"], m["g"]] + ([(q[15] & 127) + 0x24, [8, 16, 32, 128][q[13] >> 5 & 3]] if k > 40 else []))
    for nm, tl, pl in HERO:
        P = draw.pal(bytes.fromhex(pl))[0]; im = np.zeros((16, 16), np.uint8)
        for i, t in enumerate(tl): y, x = divmod(i, 2); im[y * 8:y * 8 + 8, x * 8:x * 8 + 8] = draw.tiles(rom[t:t + 16])[0]
        put(nm, np.dstack([P[im], (im > 0) * 255]).astype(np.uint8))
    S = np.zeros((Y + H, 512, 4), np.uint8)
    for x, y, im in pos: S[y:y + im.shape[0], x:x + im.shape[1]] = im
    Image.fromarray(S).save(os.path.join(out, "art.png"), optimize=True); open(os.path.join(out, "art.js"), "w").write("window.ART=" + json.dumps(art, separators=(",", ":")) + ";")
    # 地図のマスの絵：同じ絵は1つに
    uniq = {}; pics = []
    def ids(B, gr):
        a = np.frombuffer(bytes(gr), np.uint8); lut = np.zeros(256, np.uint16)
        for v in np.unique(a):
            k = B[v].tobytes()
            if k not in uniq: uniq[k] = len(pics); pics.append(B[v])
            lut[v] = uniq[k]
        return lut[a]
    D["world"] = []
    WP = draw.pal(R.b(0x4E, 0x66A8, 64)); names_w = []
    for gm, (n, tp, df, at) in enumerate(((128, 0x4001, 0x4EA8, 0x5AA8), (256, 0x46A3, 0x52A8, 0x5EA8))):
        T = draw.tiles(R.unpack(0x4E, tp)); B = draw.blocks(T, R.b(0x4E, df, 1024), R.b(0x4E, at, 1024), WP); gr = np.zeros((n, n), np.uint8)
        for cy in range(n // 16):
            for cx in range(n // 16):
                if gm == 0: bk, ad = 0x41, 0x4000 + (cy * 8 + cx) * 256
                else: bk, ad = 0x42 + cy // 4, 0x4000 + (cy % 4 * 16 + cx) * 256
                gr[cy * 16:cy * 16 + 16, cx * 16:cx * 16 + 16] = np.frombuffer(R.b(bk, ad, 256), np.uint8).reshape(16, 16)
        for k in range(0x41 if gm == 0 else 0x42, 0x42 if gm == 0 else 0x46): gr[gr == 0] = gr[gr == 0]
        if gm == 0: gr[0, 0] = 7
        elif rom[0x42 * 0x4000] == 0x42: gr[0, 0] = gr[0, 1]
        for by in range(0, n, 64):       # 切り替えのまとまりの頭の1バイトは，まとまりの番号なので，となりのマスで埋める
            if gm: gr[by, 0] = gr[by, 1]
        z = 4 if gm == 0 else 3; im = Image.fromarray(draw.paint(n, n, gr.tobytes(), B)); im = im.resize((n * z, n * z), Image.BOX); im.quantize(96).save(os.path.join(out, "world%d.png" % (gm + 1)), optimize=True)
        p = R.w(0x78, 0x58BF + 2 * gm); ent = []
        while R.b(0x78, p, 1)[0] != 0xFF: q = R.b(0x78, p, 6); ent.append([q[0], q[1], q[3], q[4], q[5]]); p += 6
        fl = [[x, y, *R.gift(0, i)[1:]] for f, x, y, i in R.floor(0, 0, gm)]
        D["world"].append({"w": n, "h": n, "z": z, "g": b64(ids(B, gr.tobytes()).astype("<u2").tobytes()), "in": ent, "fl": fl})
    # 町・城・洞くつ
    def rows(tab, k, f, n):
        p = R.w(0x78, R.w(0x78, tab + 2 * k) + 2 * f); o = []
        while R.b(0x78, p, 1)[0] != 0xFF and len(o) < 60: o.append(list(R.b(0x78, p, n))); p += n
        return o
    M = {}
    for k in A:
        base = {}      # 入口の階からの深さ（階段だけをたどる）
        if len(A[k]) > 1:
            ent = [e[3] for w in D["world"] for e in w["in"] if e[2] == k] or [0]; todo = list(dict.fromkeys(ent)); base = {f: 0 for f in todo}
            for f in todo:
                for r in rows(0x4BF8, k, f, 5):
                    if r[2] == k and r[3] not in base: base[r[3]] = base[f] + 1; todo.append(r[3])
        for f in range(len(A[k])):
            h = R.head(*A[k][f]); W, HH, gr = R.grid(h); T = draw.tiles(R.unpack(h["d8"], h["d9"])); P = draw.pal(R.b(h["bank"], h["db"], 64)); B = draw.blocks(T, R.b(h["bank"], h["tiles"], 1024), R.b(h["bank"], h["attr"], 1024), P)
            box = list(R.b(0x78, R.w(0x78, 0x59FD + 2 * k) + 4 * f, 4)); seen = {}; ch = []
            for L in R.things(k, f):
                for e in L:
                    if e[1] == 0x22 and e not in seen:
                        seen[e] = 1; q = R.gift(k, e[4])
                        if q[0] is not None: ch.append([e[2], e[3], *q])
            st = [[r[0], r[1], r[2], r[3]] for r in rows(0x4BF8, k, f, 5)]
            for r in rows(0x5F55, k, f, 5): st.append([r[0], r[1], r[2], r[3] if r[2] else 0])
            if k >= 8 and k not in (20, 21, 22, 23, 24, 25, 40): st += [[r[0], r[1], r[2], r[3]] for r in rows(0x6F32, k, f, 5)]
            z = 0 if k == 52 else R.b(0x30, 0x6E17 + ((R.b(0x30, 0x6EC5 + k, 1)[0] + f) & 255), 1)[0]
            M["%d.%d" % (k, f)] = {"w": W, "h": HH, "g": b64(ids(B, gr).astype("<u2").tobytes()), "b": box, "d": f if k == 48 else base.get(f, 0), "ch": ch, "fl": [[x, y, *R.gift(k, i)[:3]] if R.gift(k, i)[0] is not None else [x, y, None, *R.gift(k, i)[1:]] for _, x, y, i in R.floor(k, f) if R.gift(k, i)[1] != "n"], "st": st, "ex": rows(0x5D25, k, f, 4), "ho": [[r[0], r[1], r[2]] for r in rows(0x6D13, k, f, 5)], "z": z}
    D["maps"] = M; D["area"] = {str(k): [v[0], v[1], len(A[k])] for k, v in NM.items() if k in A}
    n = len(pics); C = np.zeros(((n + 63) // 64 * 16, 1024, 3), np.uint8)
    for i, q in enumerate(pics): y, x = divmod(i, 64); C[y * 16:y * 16 + 16, x * 16:x * 16 + 16] = q
    Image.fromarray(C).quantize(255).save(os.path.join(out, "cells.png"), optimize=True)
    # 出る敵：場所ごとの組の番号と，組の中身
    n1 = max([m["z"] for k, m in M.items() if m["z"] != 255 and int(k.split(".")[0]) in (1, 2, 3, 4, 5, 6, 7, 20, 21, 22, 23, 24, 25, 40)] + list(R.b(0x30, 0x6BC3, 64)))
    D["z1"] = [list(R.b(0x30, 0x6FBA + 5 * i, 5)) for i in range(20)]; D["z2"] = [[v + 0x28 if v != 255 else 0 for v in R.b(0x30, 0x701E + 7 * i, 7)] for i in range(109)]
    D["wz"] = [list(R.b(0x30, 0x6BC3, 64)), list(R.b(0x30, 0x6C03, 256)), [v + 0x3C for v in R.b(0x30, 0x6D03, 256)]]
    D["wl"] = [[v + 6 for v in R.b(0x30, 0x6F13, 20)], [v + 6 for v in R.b(0x30, 0x6F27, 64)]]      # 弱い敵よけが効くレベル
    D["z52"] = list(R.b(0x30, 0x6E03, 20))
    print("マス %d 種，地図 %d 枚，組 %d" % (n, len(M), n1))
    open(os.path.join(out, "data.js"), "w", encoding="utf-8").write("window.DQ=" + json.dumps(D, ensure_ascii=False, separators=(",", ":"), default=int) + ";\n")
