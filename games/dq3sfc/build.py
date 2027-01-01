"""ドラゴンクエストIII（SFC）の素材．どれも手元の ROM から作る（dist/ にだけ置く）．表の読み方は dq3.py，番地の説明は NOTES.md
  assets/data.js（地図・移動・宝・敵・道具・呪文・性格・職業），cells.png（16×16 のマスの絵），world0〜1.png（世界地図の縮図），art.png・art.js（敵と人の姿），font.png"""
import base64, json, os, sys, unicodedata
HERE = os.path.dirname(os.path.realpath(__file__)); sys.path.insert(0, HERE)
import numpy as np
from PIL import Image
import dq3, names
from dq3 import rgb

b64 = lambda b: base64.b64encode(bytes(b)).decode()
m1 = lambda R, T, i: R.b(T)[0] << 16 | R.w(T + 1 + 2 * i)      # 頭に銀行，あとに番地 2 バイトが並ぶ表
WARP = {0: (0xC84CA2, 6), 1: (0xC856AA, 7), 2: (0xC85A62, 7)}


class Cells:
    """同じ 16×16 の絵を1つにまとめる"""
    def __init__(s): s.u = {}; s.pics = []
    def add(s, im):
        k = im.tobytes()
        if k not in s.u: s.u[k] = len(s.pics); s.pics.append(im)
        return s.u[k]


def metapics(R, st, P):
    """マスの組 st を，色 P で描く → [マス, 16, 16, 4]"""
    ts, M = R.metas(st); T = R.tileset(ts); o = np.zeros((len(M), 16, 16, 4), np.uint8)
    for j in range(4):
        v = M[:, j]; t = v & 0x3FF; ok = t < len(T); q = T[np.where(ok, t, 0)]; q = np.where((v & 0x4000 > 0)[:, None, None], q[:, :, ::-1], q); q = np.where((v & 0x8000 > 0)[:, None, None], q[:, ::-1], q)
        y, x = (j >> 1) * 8, (j & 1) * 8; o[:, y:y + 8, x:x + 8, :3] = P[(v >> 10 & 7)[:, None, None], q]; o[:, y:y + 8, x:x + 8, 3] = (q > 0) * 255 * ok[:, None, None]
    return o


def compose(R, o, C, board=()):
    """地図1枚 → (左端, 上端（16 ドット単位）, マスの番号の配列)．board＝すごろくのマス [(横, 縦（8 ドット単位）, 手前の並び, 奥の並び)]"""
    P = R.palset(o["pal"]); L = [(q, R.layout(q[1])) for q in o["lay"] if q[0] == "D"]; X0 = min(q[2] + l[2] for q, l in L); Y0 = min(q[3] + l[3] for q, l in L); X1 = max(q[2] + l[2] + l[0] for q, l in L); Y1 = max(q[3] + l[3] + l[1] for q, l in L)
    S = []; pics = []
    for q, l in sorted(L, key=lambda e: -e[0][4]):
        mp = metapics(R, l[4], P); ix = l[5] & 0x3FF; ix = np.where(ix < len(mp), ix, 0); a = np.zeros((Y1 - Y0, X1 - X0), int) - 1; y, x = q[3] + l[3] - Y0, q[2] + l[2] - X0; a[y:y + l[1], x:x + l[0]] = ix; S.append(a); pics.append(mp)
        if board:
            a = np.zeros_like(a) - 1; pc = []; got = {}
            for sx, sy, *k in board:
                k = k[q[4]]
                if not k: continue
                if k not in got: w, h, _, _, st, v = R.layout(k); mp = metapics(R, st, P); got[k] = (w, h, len(pc)); pc += [mp[i & 0x3FF] for i in v.ravel()]
                w, h, b = got[k]; x, y = (sx - 1) // 2 - X0, (sy - 1) // 2 - Y0
                if 0 <= x and 0 <= y and y + h <= a.shape[0] and x + w <= a.shape[1]: a[y:y + h, x:x + w] = np.arange(w * h).reshape(h, w) + b
            S.append(a); pics.append(pc)
    S = np.stack(S)
    u, inv = np.unique(S.reshape(len(S), -1).T, axis=0, return_inverse=True); ids = []
    for e in u:
        im = np.zeros((16, 16, 3), np.uint8)
        for n, k in enumerate(e):
            if k >= 0: a = pics[n][k]; m = a[..., 3] > 0; im[m] = a[m][:, :3]
        ids.append(C.add(im))
    return X0, Y0, np.array(ids)[inv.ravel()].reshape(S.shape[1:])


