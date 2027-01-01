"""ドラゴンクエストI・II（SFC）の素材．どれも手元の ROM から作る（dist/ にだけ置く）．表の読み方は dq12sfc.py，番地の説明は NOTES.md
  assets/data.js（地図・階段・宝・敵・道具・呪文・経験値），cells.png（16×16 のマスの絵），world0・1.png（世界地図の縮図），art.png・art.js（敵と人の姿），font.png"""
import base64, json, os, sys
HERE = os.path.dirname(os.path.realpath(__file__)); sys.path.insert(0, HERE)
import numpy as np
from PIL import Image
import dq12sfc, names, route
from dq12sfc import rgb, tiles

b64 = lambda b: base64.b64encode(bytes(b)).decode()
WATER = [(0, 24, 181), (0, 0, 255), (0, 24, 255), (0, 57, 255), (0, 74, 255), (0, 107, 255), (0, 90, 255), (0, 66, 255), (0, 41, 255), (33, 156, 247), (16, 189, 255), (24, 165, 247), (16, 189, 255), (74, 214, 255), (16, 140, 247)]      # 動く水の色の 1 コマ（表では (255, 0, 255) の空き）
PIT = 0x41      # 落とし穴のマス（ロンダルキアへの洞くつ）


def still(P):
    """動く色の空き（あざやかな桃色）を埋める"""
    P = P.copy(); hole = lambda c: tuple(c) == (255, 0, 255)
    for r in range(8):
        n = [j for j in range(1, 16) if hole(P[r, j])]
        for j in n: P[r, j] = WATER[j - 1] if len(n) > 8 else (255, 90 + 12 * (j & 3), 50)
    return P


def gift(R, t):
    """宝箱・たんすの種類（$80〜）→ 中身．手順 1B:8E4F の頭だけを読む"""
    a = 0x1B0000 | R.w(0x1B8E4F + 2 * (t - 0x80)); q = R.b(a, 20)
    if t == 0xF6: return ["i", 0x13]                                  # 32 回に 1 回だけ しのくびかざり
    if q[0] == 0x22: return ["g", q[7] + (q[12] << 8 if q[11] == 0xA9 else 0)]      # でたらめな数＋これ
    if q[0] == 0xA0: return ["g", q[1] | q[2] << 8]
    if q[:2] == b"\xa5\x70": return ["i", 0x12]
    if q[0] == 0xA9:
        if q[2:4] == b"\x85\xc4": return ["n", 0]
        if q[2:5] == b"\x8d\x81\x0c": return ["i", q[6]]
        return ["i", q[1]]
    return ["n", 0]


