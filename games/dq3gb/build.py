"""ドラゴンクエストIII（ゲームボーイカラー）の素材．どれも手元の ROM から作る（dist/ にだけ置く）．取り出しは dq3.py，I・II と同じ形の物は games/dq12gb の部品を使う
  assets/data.js（地図・移動・宝・敵・道具・経験値），cells.png（マスの絵），world1.png・world2.png（世界地図の縮図），art.png・art.js（敵と職業の姿），font.png
場所の番号は，下画面では +1 する（0 を世界地図にするため）"""
import base64, json, os, sys
HERE = os.path.dirname(os.path.realpath(__file__)); sys.path[:0] = [HERE, os.path.join(os.path.dirname(HERE), "dq12gb")]
import numpy as np
from PIL import Image
import dq3, draw, names

b64 = lambda b: base64.b64encode(bytes(b)).decode()
CPAL = ["3f43ff7f2000007c", "3f43ff7f20001f2c", "3f43ff7f20006016"]; CLSP = [0, 1, 2, 0, 2, 0, 0, 1, 0]      # 職業の姿の色（実際の画面から）


def clear(a, bg):
    """まわりとつながった bg 色を抜いた，見える所の印"""
    h, w = a.shape; out = np.zeros((h + 2, w + 2), bool); m = np.ones((h + 2, w + 2), bool); m[1:-1, 1:-1] = np.isin(a, bg); st = [(0, 0)]; out[0, 0] = True
    while st:
        y, x = st.pop()
        for p in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if 0 <= p[0] < h + 2 and 0 <= p[1] < w + 2 and m[p] and not out[p]: out[p] = True; st.append(p)
    return ~out[1:-1, 1:-1]


