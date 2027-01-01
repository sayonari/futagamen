"""ドラゴンクエストV の素材．どれも手元の ROM から作る（dist/ にだけ置く）．表の読み方は dq5.py，番地の説明は NOTES.md
  assets/data.js（地図・移動・宝・敵・道具・呪文），cells.png（16×16 のマスの絵），world0〜2.png（世界地図の縮図），art.png・art.js（敵と人の姿），font.png"""
import base64, json, os, sys
HERE = os.path.dirname(os.path.realpath(__file__)); sys.path.insert(0, HERE)
import numpy as np
from PIL import Image
import dq5, names
from dq5 import off, rgb, FLOORS, NOMAP, SPECIAL

b64 = lambda b: base64.b64encode(bytes(b)).decode()


def monpic(R, k):
    """敵の形 k（色ちがいは同じ形）．幅×高さの表，大きい（16×16）か小さいか・前に出た絵の左右反対かの印，8×8 ずつ縮めた絵"""
    d = R.d; b, t, i = (0x27, 0x2782E4, k - 0x57) if k >= 0x57 else (0x26, 0x268F99, k - 0x2A) if k >= 0x2A else (0x25, 0x258C45, k); p = off(b << 16 | R.w(t + 2 * i)); W = d[p + 5] >> 4; W = 19 if W == 15 else W + 1; H = (d[p + 5] & 15) + 1
    bm = p + 6; at = bm + (W * H + 7) // 8; n = sum(bin(x).count("1") for x in d[bm:at]); q = at + (n + 1) // 2; im = np.zeros((H * 8 + 16, W * 8 + 16), np.uint8); ent = []
    def tile():
        nonlocal q
        h = d[q]; q += 1; pl = [j for j in range(4) if h >> j & 1]; o = np.zeros((4, 8), np.uint8)
        if h & 0x80:
            f = 0
            if h & 0x40: f = d[q]; q += 1
            ms = np.unpackbits(np.frombuffer(d[q:q + len(pl)], np.uint8)); q += len(pl); v = np.full(len(ms), f, np.uint8); c = int(ms.sum()); v[ms == 1] = np.frombuffer(d[q:q + c], np.uint8); q += c
        else: c = 8 * len(pl); v = np.frombuffer(d[q:q + c], np.uint8); q += c
        e = 0
        for s in (0, 2):
            g = [j for j in pl if j & 2 == s]
            if g: o[g] = v[e:e + 8 * len(g)].reshape(8, len(g)).T; e += 8 * len(g)
        return sum(np.unpackbits(o[j][:, None], axis=1) << j for j in range(4)).astype(np.uint8)
    for c in np.nonzero(np.unpackbits(np.frombuffer(d[bm:at], np.uint8))[:W * H])[0]:
        y, x = divmod(int(c), W); j = len(ent); nb = d[at + (j >> 1)] >> (0 if j & 1 else 4) & 15; x *= 8; y *= 8
        if nb & 12: t = ent[d[q]][:, ::-1]; q += 1; x -= 0 if nb & 4 else 1
        elif nb & 2: a, b_, c_, e_ = tile(), tile(), tile(), tile(); t = np.vstack([np.hstack([a, b_]), np.hstack([c_, e_])])
        else: t = tile()
        ent.append(t); cut = max(0, -x); t = t[:, cut:]; x += cut; s = im[y:y + t.shape[0], x:x + t.shape[1]]; m = (s == 0) & (t > 0); s[m] = t[m]
    ys, xs = np.nonzero(im); return im[ys.min():ys.max() + 1, xs.min():xs.max() + 1]


def person(R, k):
    """人の姿 k の正面 → 24×16．112 番からは頭と体が別"""
    d = R.d; r = R.b(0x1FD787 + 52 * k, 52); p = off((r[2] & 0x3F) << 16 | r[0] | r[1] << 8); A, p = R.rle(p, True); B, p = R.rle(p, True); n = max(r[51], 1)
    A, B = (np.frombuffer(x.ljust(16 * n, b"\0")[:16 * n], np.uint8).reshape(n, 2, 8) for x in (A, B)); u = lambda a: np.unpackbits(a[:, :, None], axis=2); T = u(A[:, 0]) | u(B[:, 0]) << 1 | u(A[:, 1]) << 2 | u(B[:, 1]) << 3
    def row(i): return np.hstack([T[v & 127][:, ::-1] if v & 0x80 else T[v & 127] for v in r[3 + 2 * i:5 + 2 * i]])
    if k < 112: return np.vstack([row(12), row(13), row(14)])
    im = np.zeros((24, 16), np.uint8); im[8:] = np.vstack([row(16), row(17)]); h = np.vstack([row(4), row(5)]); im[:16][h > 0] = h[h > 0]; return im