def world(R, k, pal, C):
    """世界地図 k（$C541D8）：64×64 のかたまり，1つ 4×4 マス（$EDA49C から 16 枚の面，1 面 $A3D）"""
    e = R.b(0xC541D8 + 9 * k, 9); s = e[4] | (e[5] & 3) << 8; w, h = e[0], e[1]; L = R.lz(e[6] | e[7] << 8 | e[8] << 16, w * h); base = (R.l(0xC54232 + 4 * s + 1) & 0x3FFFC) >> 2; G = np.zeros((h * 4, w * 4), int)
    for i in range(16): pl = np.frombuffer(R.b(0xEDA49C + 0xA3D * i, 0xA3D), np.uint8).astype(int); G[i >> 2::4, i & 3::4] = pl[base + (L & 0x3FFF)].reshape(h, w)
    mp = metapics(R, R.f(0xC54232, 4, s, 0, 0x3FF), R.palset(pal)); G = np.minimum(G, len(mp) - 1); lut = np.zeros(len(mp), int)
    for c in np.unique(G): im = np.zeros((16, 16, 3), np.uint8); m = mp[c][..., 3] > 0; im[m] = mp[c][m][:, :3]; lut[c] = C.add(im); mp[c][..., :3] = im
    return lut[G], mp[G][..., :3]