def font(rom, out):
    """字の絵：1 つにまとまった字形が FONT の番号順に並んでいる（濁点つきも1字）"""
    base = 0x5000; n = 220; t = draw.tiles(rom[base:base + 16 * n]) == 3; a = np.zeros(((n + 15) // 16 * 8, 128, 4), np.uint8)
    for i in range(n): y, x = divmod(i, 16); a[y * 8:y * 8 + 8, x * 8:x * 8 + 8][t[i]] = 255
    Image.fromarray(a).save(out, optimize=True); F = dq3.FONT; return [F[i:i + 16] for i in range(0, len(F), 16)]


def build(g, theme, rom):
    R = dq3.Rom(rom); A = R.areas(); out = os.path.join(theme, "assets"); D = {}; L, _ = R.names(0x60, 0x5653, 620); item = [""] + L[214:442]; D["items"] = item; D["cls"] = L[:9]; D["nature"] = L[13:58]; D["sp"] = L[58:131]; D["font"] = font(rom, os.path.join(out, "font.png"))
    D["exp"] = [[int.from_bytes(R.b(0x11, 0x5B91 + 0x129 * c + 3 * i, 3), "little") for i in range(99)] for c in range(9)]
    for e in D["exp"]: e[0] = 0
    # 敵と姿
    art = {}; X = Y = H = 0; pos = []
    def put(name, im):
        nonlocal X, Y, H
        h, w = im.shape[:2]
        if X + w > 512: X = 0; Y += H + 1; H = 0
        pos.append((X, Y, im)); art[name] = [X, Y, w, h]; X += w + 1; H = max(H, h)
    D["mons"] = [0]; D["book"] = []; seen = set()
    for k in range(1, 170):
        nm = L[442 + k]
        if nm.startswith("せんたく") or nm in ("けいけんち", "おかね"): D["mons"].append(0); continue
        m = R.mon(k); d, pl = R.monpic(k, m); T = draw.tiles(d); P = draw.pal(pl)[0]; w, h = m["w"], m["h"]; im = np.ones((h * 8, w * 8), np.uint8)
        for i in range(min(len(T), w * h)): y, x = divmod(i, w); im[y * 8:y * 8 + 8, x * 8:x * 8 + 8] = T[i]
        put("m%d" % k, np.dstack([P[im], clear(im, [im[0, 0]]) * 255]).astype(np.uint8)); D["mons"].append([nm, m["hp"], m["atk"], m["df"], m["agi"], m["ex"], m["g"], m["drop"] if m["drop"] < len(item) else 0])
        if nm not in seen: seen.add(nm); D["book"].append(k)
    for sx in range(2):
        for c in range(9):
            t = draw.tiles(rom[0x108000 + 0x200 * (c + 9 * sx):][:64]); im = np.zeros((16, 16), np.uint8); im[:8, :8], im[8:, :8], im[:8, 8:], im[8:, 8:] = t[:4]; P = draw.pal(bytes.fromhex(CPAL[CLSP[c]]))[0]; put("c%d_%d" % (c, sx), np.dstack([P[im], (im > 0) * 255]).astype(np.uint8))
    S = np.zeros((Y + H, 512, 4), np.uint8)
    for x, y, im in pos: S[y:y + im.shape[0], x:x + im.shape[1]] = im
    Image.fromarray(S).save(os.path.join(out, "art.png"), optimize=True); open(os.path.join(out, "art.js"), "w").write("window.ART=" + json.dumps(art, separators=(",", ":")) + ";")
    # マスの絵
    uniq = {}; pics = []
    def cells(h, ids, pl=None):
        P = draw.pal(pl or R.b(h["bank"], h["pal"], 64)); T = [draw.tiles(R.unpack(h["gb"], h[k])) for k in ("g0", "g1")]; lut = {}; big = {}
        for i in ids:
            q = R.b(h["bank"], h["cell"] + 8 * int(i), 8); o = np.zeros((16, 16, 3), np.uint8)
            for k in range(4):
                t, a = (q[k] - 0x80) & 255, q[4 + k]; s = T[a >> 3 & 1]; z = s[t] if t < len(s) else np.zeros((8, 8), np.uint8)
                if a & 32: z = z[:, ::-1]
                if a & 64: z = z[::-1]
                y, x = divmod(k, 2); o[y * 8:y * 8 + 8, x * 8:x * 8 + 8] = P[a & 7][z]
            key = o.tobytes()
            if key not in uniq: uniq[key] = len(pics); pics.append(o)
            lut[int(i)] = uniq[key]; big[int(i)] = o
        return lut, big
    pack = lambda gr, lut: b64(np.vectorize(lut.get)(gr).astype("<u2").tobytes()); gold = lambda k: R.w(0xF, 0x5332 + 2 * k)
    def gift(i, k): return ["g", gold(k)] if i == 0xFE else ["m", 0] if i in (0xFC, 0xFD) else ["i", i] if 0 < i < len(item) else ["n", 0]
    D["world"] = []
    for w in range(2):
        h = R.head(*A[127][w]); b0 = 0xC0 + 8 * w; raw = np.frombuffer(b"".join(R.b(b0 + k, 0x4000, 0x4000) for k in range(8)), "<u2").reshape(256, 256).copy()
        for k in range(0, 256, 32): raw[k, 0] = raw[k, 1]      # まとまりの頭の1バイトは，まとまりの番号
        gr = raw & 0x3FF
        if w: sea = gr[60, 100]; gr[:49] = gr[207:] = sea; gr[:, :49] = gr[:, 207:] = sea      # 下の世界は，まわりに海が続く
        lut, big = cells(h, np.unique(gr), R.b(0xC, 0x6ECC if w else R.w(0xC, 0x6D73 + 2 * 2), 64)); im = np.zeros((4096, 4096, 3), np.uint8)
        for y in range(256):
            for x in range(256): im[y * 16:y * 16 + 16, x * 16:x * 16 + 16] = big[int(gr[y, x])]
        Image.fromarray(im).resize((768, 768), Image.BOX).quantize(128).save(os.path.join(out, "world%d.png" % (w + 1)), optimize=True); D["world"].append({"w": 256, "h": 256, "z": 3, "g": pack(gr, lut), "in": [], "fl": []})
    D["world"][1]["crop"] = [56, 58, 140]
    M = {}; D["area"] = {}
    zt = lambda a, f: (lambda p: 255 if p == 0 else R.b(0x13, p + f, 1)[0])(R.w(0x13, 0x5925 + 2 * a))
    for a, (nm, kd) in names.AREA.items():
        E = []; H2 = []
        for f, x in enumerate(A[a]):
            h = R.head(*x)
            if h["w"] > 128 or h["h"] > 128 or not h["w"] or not h["h"]: break
            H2.append(h); E.append(R.events(h))
        D["area"][str(a + 1)] = [nm, kd, len(H2)]; ent = []
        def ok(w): return w[1] == 127 and w[2] < 2 or w[1] in names.AREA and w[2] < len(A[w[1]])
        for f, ev in enumerate(E):
            brd = "%d.%d" % (a, f) in names.BOARD
            for b, c, x, y in ev:
                if b == 1 and not brd:
                    w = R.warp(a, c)
                    if w[1] == 127 and w[2] < 2 and w[3]:
                        if f not in ent: ent.append(f)
                        e = [w[3], w[4], a + 1, f, 0]
                        if e not in D["world"][w[2]]["in"] and a not in (35, 36, 37, 38, 77): D["world"][w[2]]["in"].append(e)
        dep = {f: 0 for f in ent or [0]}; todo = list(dep)
        for f in todo:
            if f >= len(E): continue
            for b, c, x, y in E[f]:
                if b == 1:
                    w = R.warp(a, c)
                    if w[1] == a and w[2] < len(H2) and w[2] not in dep: dep[w[2]] = dep[f] + 1; todo.append(w[2])
        for f, (h, ev) in enumerate(zip(H2, E)):
            k = "%d.%d" % (a, f); brd = k in names.BOARD; gr = R.layers(h)[0]; lut, _ = cells(h, np.unique(gr)); ch = []; fl = []; st = []
            for b, c, x, y in ev:
                if b == 1 and not brd:
                    w = R.warp(a, c)
                    if ok(w): st.append([x, y, 0 if w[1] == 127 else w[1] + 1, 0 if w[1] == 127 else w[2]])
                elif b == 12: q = R.b(0xF, R.w(0xF, 0x4413 + 2 * c), 6); ch.append([x, y, c] + gift(q[4], q[5]))
                elif b == 13 and not brd: q = R.b(0xF, R.w(0xF, 0x4C07 + 2 * c), 6); fl.append([x, y, 256 + c] + gift(q[4], q[5]))
                elif b in (33, 34, 35, 36) and c and not brd: q = R.b(0xF, R.w(0xF, 0x4FCF + 2 * c), 2); fl.append([x, y, 512 + c] + gift(*q))
                elif b == 37 and not brd: q = R.b(0xF, R.w(0xF, 0x517B + 2 * c), 2); fl.append([x, y, 768 + c] + gift(*q))
            e = {"w": h["w"], "h": h["h"], "g": pack(gr, lut), "b": [0, 0, 0, 0], "d": dep.get(f, f), "ch": ch, "fl": [q for q in fl if q[3] != "n"], "st": st, "ex": [], "ho": [], "z": zt(a, f)}
            if h["x"][2] and h["x"][3]: e["lim"] = h["x"]
            if brd: e["bd"] = 1
            M["%d.%d" % (a + 1, f)] = e
    D["maps"] = M; n = len(pics); C = np.zeros(((n + 63) // 64 * 16, 1024, 3), np.uint8)
    for i, q in enumerate(pics): y, x = divmod(i, 64); C[y * 16:y * 16 + 16, x * 16:x * 16 + 16] = q
    Image.fromarray(C).quantize(255).save(os.path.join(out, "cells.png"), optimize=True)
    D["wz"] = [list(R.b(0x13, 0x5525 + 256 * k, 256)) for k in range(4)]; D["zone"] = [list(R.b(0x13, 0x5C65 + 14 * z, 14)) for z in range(116)]
    print("マス %d 種，地図 %d 枚，敵 %d 体，宝 %d" % (n, len(M), len(D["book"]), sum(len(m["ch"]) + len(m["fl"]) for m in M.values())))
    open(os.path.join(out, "data.js"), "w", encoding="utf-8").write("window.DQ=" + json.dumps(D, ensure_ascii=False, separators=(",", ":"), default=int) + ";\n")