def stairs(R):
    """階段：場所・階ごとに，マスを左上から数えた順の行き先（2A:ED61）→ {(場所, 階): [(場所, 階, 何番目の階段 か (横, 縦)) か None]}"""
    p = off(0x2AED61); d = R.d; out = {}; seen = set()
    while d[p] not in seen and d[p] < 60:
        a = d[p]; seen.add(a); p += 1; f = 0
        while d[p] != 0xFF:
            e = []
            while True:
                b = d[p]; t = b & 0x60
                if t == 0: e.append(None); p += 1
                elif t == 0x40: e.append((a, b & 31, d[p + 1])); p += 2
                elif t == 0x20: e.append((d[p + 2], b & 31, d[p + 1])); p += 3
                else: e.append((d[p + 4], b & 31, (d[p + 1], d[p + 2]))); p += 5
                if b & 0x80: break
            out[a, f] = e; f += 1
        p += 1
    return out


def warps(R):
    """端や戸口の移動（2A:EB0E と 2A:D812．12 バイト：囲み 4，向き，…，行き先の場所，階，横，縦）"""
    p = off(0x2AEB0E); q = off(0x2AD812); d = R.d; out = {}
    while d[p] < 0x80: out[d[p], d[p + 1]] = [d[q + 12 * i:q + 12 * i + 12] for i in range(d[p + 2])]; q += 12 * d[p + 2]; p += 3
    # 場所 80 からの分（01:9635〜．数と，同じ 12 バイト）
    for k, t in {(80, 80): 0x9635, (83, 81): 0x9642, (83, 80): 0x9667, (82, 80): 0x9680, (81, 80): 0x968D, (81, 81): 0x969A, (81, 85): 0x96A7, (81, 82): 0x96B4, (81, 86): 0x96CD, (81, 87): 0x96DA, (81, 83): 0x96E7, (81, 84): 0x96F4, (84, 80): 0x9701, (84, 81): 0x9732, (84, 82): 0x974B, (84, 83): 0x9764}.items():
        t += 0x010000; out[k] = [R.b(t + 1 + 12 * i, 12) for i in range(R.b(t)[0])]
    return out