def build(g, theme, rom):
    R = dq12sfc.Rom(rom); out = os.path.join(theme, "assets"); D = {}
    D["items"] = [R.names(0x010000 | R.w(0x09E9FB + 2 * i), 1)[0] for i in range(0x66)] + [""] * 3 + ["いのちのもんしょう"]
    # 字の絵（1 ドット 1 ビット，番号は字の番号と同じ）
    n = 0x90; f = np.unpackbits(np.frombuffer(R.b(0x06DC99, 8 * n), np.uint8)[:, None], axis=1).reshape(n, 8, 8); f[0x8D:] = 0; a = np.zeros((n // 16 * 8, 128, 4), np.uint8)
    for i in range(n): y, x = divmod(i, 16); a[y * 8:y * 8 + 8, x * 8:x * 8 + 8][f[i] > 0] = 255
    Image.fromarray(a).save(os.path.join(out, "font.png"), optimize=True); CH = dict(dq12sfc.CHARS); CH.update({0x81: "/", 0x82: "゜", 0x83: "゛"}); D["font"] = ["".join(CH.get(i, "\0") for i in range(r, r + 16)) for r in range(0, n, 16)]
    # 敵：I は 0B:DA0E から 40 体，II は 0B:DCDE から 82 体（18 バイトずつ）．番号は I＝1〜40，II＝41〜122
    M = [0]; art = {}; pos = []; X = Y = H = 0
    def put(name, im, pal):
        nonlocal X, Y, H
        h, w = im.shape; c = np.dstack([pal[im], (im > 0) * 255]).astype(np.uint8)
        if X + w > 768: X = 0; Y += H + 1; H = 0
        pos.append((X, Y, c)); art[name] = [X, Y, w, h]; X += w + 1; H = max(H, h)
    for two, c in ((0, 40), (1, 82)):
        for i in range(1, c + 1):
            q = R.b((0x0BDCDE if two else 0x0BDA0E) + 18 * (i - 1), 18); nm = R.names(0x010000 | R.w((0x0BB63B if two else 0x0BB5E9) + 2 * i), 1)[0]; r = [v >> 5 for v in q[6:14]]
            M.append([nm, q[3], q[1], q[2], q[0], q[16] | q[17] << 8, q[5] | (q[14] >> 6) << 8 | (q[15] >> 7) << 11, (q[15] & 127) + 0x24 if two and q[15] & 127 < 0x3C else -1, [8, 16, 32, 128][q[13] >> 5 & 3] if two else 0, "".join(map(str, r)), q[4]])
            put("m%d" % (len(M) - 1), *R.monpic(two, i))
    D["mons"] = M
    for nm, a_, p in (("h0", 0x0A8080, 0x05F4F4), ("p0", 0x178080, 0x05E074), ("p1", 0x178480, 0x05E074), ("p2", 0x178880, 0x05E074)):
        T = tiles(R.b(a_, 0x40) + bytes(0x1C0) + R.b(a_ + 0x200, 0x40)); put(nm, np.vstack([np.hstack([T[0], T[1]]), np.hstack([T[16], T[17]])]), rgb(R.b(p, 32)))
    Z = np.zeros((Y + H, 768, 4), np.uint8)
    for x, y, c in pos: Z[y:y + c.shape[0], x:x + c.shape[1]] = c
    Image.fromarray(Z).save(os.path.join(out, "art.png"), optimize=True); open(os.path.join(out, "art.js"), "w").write("window.ART=" + json.dumps(art, separators=(",", ":")) + ";")
    # 経験値と，覚える呪文
    D["exp"] = [[R.w(0x0BB734 + 2 * i) for i in range(30)]] + [[int.from_bytes(R.b(0x0B0000 | p + 3 * i, 3), "little") for i in range(k)] for k, p in ((50, 0xB770), (45, 0xB809), (35, 0xB893))]
    sp = lambda lv, ids, k: [[R.b(lv + i)[0], R.b(ids + i)[0]] for i in range(k)]
    D["spells"] = [sp(0x0BBCD5, 0x0BBD05, 10), [], sp(0x0BBCE1, 0x0BBD0F, 13), sp(0x0BBCEF, 0x0BBD1C, 13)]; D["sname"] = [""] + [R.names(0x010000 | R.w(0x0BBD8E + 2 * i), 1)[0] for i in range(32)]; D["sres"] = [v if v < 6 else 7 for v in R.b(0x0BBD4A, 33)]
    # 出る敵の組
    z = R.b(0x0BB52D, 100); D["z1"] = [sorted(set(z[5 * i:5 * i + 5])) for i in range(20)]; D["z2"] = []
    for i in range(0x46):
        q = R.b(0x0BBEC5 + 8 * i, 7); L = [v for v in q[:6] if v != 255]
        if q[6] != 255: L += [v for v in R.b(0x0BC0E5 + 4 * q[6], 4) if v != 255]
        D["z2"].append([v + 40 for k, v in enumerate(L) if v not in L[:k] and 0 < v < 83])
    w1 = R.b(0x0BB2BB, 90); D["wz"] = [[w1[(y + 1) * 10 + x + 1] for y in range(8) for x in range(8)], list(R.b(0x0BB315, 256)), [v + 0x40 if v < 6 else 255 for v in R.b(0x0BB415, 256)]]; mz = R.b(0x0BB1E9, 189); D["rz"] = list(R.b(0x0BB291, 42)); D["wl"] = [[v + 5 for v in R.b(0x0BB591, 20)], [v + 5 for v in R.b(0x0BB5A5, 0x3C)]]
    # ---- マスの絵：同じ 16×16 は 1 つにまとめる ----
    uniq = {}; pics = []
    def cell(im):
        k = im.tobytes()
        if k not in uniq: uniq[k] = len(pics); pics.append(im.copy())
        return uniq[k]
    # 世界地図（I 128×128，II 256×256．1 画面＝16×16 マス）
    T = tiles(R.lz(0x04AB97)); P = np.zeros((8, 16, 3), np.uint8); P[:2] = rgb(R.b(0x05D454, 64)).reshape(2, 16, 3); P[2:6] = rgb(R.b(0x05D014, 128)).reshape(4, 16, 3); P[6:] = rgb(R.b(0x05F314, 64)).reshape(2, 16, 3); D["world"] = []; cs = R.cells(T, P, 0x0795D0, range(256)); big = np.stack([cs[i][0] for i in range(256)]); lut = np.array([cell(big[i]) for i in range(256)])
    spec = R.entries()
    for w, (src, k) in enumerate((((0x048000,), 8), ((0x088000, 0x08A310), 16))):
        G = np.frombuffer(b"".join(R.lz(s) for s in src), np.uint8)[:k * k * 256].reshape(k, k, 16, 16).transpose(0, 2, 1, 3).reshape(k * 16, k * 16); s = k * 16; im = big[G].transpose(0, 2, 1, 3, 4).reshape(s * 16, s * 16, 3); zz = 6 if w == 0 else 3
        Image.fromarray(im).resize((s * zz, s * zz), Image.BOX).quantize(128).save(os.path.join(out, "world%d.png" % w), optimize=True); D["world"].append({"w": s, "h": s, "g": b64(lut[G].astype("<u2").tobytes()), "in": [], "fl": []})
    A2 = {m: (a, i) for a, v in names.AREA.items() for i, (m, _) in enumerate(v[3])}
    for w, tb in ((1, 0x09C26D), (0, 0x09C34F)):
        while R.w(tb) != 0xFFFF:
            x, y, e, h = R.b(tb, 4); tb += 4
            if e > 117: continue
            m = spec[w][e][0]
            if m in A2 and names.AREA[A2[m][0]][2] == w: D["world"][w]["in"].append([x + 16 & 255 if w else x, y + 16 & 255 if w else y, *A2[m]])
    # ---- 町・洞くつ ----
    D["area"] = {a: [v[0], v[1], v[2], [m for m, _ in v[3]], [l for _, l in v[3]]] for a, v in names.AREA.items()}; D["alias"] = names.ALIAS; D["maps"] = {}; WP = {}
    for w in (0, 1):
        for a_, b_ in R.warps(w): WP.setdefault(a_[0], []).append((a_, b_))
    FT = {}; p = 0x09AE30
    while R.b(p)[0] != 255:
        q = R.b(p, 8); p += 8; FT.setdefault(q[0], []).append([*R.place(q[0], q[6], q[1], q[2])[1:], q[4] | q[5] << 8, "i", q[3]])
    for m, a, fl in route.EXTRA: FT.setdefault(m, []).append([a[0], a[1], fl, "i" if isinstance(a[2], int) else "c", a[2]])
    for m in A2:
        A, B, _ = R.map(m); P = still(R.pal(m)); T1, T2 = R.chr(m); _, _, a, b, _ = R.info(m); c1 = R.cells(T1, P, R.l(0x05BD80 + 3 * a), np.unique(A)); c2 = R.cells(T2, P, R.l(0x05BE57 + 3 * b), np.unique(B)) if B is not None else None; memo = {}; h, w = A.shape; Q = np.zeros((h, w), int)
        for (y, x), v in np.ndenumerate(A):
            k = (int(v), int(B[y, x]) if c2 else -1)
            if k not in memo:
                o = np.zeros((16, 16, 3), np.uint8); o[:] = P[0, 0]
                if c2: i2, m2 = c2[k[1]]; o[m2] = i2[m2]
                i1, m1 = c1[k[0]]; o[m1] = i1[m1]; memo[k] = cell(o)
            Q[y, x] = memo[k]
        lim = [v for v in R.b(0x05B88E + 4 * m, 4)]; box = [0 if lim[2] & 128 else max(0, lim[2] - 1), 0 if lim[0] & 128 else max(0, lim[0] - 1), w - 1 if lim[3] & 128 else min(w - 1, lim[3] + 1), h - 1 if lim[1] & 128 else min(h - 1, lim[1] + 1)]
        st = []; seen = set()
        for s, d in WP.get(m, []):
            if not (0 <= s[1] < w and 0 <= s[2] < h): continue
            t = names.ALIAS.get(d[0], d[0]); pit = 0
            if 0x99 <= m <= 0xA2: pit = int(A[s[2], s[1]] == PIT); skip = A[s[2], s[1]] == 0x0F or m == 0x99 and A[s[2], s[1]] in (0x32, 0x2A)
            else: skip = False
            if skip or (m, t) == (0x08, 0x15) or t not in A2 and t not in (0x21, 0x22) or (s[1], s[2]) in seen: continue
            seen.add((s[1], s[2])); st.append([s[1], s[2], t, pit, d[1], d[2]])
        ch = []; fl = []; at = set()
        for q in R.objects(m):
            if q[4] < 0x80 or q[4] in (0xDC, 0xDD): continue
            f = q[2] | q[3] << 8; G_ = gift(R, q[4]); k = (q[0] // 2, q[1] // 2)
            if m == 0x1A and q[10] != 0x88 or G_[0] == "n" and f == 0 or (k, f) in at: continue
            at.add((k, f)); (fl if q[5] == 255 else ch).append([q[0] / 2, q[1] / 2, -1 if m == 0x1A else f or None] + G_)      # -1＝旅立ちの前だけある箱
        fl += FT.get(m, []); D["maps"][m] = {"w": w, "h": h, "g": b64(Q.astype("<u2").tobytes()), "z": mz[m], "box": box, "st": st, "ch": ch, "fl": fl}
    for m, w in ((0x22, 0), (0x21, 1)): D["world"][w]["fl"] = FT.get(m, [])
    D["route"] = route.ROUTE; D["pit"] = 1
    n = len(pics); C = np.zeros(((n + 127) // 128 * 16, 2048, 3), np.uint8)
    for i, q in enumerate(pics): y, x = divmod(i, 128); C[y * 16:y * 16 + 16, x * 16:x * 16 + 16] = q
    Image.fromarray(C).quantize(256, dither=Image.Dither.NONE).save(os.path.join(out, "cells.png"), optimize=True)
    print("マス %d 種，地図 %d 枚，敵 %d 体，宝 %d" % (n, len(D["maps"]), len(M) - 1, sum(len(m["ch"]) + len(m["fl"]) for m in D["maps"].values())))
    open(os.path.join(out, "data.js"), "w", encoding="utf-8").write("window.DQ=" + json.dumps(D, ensure_ascii=False, separators=(",", ":"), default=int) + ";\n")