def build(g, theme, rom):
    R = dq3.Rom(rom); out = os.path.join(theme, "assets"); D = {}; C = Cells(); N = dq3.names(R, 0xFECFDB, 930); ar = lambda m: R.b(0xC802F4 + m)[0]
    D["items"] = [N[34 + i] for i in range(229)]; D["items"][0] = ""
    D["cls"] = [N[278 + i] for i in range(9)]; D["nature"] = [""] + [N[286 + i] for i in range(1, 47)]
    it = [R.b(m1(R, 0xC41142, i), 19) for i in range(229)]; D["ity"] = [q[3] for q in it]; D["pow"] = [q[4] for q in it]; D["eq"] = [q[6] | (q[7] & 1) << 8 for q in it]
    # 性格の成長（$C426F0．128＝100%．ちから・すばやさ・たいりょく・かしこさ・うん）
    D["grow"] = [0] + [[round(v / 1.28) for v in R.b(m1(R, 0xC426F0, i) + 2, 5)] for i in range(1, 47)]
    # 呪文：人が覚える番号 → 名前（$C41579・$C41732 は [番号, 動作 2 バイト, …]．動作は $C21860 に 29 バイトずつで，頭の 2 バイトが名前）
    act = lambda a: N[R.w(0xC21860 + 29 * a) - 36] if 36 <= R.w(0xC21860 + 29 * a) < 900 else ""; sp = {}
    for T, n in ((0xC41579, 30), (0xC41732, 53)):
        for i in range(n): p = 0xC40000 | R.w(T + 2 * i); sp.setdefault(R.b(p)[0], act(R.w(p + 1)))
    D["sp"] = [sp.get(i, "") for i in range(73)]
    D["learn"] = []; D["exp"] = []; job = []
    for j in range(9):
        a = m1(R, 0xC424A9, j); q = R.b(a, 320); p = q[11] | q[12] << 8 | q[13] << 16; job.append((q[2], q[3])); D["learn"].append([[v & 255, v >> 8] for v in (R.w(p + 2 * i) for i in range(q[14]))]); D["exp"].append([q[15 + 3 * i] | q[16 + 3 * i] << 8 | q[17 + 3 * i] << 16 for i in range(98)])
    # 字の絵（$C55181．1 字 16 バイト，はじめの面だけが字の形）．濁点つきの字はゲームでは 2 マス使うので，右上に点を書き足した 8×8 を作る
    F = np.unpackbits(np.frombuffer(R.b(0xC55181, 16 * 171), np.uint8)[::2][:, None], axis=1).reshape(171, 8, 8); ch = {c: F[i] for i, c in dq3.CHARS.items() if i < 0x91}; ch.update({chr(65 + i): F[0x91 + i] for i in range(26)}); ch.update({"/": F[2], "!": F[0x7F], "?": F[0x7E], ".": F[0x84], "★": F[0x7C]})
    plus = np.zeros((8, 8), np.uint8); plus[3:5, 1:7] = 1; plus[1:7, 3:5] = 1; ch["+"] = plus; cross = np.zeros((8, 8), np.uint8)
    for i in range(6): cross[1 + i, 1 + i] = cross[1 + i, 6 - i] = 1
    ch["×"] = cross
    for c in [c for i, c in dq3.CHARS.items() if 0xC9 <= i < 0xFD]:
        a, *z = unicodedata.normalize("NFD", c); q = ch[a].copy(); q[:3, 5:] = 0
        if z and z[0] == "\u3099": q[:2, 5] = q[:2, 7] = 1
        else: q[:3, 5:] = 1; q[1, 6] = 0
        ch[c] = q
    L = sorted(ch); A = np.zeros(((len(L) + 15) // 16 * 8, 128, 4), np.uint8)
    for i, c in enumerate(L): y, x = divmod(i, 16); A[y * 8:y * 8 + 8, x * 8:x * 8 + 8][ch[c] > 0] = 255
    Image.fromarray(A).save(os.path.join(out, "font.png"), optimize=True); D["font"] = ["".join(L[i:i + 16]) for i in range(0, len(L), 16)]
    # 敵：$C20000 に 37 バイトずつ
    D["mons"] = [0]; art = {}; pos = []; X = Y = H = 0
    def put(name, im, pal):
        nonlocal X, Y, H
        h, w = im.shape; c = np.dstack([pal[im], (im > 0) * 255]).astype(np.uint8)
        if X + w > 768: X = 0; Y += H + 1; H = 0
        pos.append((X, Y, c)); art[name] = [X, Y, w, h]; X += w + 1; H = max(H, h)
    RES = [(30, 0x30), (30, 0xC0), (31, 3), (31, 12), (31, 0x30), (33, 0xC0), (32, 3), (32, 12), (32, 0xC0), (32, 0x30), (33, 12), (33, 3), (33, 0x30)]
    for i in range(1, 160):
        q = R.b(0xC20000 + 37 * i, 37); W = lambda o: q[o] | q[o + 1] << 8; n = W(0) & 0x3FF; nm = N[n - 36] if 360 < n < 530 else ""
        if not nm or "せんたく" in nm or nm in ("けいけんち", "おかね"): D["mons"].append(0); continue
        ac = []
        for k in range(8):
            a = act((W(14 + k) >> k) & 0x1FF)
            if a and a not in ac: ac.append(a)
        low = lambda m: next(s for s in range(8) if m >> s & 1)
        D["mons"].append([nm, W(34) & 0x3FFF, W(6) >> 2 & 0x3FF, W(7) >> 4 & 0x3FF, q[10], W(3), W(5) & 0x3FF, q[12] if q[12] < 229 else 0, q[29] >> 3 & 7, "".join(str((q[o] & m) >> low(m)) for o, m in RES), ac, q[11]])
        im, P = dq3.monpic(R, i); put("m%d" % i, im, P)
    for j, (a, b_) in enumerate(job): put("c%d" % j, *dq3.person(R, a, 4)); put("c%d" % (100 + j), *dq3.person(R, b_, 4))
    P1 = rgb(R.b(0xF6604C, 32)); P2 = rgb(R.b(0xF6606C, 32))
    for nm, k in (("ship", 1), ("bird", 9)): L = dq3.frame(R, dq3.anim(R, k)); put(nm, dq3.join(L), P2 if L[0][3] & 2 else P1)
    # ---- 世界地図 ----
    MP = dq3.Maps(R); MM = {m: MP.run(m) for m in range(30, 353)}; D["world"] = []
    for w, (k, m, a, b_) in enumerate(((1, 52, 0, 256), (6, 53, 48, 208))):
        G, big = world(R, k, MM[m]["pal"], C); big = big[a:b_, a:b_]; n = b_ - a; z = 3 if w == 0 else 5; im = big.transpose(0, 2, 1, 3, 4).reshape(n * 16, n * 16, 3); Image.fromarray(im).resize((n * z, n * z), Image.BOX).quantize(160).save(os.path.join(out, "world%d.png" % w), optimize=True)
        D["world"].append({"w": 256, "h": 256, "o": a, "n": n, "g": b64(G.astype("<u2").tobytes()), "in": []})
    # ---- 町・洞くつ ----
    use = [m for m in MM if m not in names.SKIP and m not in (52, 53) and any(q[0] == "D" for q in MM[m]["lay"])]; fl = {}; cnt = {}
    for m in use: a = ar(m); fl[m] = (a, cnt.get(a, 0)); cnt[a] = cnt.get(a, 0) + 1
    fl[52] = (-1, 0); fl[53] = (-1, 1)
    def dest(t, i):
        """出入り口 (種類, 番号) → [(行き先の地図, 横, 縦)]"""
        if t < 3: T, n = WARP[t]; p = R.f(T, n, i, 4 if t == 0 else 5, 0x3FFC if t == 0 else 0x7FF8); return [(R.f(T, n, p, 0, 0x3FF), R.f(T, n, p, 1, 0x7FC), R.f(T, n, p, 2, 0x0FF8))]
        if t == 3: L = [R.f(0xC85A70, 7, i, 5, 0x3FFC)]
        elif t == 4: L = [R.f(0xC86A84, 12, i, 5, 0x3FFC)]
        else: return []
        return [tuple(R.f(0xC86A9A, 5, d, o, mk) for o, mk in ((0, 0x3FF), (1, 0x7FC), (2, 0xFF8))) for d in L]
    def where(t, i):
        """出入り口の場所（8 ドット単位のまん中）"""
        if t == 0: return R.f(*WARP[0], i, 1, 0x7FC), R.f(*WARP[0], i, 2, 0xFF8)
        if t == 1: return (R.f(*WARP[1], i, 1, 0x7FC) + R.f(*WARP[1], i, 2, 0xFF8)) / 2, R.f(*WARP[1], i, 3, 0x1FF0)
        if t == 2: return R.f(*WARP[2], i, 1, 0x7FC), (R.f(*WARP[2], i, 2, 0xFF8) + R.f(*WARP[2], i, 3, 0x1FF0)) / 2
        T, n = (0xC85A70, 7) if t == 3 else (0xC86A84, 12); return (R.f(T, n, i, 0, 0x1FF0) + R.f(T, n, i, 2, 0x7FC0)) / 2, (R.f(T, n, i, 1, 0x3FE0) + R.f(T, n, i, 3, 0xFF80)) / 2
    ON = [(a, 0xFF) for a in range(0x3540, 0x355A)]; D["maps"] = {}; D["area"] = {}; go = {}; D["num"] = {m: list(v) for m, v in fl.items()}
    for w, m in ((0, 52), (1, 53)):
        for t, i in MM[m]["w"]:
            for d in dest(t, i):
                if d[0] in fl and fl[d[0]][0] >= 0: x, y = where(t, i); D["world"][w]["in"].append([x / 2, y / 2, *fl[d[0]]])
    for m in use:
        o = MM[m]; a, f = fl[m]; bd = []; sq = []
        for n in {v for v in MP.run(m, hs=(0x9893,))["b"]}:      # すごろくの盤 n（$C8F323．54 バイト．+33 から はじめと おわりのマス）．マス（$C8D532．9 バイト）：横，縦，種類，中身
            for i in range(R.w(0xC8F323 + 54 * n + 33), R.w(0xC8F323 + 54 * n + 35) + 1): t = R.w(0xC8D532 + 9 * i + 4); bd.append((R.w(0xC8D532 + 9 * i), R.w(0xC8D532 + 9 * i + 2), R.f(0xC8EECA, 9, t, 0, 0x1FFC), R.f(0xC8EECA, 9, t, 1, 0xFFE0))); sq.append((*bd[-1][:2], t, R.w(0xC8D532 + 9 * i + 6)))
        X0, Y0, G = compose(R, o, C, bd); h, w = G.shape; seen = set(); st = []
        try: alt = MP.run(m, ram=ON)
        except Exception: alt = o
        for t, i in o["w"] + alt["w"]:
            if (t, i) in seen or t > 4: continue
            seen.add((t, i)); x, y = where(t, i); x = x / 2 - X0; y = y / 2 - Y0
            for d in dest(t, i):
                if d[0] in fl and 0 <= x < w and 0 <= y < h: q = [round(x, 1), round(y, 1), *(fl[d[0]] if fl[d[0]][0] >= 0 else (-1, fl[d[0]][1]))]; st += [q] if q not in st else []
        go[a, f] = st; tr = []; done = set()
        for src, cond in ((o, 0), (alt, 1)):
            for t, i in src["t"]:
                if t not in (0, 1, 3) or (t, i) in done: continue
                done.add((t, i)); T, n = {0: (0xC87067, 7), 1: (0xC87C99, 8), 3: (0xC88185, 7)}[t]; x, y = R.f(T, n, i, 0, 0x3FE0) / 2 - X0, R.f(T, n, i, 1, 0x7FC0) / 2 - Y0; kind = R.f(T, n, i, 0, 0x1F)
                v = ["i", R.f(T, n, i, 3, 0x7F80)] if t == 0 else ["g", R.w(T + n * i + 4)] if t == 1 else ["m", 0]
                if v == ["i", 0]: v = ["n", 0]
                if 0 <= x < w and 0 <= y < h: tr.append([x, y, R.w(T + n * i + (6 if t == 1 else 5)), *v, kind, cond])
        for x, y, t, v in sq:      # 宝のマス（種類 54＝品物，55＝ゴールド，56＝まものの箱．中身は宝の表の番号）
            if t in (54, 55, 56): tt = (0, 1, 3)[t - 54]; T, n = {0: (0xC87067, 7), 1: (0xC87C99, 8), 3: (0xC88185, 7)}[tt]; tr.append([(x - 1) / 2 - X0 + 0.5, (y - 1) / 2 - Y0 + 0.5, R.w(T + n * v + (6 if tt == 1 else 5)), *(["i", R.f(T, n, v, 3, 0x7F80)] if tt == 0 else ["g", R.w(T + n * v + 4)] if tt == 1 else ["m", 0]), 50, 0])
        dr = [[R.f(0xC88934, 8, i, 1, 0x3FE) / 2 - X0, R.f(0xC88934, 8, i, 2, 0x7FC) / 2 - Y0, k] for t, i in o["o"] for k in [R.f(0xC88934, 8, i, 4, 0x7F8)] if 2 <= k <= 4]
        D["maps"]["%d.%d" % (a, f)] = {"w": w, "h": h, "x": X0, "y": Y0, "g": b64(G.astype("<u2").tobytes()), "z": o["zone"], "st": st, "tr": tr, "dr": dr}
    for a, n in cnt.items():
        ent = [f for f in range(n) if any(e[2] == -1 for e in go[a, f])] or [0]; dep = {f: 0 for f in ent}; todo = list(ent)
        for f in todo:
            for e in go[a, f]:
                if e[2] == a and e[3] not in dep: dep[e[3]] = dep[f] + 1; todo.append(e[3])
        for f in range(n): D["maps"]["%d.%d" % (a, f)]["d"] = dep.get(f, f)
        nm = names.OWN.get(a) or names.FULL.get(a) or (N[(779 if a > 82 else 778) + a] if a > 11 else ""); D["area"][a] = [nm if "<" not in nm else "すごろくじょう", names.KIND.get(a, "o"), n, 1 if a in names.LOWER else 2 if a in names.BONUS else 0]
    k = 0
    for a in range(86, 91):
        if a in D["area"]: k += 1; D["area"][a][0] = "すごろく場 その%d" % k
    # 出る敵：$C8B605 の組（20 バイト．4〜17 が敵．14 と 17 は夜だけ）と，地上の区画（$C8BDFD．32 単位＝16 マスごと，横 16．0〜 上の世界，16〜 下の世界，64〜 船）
    D["zone"] = []
    for z in range(211 - 1 >> 1):
        q = R.b(m1(R, 0xC8B605, z), 20); V = [v if v < 160 and D["mons"][v] else 0 for v in q[4:18]]; D["zone"].append([list(dict.fromkeys(v for v in V if v)), list(dict.fromkeys(V[k] for k in (10, 13) if V[k] and V[k] not in V[:10] + V[11:13]))])
    D["wz"] = [list(R.b(m1(R, 0xC8BDFD, r), 16)) for r in range(0x60)]
    n = len(C.pics); A = np.zeros(((n + 127) // 128 * 16, 2048, 3), np.uint8)
    for i, q in enumerate(C.pics): y, x = divmod(i, 128); A[y * 16:y * 16 + 16, x * 16:x * 16 + 16] = q
    Image.fromarray(A).save(os.path.join(out, "cells.png"))      # 色が多いので減色しない（雪の地図などの色が変わってしまう）
    Z = np.zeros((Y + H, 768, 4), np.uint8)
    for x, y, c in pos: Z[y:y + c.shape[0], x:x + c.shape[1]] = c
    Image.fromarray(Z).save(os.path.join(out, "art.png"), optimize=True); open(os.path.join(out, "art.js"), "w").write("window.ART=" + json.dumps(art, separators=(",", ":")) + ";")
    print("マス %d 種，地図 %d 枚，敵 %d 体，宝 %d" % (n, len(D["maps"]), sum(1 for m in D["mons"] if m), sum(len(m["tr"]) for m in D["maps"].values())))
    open(os.path.join(out, "data.js"), "w", encoding="utf-8").write("window.DQ=" + json.dumps(D, ensure_ascii=False, separators=(",", ":"), default=int) + ";\n")