def build(g, theme, rom):
    R = dq5.Rom(rom); d = rom; out = os.path.join(theme, "assets"); D = {}
    N = R.names(0x23C240, 683); S = R.names(0x228000, 171); D["items"] = N[433:649]; D["mate"] = [N[1 + 4 * k:5 + 4 * k] for k in range(42)]; D["man"] = {3: N[169], 4: N[170], 5: N[171], 6: N[172], 7: N[173], 8: N[174], 9: N[175], 10: N[176]}
    D["pow"] = list(R.b(0x23B4B9, 216)); D["ity"] = [v & 7 for v in R.b(0x23B231, 216)]
    # 字の絵（1 ドット 1 ビット，番号は名前の字と同じ）
    n = 128; f = np.unpackbits(np.frombuffer(R.b(0x04E520, 8 * n), np.uint8)[:, None], axis=1).reshape(n, 8, 8); a = np.zeros((n // 16 * 8, 128, 4), np.uint8)
    for i in range(n): y, x = divmod(i, 16); a[y * 8:y * 8 + 8, x * 8:x * 8 + 8][f[i] > 0] = 255
    Image.fromarray(a).save(os.path.join(out, "font.png"), optimize=True); D["font"] = ["".join(dq5.CHARS.get(i, "\0") for i in range(r, r + 16)) for r in range(0, n, 16)]
    # 敵：つよさ 25 バイト（23:8000）
    M = []; spr = {}; art = {}; pos = []; X = Y = H = 0
    def put(name, im, pal):
        nonlocal X, Y, H
        h, w = im.shape; c = np.dstack([pal[im], (im > 0) * 255]).astype(np.uint8)
        if X + w > 768: X = 0; Y += H + 1; H = 0
        pos.append((X, Y, c)); art[name] = [X, Y, w, h]; X += w + 1; H = max(H, h)
    for i in range(236):
        q = R.b(0x238000 + 25 * i, 25); hp = q[3] | (q[10] & 7) << 8; hp = {0x7FE: 4500, 0x7FD: 9000, 0x7FC: 3000}.get(hp, hp); df = q[2] | (q[8] & 0x40) << 2; df = 2047 if df == 511 else df; r5 = int.from_bytes(q[12:17], "big")
        nm = N[197 + i]; bad = "ダミー" in nm or not nm or R.w(0x27E5DC + 2 * i) == 0xE7DC and i; res = [r5 >> 36 - 2 * k & 3 for k in range(18)]
        M.append([nm, hp, q[1] | (q[8] & 0x80) << 1, df, q[0], q[5] | q[6] << 8, q[7] | (q[8] >> 2 & 3) << 8, q[23] if q[23] < 216 else -1, q[24] & 127, q[9] & 7, "".join(map(str, res)), [v for k, v in enumerate(q[17:23]) if v not in q[17:17 + k] and v not in (110, 111, 137) and v < 171 and not 152 <= v <= 157 and not 122 <= v <= 136]] if not bad else 0)
        p = off(0x270000 | R.w(0x27E5DC + 2 * i)); k, c = d[p], d[p + 1]; P = np.zeros((16, 3), np.uint8); P[1:c + 1] = rgb(d[p + 2:p + 2 + 2 * c])
        if not bad:
            if k not in spr: spr[k] = monpic(R, k)
            put("m%d" % i, spr[k], P)
    D["mons"] = M; D["act"] = [("" if s == "ー" else "".join(c for c in s if c >= "あ")) for s in S]; D["rate"] = [R.w(0x278162 + 2 * i) for i in range(8)]; D["friend"] = {}
    for i, m in enumerate(M):
        if m and m[8] and i < 200: D["friend"][m[8]] = i
    OP = [rgb(R.b(0x0496D6 + 32 * k, 32)) for k in range(8)]
    for nm, (k, pl) in names.FACE.items(): put(nm, person(R, k), OP[pl])
    Z = np.zeros((Y + H, 768, 4), np.uint8)
    for x, y, c in pos: Z[y:y + c.shape[0], x:x + c.shape[1]] = c
    Image.fromarray(Z).save(os.path.join(out, "art.png"), optimize=True); open(os.path.join(out, "art.js"), "w").write("window.ART=" + json.dumps(art, separators=(",", ":")) + ";")
    # 覚える技：人ごとの一覧（23:BD53）と，レベル・歩くとき用の印・戦い用の印（23:B819 から詰めて並ぶ）
    p = off(0x23B819); E = []
    for i in range(54): k = d[p]; E.append([d[p + 1 + 4 * j:p + 5 + 4 * j] for j in range(k)]); p += 1 + 4 * k
    D["learn"] = {}
    for i in range(53):
        p = off(0x230000 | R.w(0x23BD53 + 2 * i)); k = d[p]; F = list(d[p + 1:p + 1 + k]); p += 1 + k; B = list(d[p + 1:p + 1 + d[p]]); L = []
        for q in E[i if i < 10 else i + 1]:
            for j in range(16):
                if (q[2] | q[3] << 8) >> j & 1 and j < len(B) and B[j] not in [e[1] for e in L]: L.append([q[0], B[j]])
            for j in range(8):
                if q[1] >> j & 1 and j < len(F) and F[j] not in [e[1] for e in L]: L.append([q[0], F[j]])
        D["learn"][str(i) if i < 12 else "m%d" % (i - 11)] = [F, B, L]
    # ---- マスの絵：同じ 16×16 は1つにまとめる ----
    uniq = {}; pics = []
    def cell(im):
        k = im.tobytes()
        if k not in uniq: uniq[k] = len(pics); pics.append(im)
        return uniq[k]
    # 世界地図 3 枚（256×256．1 バイトと，9 ビット目だけの表）
    r = R.rle(0x12B1A8)[0]; q = np.frombuffer(r[:0x4000], np.uint8).reshape(4, 512, 8); WT = np.zeros((512, 8, 8), np.uint8)
    for k in range(4): WT |= np.unpackbits(q[k][:, :, None], axis=2) << k
    pa = R.b(0x2AD712, 256); D["world"] = []
    for w in range(3):
        a = [0x01A24D, 0x01A199, 0x01A3B5][w]; P = np.zeros((2, 16, 3), np.uint8); P[0, 1:] = rgb(R.b(a, 30)); P[1, 1:] = rgb(R.b(a + 30, 30)); lut = np.zeros(512, int); hi, lo = (np.frombuffer(R.rle(v)[0], np.uint8) for v in dq5.WORLD[w]); G = lo[:65536].astype(int) | np.unpackbits(hi)[:65536].astype(int) << 8; big = np.zeros((512, 16, 16, 3), np.uint8)
        for c in np.unique(G):
            o = np.zeros((16, 16, 3), np.uint8)
            for base in (0x2AA32C, 0x2AAD27):
                e = R.b(base + 5 * int(c), 5)
                for k in range(4):
                    t = e[k] | (e[4] >> 7 - k & 1) << 8
                    if base == 0x2AAD27 and not t: continue
                    v = min(1, (pa[t >> 1] & 15) if t & 1 else pa[t >> 1] >> 4); y, x = divmod(k, 2); s = o[y * 8:y * 8 + 8, x * 8:x * 8 + 8]; m = WT[t] > 0; s[m] = P[v][WT[t][m]]
            lut[c] = cell(o); big[c] = o
        G = G.reshape(256, 256); n = [256, 64, 80][w]; im = big[G[:n, :n]].transpose(0, 2, 1, 3, 4).reshape(n * 16, n * 16, 3); z = [3, 10, 8][w]; Image.fromarray(im).resize((n * z, n * z), Image.BOX).quantize(128).save(os.path.join(out, "world%d.png" % w), optimize=True)
        D["world"].append({"w": 256, "h": 256, "n": n, "g": b64(lut[G].astype("<u2").tobytes()), "in": []})
    p = off(0x04FD97)
    for L in range(3):
        while d[p] != 0xFF:
            a = d[p]
            if a in names.AREA and L < 2: w = 1 if a in (8, 9, 34) else 2 if a in (21, 22, 28, 48, 84) else 0; D["world"][w]["in"].append([R.w(0x040000 | p + 1 & 0x7FFF | 0x8000) // 2, R.w(0x040000 | p + 3 & 0x7FFF | 0x8000) // 2, a])
            p += 5
        p += 1
    # ---- 町・洞くつ ----
    ST = stairs(R); WP = warps(R); at_st = [v for v in R.b(0x2AFF37, 9)]; at_st = set(at_st[:at_st.index(255)]); maps = {}; pt = {}; T8 = {}
    for a in names.AREA:
        for f in range(80, 80 + SPECIAL[a]) if a in SPECIAL else range(FLOORS[a]):
            if (a, f) in NOMAP: continue
            m = R.map(a, f); maps[a, f] = m; W, H, L, A = m; k = np.nonzero(np.isin(A, list(at_st)).any(0).ravel())[0]; pt[a, f] = [(int(v) % W, int(v) // W) for v in k]
    # 宝：宝箱（1E:EF90 の数，中身 1E:EE4E．地図の中の属性 $84 を左上から数えた順），たんす・つぼ（1F:F5CB），足もと（1E:F08B）
    CH = {}; p = off(0x1EEF90); i = 0; X2 = {}
    while d[p] < 0x80:
        k = (d[p], d[p + 1]); W, H, L, A = maps[k]; c = np.nonzero((A[1] == 0x84).ravel() | (A[0] == 0x84).ravel())[0][:d[p + 2]]
        for v in c: CH.setdefault(k, []).append([int(v) % W - 1 >> 1, int(v) // W - 1 >> 1, i, R.w(0x1EEE4E + 2 * i)]); i += 1
        assert len(c) == d[p + 2]; p += 3
    FL = {}
    for t, base in ((0x1FF5CB, 0x1C * 8), (0x1EF08B, 0x30 * 8)):
        p = off(t)
        while d[p:p + 2] != b"\xff\xff": q = d[p:p + 9]; FL.setdefault((q[0], q[1]), []).append([q[2] >> 1, q[3] >> 1, base + q[7] * 8 + 8 - q[8].bit_length(), q[5] | q[6] << 8]); p += 9
    p = off(0x1EF4DF)      # 場所 80 からの宝箱：場所，階，横，縦，中身 2，印の位置，印
    while d[p] != 0xFF: q = d[p:p + 8]; CH.setdefault((q[0], q[1]), []).append([q[2] >> 1, q[3] >> 1, q[6] * 8 + 8 - q[7].bit_length(), q[4] | q[5] << 8]); p += 8
    p = off(0x2AFF40)      # 決まった所どうしをつなぐ階段：場所，階，横，縦，向き → 場所，階，…（11 バイト）
    while d[p] != 0xFF: q = d[p:p + 11]; X2.setdefault((q[0], q[1]), []).append([q[2] >> 1, q[3] >> 1, q[5], q[6]]); p += 11
    gift = lambda v: ["i", v] if v < 216 else ["m", 0] if v in (0xFFFD, 0xFFFE) else ["n", 0] if v >= 0xD000 else ["g", v - 256]
    D["maps"] = {}; D["area"] = {}; Zt = lambda a, f: list(R.b(0x230000 + R.w(0x23FD6A + 2 * a) + 6 * f, 3))
    Z8 = [[255, 255, v] for v in (0x3D, 0x3D, 0x3E, 0x3E, 255, 0x3D, 0x3E, 0x3E)]      # 23:FDD6 の表から
    for a, (nm, kd, era) in names.AREA.items():
        fs = [f for q, f in maps if q == a]; D["area"][a] = [nm, kd, len(fs), era]; ent = [f for f in fs if any(w[6] == 0xFF for w in WP.get((a, f), []))] or fs[:1]; dep = {f: 0 for f in ent}; todo = list(ent); go = {}
        for f in fs:
            s = []; W, H = maps[a, f][:2]
            for (x, y), e in zip(pt[a, f], ST.get((a, f), [])):
                if e and e[0] in names.AREA: s.append([x - 1 >> 1, y - 1 >> 1, e[0], e[1]])
            for w in WP.get((a, f), []):
                if w[6] == 0xFF or w[6] in names.AREA: s.append([min(w[0] + w[2], 2 * W - 1) >> 2, min(w[1] + w[3], 2 * H - 1) >> 2, -1 if w[6] == 0xFF else w[6], w[7]])
            go[f] = s + [e for e in X2.get((a, f), []) if e[2] in names.AREA]
        for f in todo:
            for e in go.get(f, []):
                if e[2] == a and e[3] not in dep: dep[e[3]] = dep[f] + 1; todo.append(e[3])
        for f in fs:
            W, H, L, A = maps[a, f]; Pn = R.pal(a, f); key = Pn.tobytes(); w2, h2 = W // 2, H // 2; Q = np.zeros((h2, w2), int); C = L[:, :h2 * 2, :w2 * 2]
            code = C.transpose(1, 2, 0).reshape(h2, 2, w2, 2, 2).transpose(0, 2, 1, 3, 4).reshape(h2 * w2, 8); u, inv = np.unique(code, axis=0, return_inverse=True); ids = []
            for e in u:
                kk = (key, e.tobytes())
                if kk not in T8: T8[kk] = cell(R.draw((2, 2, e.reshape(2, 2, 2).transpose(2, 0, 1), None), Pn))
                ids.append(T8[kk])
            Q = np.array(ids)[inv.ravel()]; D["maps"]["%d.%d" % (a, f)] = {"w": w2, "h": h2, "g": b64(Q.astype("<u2").tobytes()), "d": dep.get(f, f), "z": Z8[f - 80] if a == 81 else [255, 0x28, 0x28] if (a, f) == (83, 82) else [255, 0x27, 0x27] if (a, f) == (83, 80) else [255, 255, 0x4B] if (a, f) == (84, 80) else [255, 255, 0x4E] if (a, f) == (84, 82) else [255] * 3 if a > 79 else Zt(a, f), "st": go[f], "ch": [c[:3] + gift(c[3]) for c in CH.get((a, f), [])], "fl": [c[:3] + gift(c[3]) for c in FL.get((a, f), [])]}
    # 出る敵の組（23:96F3．22 バイト：+0 組のレベル，+1〜 重さ，+12〜 敵 10）と，地上の区画（16 マスごと，横 17）
    D["zone"] = []
    for z in range(0x55):
        q = R.b(0x2396F3 + 22 * z, 22); o = []
        for j in range(10):
            if q[1 + j] & 7 and q[12 + j] not in o: o.append(q[12 + j])
        if q[11] & 7: o += [v for v in R.b(0x23B04B + 6 * (q[11] >> 3), 3) if v < 236 and v not in o]
        D["zone"].append(o)
    D["wz"] = [list(R.b(v, 17 * h)) for v, h in ((0x23F1FC, 7), (0x23F273, 17), (0x23F394, 17), (0x23F4B5, 5), (0x23F50A, 4))]
    n = len(pics); C = np.zeros(((n + 127) // 128 * 16, 2048, 3), np.uint8)
    for i, q in enumerate(pics): y, x = divmod(i, 128); C[y * 16:y * 16 + 16, x * 16:x * 16 + 16] = q
    Image.fromarray(C).quantize(256, dither=Image.Dither.NONE).save(os.path.join(out, "cells.png"), optimize=True)
    D["rura"] = list(R.b(0x2585D5, 16)); print("マス %d 種，地図 %d 枚，敵 %d 体，宝 %d" % (n, len(D["maps"]), sum(1 for m in M if m), sum(len(m["ch"]) + len(m["fl"]) for m in D["maps"].values())))
    open(os.path.join(out, "data.js"), "w", encoding="utf-8").write("window.DQ=" + json.dumps(D, ensure_ascii=False, separators=(",", ":"), default=int) + ";\n")
