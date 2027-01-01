"""「夢をみる島」（白黒版と DX）の素材．どれも手元の ROM から作る（dist/ にだけ置く．取り出しは larom.py）
  assets/ow.png  … 島の全体図 2560×2048（部屋 160×128 を 16×16．白黒版は自分で決めた色を付ける）
  assets/alt.png … 話が進むと変わる 6 部屋（縦に並べる）
  assets/d0.png〜d8.png，d9.png，d10.png … 迷宮の全体図 1280×1024（部屋 8×8．d9 は DX の色の迷宮，d10 は上の階が落ちた塔）
  assets/door.png … あいた戸の絵／ assets/icon.png … 道具の絵 16×16
  assets/data.js … 迷宮の間取り・宝箱・部屋の仕掛け・落ちている物の表"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.realpath(__file__)))
import numpy as np
from PIL import Image
import larom, lacolor
from larom import at, tiles

ALTS = [(0x0E, 9, 0x47EC, 0x47F0, 0), (0x8C, 0x1A, 0x434E, 0x4356, 1), (0x79, 9, 0x6513, 0x64FD, 2), (0x06, 9, 0x4496, None, 3), (0x1B, 9, 0x4C0F, 0x4C13, 4), (0x2B, 9, 0x509A, 0x50AC, 5)]      # 部屋，DX の番地，白黒版の番地，DX の重ねの番号
def c5(v): return [(x & 31) * 255 // 31 | (x >> 5 & 31) * 255 // 31 << 8 | (x >> 10 & 31) * 255 // 31 << 16 for x in v]


def build(g, theme, rom):
    r = larom.Rom(rom, g["crc"]); out = os.path.join(theme, "assets"); A = lambda f: os.path.join(out, f)
    def save(a, f):      # a＝0xBBGGRR の整数の絵．色数が 256 まで
        u, i = np.unique(a, return_inverse=True); assert len(u) <= 256, len(u)
        im = Image.fromarray(i.reshape(a.shape).astype(np.uint8)); im.putpalette([int(c) >> s & 255 for c in u for s in (0, 8, 16)]); im.save(A(f), optimize=True)
    # ---- 島 ----
    def land(x, o=None, alt=None):
        m, an, w, d = r.ow(x, o); v = r.ow_tiles(r.ow_set(x), an)
        if r.dx: c, _ = r.draw(r.overlay(x, alt), v, r.v["owmap"], r.ow_attr(x)); return np.array(c5(r.ow_pal(x)))[c]
        c, mm = r.draw(m, v, r.v["owmap"], 0); return lacolor.ow(c, np.repeat(np.repeat(mm, 8, 0), 8, 1), r.ow_set(x))
    ow = np.zeros((2048, 2560), np.int64)
    for x in range(256): ow[x // 16 * 128:x // 16 * 128 + 128, x % 16 * 160:x % 16 * 160 + 160] = land(x)
    save(ow, "ow.png"); alts = []
    for x, b, a, ag, k in ALTS:
        q = a if r.dx else ag
        if q is None: q = alt6(r)
        alts.append(land(x, at(b, q), k))
    save(np.vstack(alts), "alt.png")
    # ---- 迷宮 ----
    D = {"dx": r.dx, "alt": [a[0] for a in ALTS], "dun": []}; doors = []
    for k in range(11):      # 10＝柱をこわして 上の階が落ちた「オオワシの塔」
        if k == 9 and not r.dx: D["dun"].append(None); continue
        mp = {9: 0xFF, 10: 6}.get(k, k); o = r.v["lay"] + (k * 64 if k < 9 else 0x2C0 if k == 9 or not r.dx else 0x300); lay = list(rom[o:o + 64]); mo = r.v["mini"] + (k * 64 if k < 8 else 0x240 if k == 9 else 0x200); mini = list(rom[mo:mo + 64]) if k != 8 else [0x7D] * 64; big = np.zeros((1024, 1280), np.int64); D["dun"].append({"map": mp, "lay": lay, "mini": mini, "door": [], "info": {}})
        def pic(m, an, x):
            v = r.in_tiles(mp, x, an, m); c, mm = r.draw(m, v, at(8, 0x4760) if mp == 0xFF else r.v["inmap"], r.in_attr(mp) if r.dx else 0)
            return np.array(c5(r.in_pal(mp)))[c] if r.dx else lacolor.room(c, np.repeat(np.repeat(mm, 8, 0), 8, 1), mp)
        for i, x in enumerate(lay):
            if not x and not (k == 9 and mini[i] != 0x7D): continue
            m, an, w, d = r.room(mp, x)
            big[i // 8 * 128:i // 8 * 128 + 128, i % 8 * 160:i % 8 * 160 + 160] = pic(m, an, x); G = r.grp(mp)
            for t, e in d:      # かぎの戸：あいた時の絵
                if t not in (0xEC, 0xED, 0xEE, 0xEF, 0xF8): continue
                q = m.copy(); y, z = e >> 4, e & 15; a, b, s = r.PAIR[{0xEC: 0xF4, 0xF8: 0xF4, 0xED: 0xF5, 0xEE: 0xF6, 0xEF: 0xF7}[t]]; q[y, z] = a
                if s == 1: q[y, z + 1] = b
                else: q[y + 1, z] = b
                im = pic(q, an, x)[y * 16:y * 16 + (16 if s == 1 else 32), z * 16:z * 16 + (32 if s == 1 else 16)]; f = np.zeros((32, 32), np.int64); f[:im.shape[0], :im.shape[1]] = im; D["dun"][k]["door"].append([i, z, y, s, {0xEC: 4, 0xF8: 4, 0xED: 8, 0xEE: 2, 0xEF: 1}[t], len(doors), int(t == 0xF8)]); doors.append(f)
            e = r.ents(G, x); ev = rom[at(0x14, 0x4000) + (G - 1) * 256 + x]; D["dun"][k]["info"][i] = [r.chest(G, x), ev, [[y, z, t] for y, z, t in e if t in (0x30, 0x42, 0x61)], int((m == 0xA0).any())]
        save(big, "d%d.png" % k)
    n = (len(doors) + 7) // 8; im = np.zeros((n * 32, 256), np.int64)
    for i, f in enumerate(doors): im[i // 8 * 32:i // 8 * 32 + 32, i % 8 * 32:i % 8 * 32 + 32] = f
    save(im, "door.png")
    # ---- 地上と洞窟の宝箱・落ちている物 ----
    D["chest"] = [[r.chest(G, x) if (r.ow(x)[0] == 0xA0).any() else -1 for x in range(256)] if G == 0 else [r.chest(G, x) for x in range(256)] for G in range(3)]
    D["ent"] = [[G, x, y, z, t] for G in range(3) for x in range(256) for y, z, t in r.ents(G, x) if t in (0x35, 0x3D, 0x80, 0x84, 0x42, 0x61) and (G == 0 or t in (0x35, 0x3D))]
    D["box"] = {x: int(np.argwhere(m == 0xA0)[0] @ [16, 1]) for x in range(256) for m in [r.ow(x)[0]] if (m == 0xA0).any()}
    D["warp"] = {x: [[q[1], q[2], (d[j] if j < len(d) else 0x34)] for j, q in enumerate(w)] for x in range(256) for _, _, w, d in [r.ow(x)] if w}
    icons(r, A("icon.png"))
    f = tiles(rom[at(0x0F + r.g, 0x5000):][:0x800]); import gamelib; gamelib.font_png([f[i] == 0 for i in range(128)], A("font.png"))
    open(A("data.js"), "w", encoding="utf-8").write("window.LD=" + json.dumps(D, separators=(",", ":"), default=int) + ";\n"); print("戸 %d" % len(doors))


def alt6(r):
    """白黒版の「卵の殻がわれた部屋」：元の部屋の次に置いてある"""
    o = r.ow_ptr(6)
    while r.b[o] != 0xFE or o < r.ow_ptr(6) + 2: o += 1
    return (o + 1) % 0x4000 + 0x4000


def icons(r, path):
    b = r.b; I = at(0x0C + r.g, 0x4000); W = at(0x12 + r.g, 0x7D00); out = np.zeros((16 * ((len(lacolor.ICON) + 15) // 16), 256, 4), np.uint8)
    for n, (name, src, pal) in enumerate(lacolor.ICON):
        if not src: continue
        q = np.zeros((16, 16), np.uint8); base, hi = (W, 0x7D0) if src and src[0] >= 0x7D0 else (I, 0x400)
        for j, s in enumerate(src):
            if s is None: continue
            t = tiles(b[base + (s - hi) * 16:][:32]); a = np.vstack([t[0], t[1]]); a = a[:, ::-1] if s in lacolor.FLIP and j else a
            if len(src) == 1: q[:, 4:12] = a
            else: q[:, j * 8:j * 8 + 8] = a
        put(out, n, q, pal)
    t = tiles(b[I + 0xD00:][:0x200])      # 楽器は 上の段 8 つ，下の段 8 つの順
    for k in range(8): put(out, lacolor.TOOL + k, np.block([[t[k * 2], t[k * 2 + 1]], [t[16 + k * 2], t[17 + k * 2]]]), ("brown", "pink", "purple", "blue", "brown", "red", "green", "steel")[k])
    Image.fromarray(out).save(path, optimize=True)
def put(out, n, q, pal):
    P = lacolor.IP[pal]; y, x = n // 16 * 16, n % 16 * 16; o = out[y:y + 16, x:x + 16]
    for v in (1, 2, 3): o[q == v] = [int(P[v - 1][i:i + 2], 16) for i in (0, 2, 4)] + [255]
