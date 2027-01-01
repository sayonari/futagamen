"""魔界塔士Sa・Ga の素材．どれも使う人の ROM から作る（dist/ にだけ置く．取り出しは saga1rom.py）
  assets/data.js … 地図の命令の列，出入口・宝箱，出る敵，敵・わざ・肉の変身の表
  assets/cells.png … マスの絵 16 組×32（色つき）／ art.png，art.js … 敵と歩く姿／ font.png … ゲームの字"""
import base64, json, os, sys, unicodedata
sys.path.insert(0, os.path.dirname(os.path.realpath(__file__)))
import numpy as np
from PIL import Image
import saga1rom as R, saga1names as names
b64 = lambda b: base64.b64encode(bytes(b)).decode()
hx = lambda s: [tuple(int(c[i:i + 2], 16) for i in (0, 2, 4)) for c in s.split()]
def tl(b): a = np.frombuffer(bytes(b), np.uint8).reshape(-1, 8, 2); return np.unpackbits(a[:, :, 0, None], axis=2) | np.unpackbits(a[:, :, 1, None], axis=2) << 1
def join(q, w, h): return q[:w * h].reshape(h, w, 8, 8).transpose(0, 2, 1, 3).reshape(h * 8, w * 8)
def outside(m):
    """まわりとつながった所（m が真のマス）"""
    h, w = m.shape; z = np.ones((h + 2, w + 2), bool); z[1:-1, 1:-1] = m; o = np.zeros_like(z); st = [(0, 0)]; o[0, 0] = True
    while st:
        y, x = st.pop()
        for p in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if 0 <= p[0] < h + 2 and 0 <= p[1] < w + 2 and z[p] and not o[p]: o[p] = True; st.append(p)
    return o[1:-1, 1:-1]
# 材質 → 色番号 0〜3 の色
TONE = {k: np.array(hx(v), np.uint8) for k, v in {"g": "e4f4a8 a4d468 58a048 1c4420", "f": "e0f0b8 74bc60 2c8040 0c3420", "w": "d8f4ff 88ccf4 3c88d8 143c88", "s": "fff2cc ecce94 b8844c 4c2c18", "b": "ffe2b0 d8a460 96602c 38200c", "r": "ffe4d4 f0a07c c0543c 501c14", "y": "fff4b8 f8d058 c08420 482c08", "k": "f4f2f8 c4c4d8 7c7c9c 282840", "l": "ffe8a0 ff9c40 d84020 480c08", "n": "b8b8e8 6c68a8 34306c 100c30", "c": "ffffff dcecfc 98bce8 44649c", "p": "ffe8ec f8b4c4 d06888 481830"}.items()}
# 敵の絵：なかま 6 ひきごとに 1 枚（場所は出た画面と照合）．横，縦，番地（バンク 4）
FAMPIC = [(4, 6, 0x5300), (4, 4, 0x4100), (4, 6, 0x4D00), (4, 4, 0x4000), (4, 6, 0x5180), (4, 6, 0x4A00), (6, 6, 0x6200), (4, 6, 0x4880), (4, 4, 0x4400), (4, 6, 0x5480), (4, 4, 0x4500), (4, 6, 0x4B80), (4, 6, 0x5000), (6, 6, 0x6B00), (6, 6, 0x6440), (4, 4, 0x4200), (4, 6, 0x4E80), (4, 4, 0x4300), (6, 6, 0x5FC0), (4, 6, 0x4700), (4, 6, 0x5600), (4, 4, 0x4600), (6, 6, 0x5D80), (6, 6, 0x68C0), (6, 6, 0x6680)]
MAN = [(4, 6, 0x5780), (4, 6, 0x5A80), (4, 6, 0x5900), (4, 6, 0x5C00), (6, 6, 0x6D40)]
GOD = [(6, 6, 0x6F80), (6, 6, 0x71C0), (6, 8, 0x7400), (6, 8, 0x7700), (8, 6, 0x7D00), (6, 8, 0x7A00)]
PICS = FAMPIC + MAN + GOD
def picof(i):
    if i < 150: return i // 6
    if i < 155: return 25
    if i < 161: return 26
    if i < 167: return 27
    if i < 172: return 28
    if i == 172: return 29
    if i < 189: return -1
    if i < 198: return 30 + (i - 189) % 4 if i < 197 else 33
    return 34 if i == 198 else 35
TINT = [hx(s) for s in ("ffffff f8e088 c87828 40200c", "ffffff a0dcf8 3878c8 102048", "fffff0 a8e078 3c9048 102c18", "ffffff f8b888 b84848 380c18", "ffffff f8c0a8 d04838 400c10", "ffffff e8d0a8 a07048 30180c", "ffffff c0d098 688850 1c2810", "ffffff d8b8f0 7850a8 241040", "ffffff b8e880 508828 142808", "ffffff f8b0c8 c04878 380820", "ffffff f8d890 a88030 302008", "ffffff b0e0c0 388870 0c2828", "ffffff c8b8a8 705850 201418", "ffffff f8c890 c06830 381808", "ffffff e8c078 986030 28140c", "ffffff f8b8d0 a83868 300820", "ffffff e0e0f0 7878a0 181828", "ffffff 98f0b0 28a860 082c20", "ffffff e8a8e0 8c3090 280830", "ffffff 98e8d0 288c88 082830", "ffffff c0d8b0 607858 18201c", "ffffff c0d0ff 6070d0 181848", "ffffff d8d8d0 88887c 202020", "ffffff d8c8a0 886838 281808", "ffffff a0e8a0 288850 08281c", "ffffff f8d0b0 a86048 301018", "ffffff b8d0f8 4860a0 101838", "ffffff e0c0f8 7048a8 200c38", "ffffff d0d8e0 607088 141c2c", "ffffff f0d080 906828 241808", "ffffff b8e0a0 408050 0c2820", "ffffff a0d0f8 2868c0 081848", "ffffff f8f0d0 a89060 302418", "ffffff ffc070 e04820 480808", "ffffff f0b070 a03838 280810", "ffffff fff0b0 d8a040 583008")]


def build(g, theme, rom):
    r = R.Rom(rom); out = os.path.join(theme, "assets"); D = {}; H = [r.room(i) for i in range(0xC7)]; L = []; C = [r.cells(k) for k in range(16)]
    for i, h in enumerate(H):
        G = r.grid(h["map"])[:62]; n = r.last - h["map"]; A = r.attr(h["col"]); ex = []; seen = {}; own = (0x4A, 0x46) if i in (0x46, 0xBE) else ()
        for y in range(62):
            for x in range(64):
                v = int(G[y, x])
                if v > 31: continue
                e, d = A[v]; k = e & 15; q = None
                if k == 13 and e & 0x80 and not e & 0x60 and h["scr"] + d < 0x200: q = r.exit(h["scr"] + d)
                elif k in (5, 6): q = r.exit(d + 256 * (k == 6))
                if q and 0 < q[0] < 0xC7 and q[1] < 64 and q[2] < 62 and not (q == (0x36, 51, 13) and not 0x35 <= i <= 0x38 and i not in (7, 8)): seen.setdefault(q, []).append((x, y))
        for q, v in seen.items():
            if len(v) > 24 or q[0] == 0x99 and i < 0x30 or (i, q[0]) == (0x51, 0x7A): continue      # 階段の絵の足場と絵だけの所（動かして，移らないと分かった物）
            a = v[0]; ex.append([a[0], a[1], q[0], q[1], q[2]])
            if len(v) > 1 and max(abs(v[-1][0] - a[0]), abs(v[-1][1] - a[1])) > 6: ex.append([v[-1][0], v[-1][1], q[0], q[1], q[2]])
        w, nm = names.P.get(i, (0, "とう")); ob = r.objs(h)
        L.append({"w": w, "n": nm, "s": h["set"], "m": b64(r.b(3, h["map"], n)), "z": [z for z in h["z"] if z < 141], "ex": ex, "ch": [[o[1], o[2], o[3], o[5]] for o in ob if o[0] == "box"]})
    # 町の外は 1 枚の端が全部出口なので，よび名だけ．階段の部屋と扉の向こうに「何かい」を付ける
    for i, m in enumerate(L):
        if 0x30 <= i <= 0x45: f = sorted({e[2] for e in m["ex"] if 0 < e[2] < 24}); m["f"] = [f[0], f[-1]] if f else [1, 1]
    for i, m in enumerate(L):
        if m["w"] == 5: f = [e[2] for e in m["ex"] if 0 < e[2] < 24] + [j for j in range(1, 24) if any(e[2] == i for e in L[j]["ex"])]; m["f"] = [min(f)] * 2 if f else None
    D["dark"] = [[i for i in range(32) if (C[k][i] == 3).all()] for k in range(16)]      # まっ黒なマス（部屋と部屋のすき間）
    D["maps"] = L; D["worlds"] = names.WORLD
    # 部屋の出る敵：$22B9 の境目で 7 組から 1 組，その組の数の幅から平均を出して「どれだけ見かけるか」にする
    T = r.b(0, 0x22C9 if g.get("tag") == "v10" else 0x22B9, 6) + b"\0"; Z = []
    for z in range(141):
        o = {}; hi = 256
        for k, t in enumerate(r.zone(z)[1]):
            p = hi - T[k]; hi = T[k]
            for a, lo, up in r.team(t)[0]:
                if a < 200 and up: o[a] = o.get(a, 0) + p * (1 if lo else up / (up + 1))
        Z.append(sorted(([a, max(1, round(v / 2.56))] for a, v in o.items()), key=lambda q: -q[1]))
    D["zone"] = Z; M = r.monnames(); D["mon"] = []
    for i in range(200):
        q = r.mon(i); n = (q["f"] >> 3 & 7) + 1; D["mon"].append([M[i], q["hp"], q["st"], [v for v in r.b(6, q["sk"], n) if v != 255], picof(i), r.b(2, 0x7438 + i, 1)[0] >> 4])
    D["item"] = r.items(); D["use"] = r.uses(); D["meat"] = b64(r.meat(a, m) for a in range(150) for m in range(200)); D["lv"] = b64(r.b(2, 0x7438 + i, 1)[0] & 15 for i in range(200))
    # マスの絵（16 組×32）
    S = np.zeros((256, 512, 3), np.uint8)
    for k in range(16):
        for i in range(32): S[k * 16:k * 16 + 16, i * 16:i * 16 + 16] = TONE[names.MAT[k][i]][C[k][i]]
    Image.fromarray(S).save(os.path.join(out, "cells.png"), optimize=True)
    pos = []; art = {}; X = Y = Hh = 0
    def put(name, im):
        nonlocal X, Y, Hh
        h, w = im.shape[:2]
        if X + w > 512: X = 0; Y += Hh + 1; Hh = 0
        pos.append((X, Y, im)); art[name] = [X, Y, w, h]; X += w + 1; Hh = max(Hh, h)
    for k, (w, h, a) in enumerate(PICS):
        im = join(tl(r.b(4, a, w * h * 16)), w, h); T3 = np.array(TINT[k], np.uint8); put("m%d" % k, np.dstack([T3[im], np.uint8(~outside(im == 0)) * 255]))
    WC = ["f8d8b0 d86038", "f8d8b0 e05890", "f8d8b0 6858c0", "f8d8b0 b048b8", "ffffff 88a8d8", "f0c090 a86030", "c8e890 48a048", "f0b0f0 9048b0", "f8e0a0 c08820", "f8c0a0 c85030", "f8b0d0 c04880", "e8c090 906030", "f8e070 d08820", "f8d8b0 5078b0", "a8e0f8 3080c0", "f0d0a0 807060"]
    for k in range(16):
        a, b = hx(WC[k]); T3 = np.array([(255, 255, 255), a, b, (32, 20, 40)], np.uint8); q = tl(r.b(1, 0x6000 + 256 * k, 256))
        for f in range(4): im = join(q[f * 4:f * 4 + 4], 2, 2); put("s%d%d" % (k, f), np.dstack([T3[im], np.uint8(~outside(im == 0)) * 255]))
    S = np.zeros((Y + Hh, 512, 4), np.uint8)
    for x, y, im in pos: S[y:y + im.shape[0], x:x + im.shape[1]] = im
    Image.fromarray(S).save(os.path.join(out, "art.png"), optimize=True); open(os.path.join(out, "art.js"), "w").write("window.ART=" + json.dumps(art, separators=(",", ":")) + ";")
    # 字：濁点つきは合成して並べる
    F = np.unpackbits(np.frombuffer(r.b(3, 0x7100, 0x3B8), np.uint8)).reshape(-1, 8, 8); cells = []; chars = []
    for v in range(0x80, 0xF7): cells.append(F[v - 0x80] > 0); chars.append(R.CH.get(v, "　"))
    ink = {c: cells[i] for i, c in enumerate(chars)}
    for ch, base in list(ink.items()):
        for m, c in (("゛", "゙"), ("゜", "゚")):
            n = unicodedata.normalize("NFC", ch + c)
            if len(n) == 1 and n != ch and ink[m].any():
                q = ink[m]; ys, xs = np.nonzero(q); a = base.copy(); hh, ww = ys.max() - ys.min() + 1, xs.max() - xs.min() + 1; a[0:hh, 8 - ww:8] = q[ys.min():ys.max() + 1, xs.min():xs.max() + 1]; cells.append(a); chars.append(n)
    for a, b in (("へ", "ヘ"), ("べ", "ベ"), ("ぺ", "ペ")): cells.append(cells[chars.index(a)]); chars.append(b)
    n = len(cells); a = np.zeros(((n + 15) // 16 * 8, 128, 4), np.uint8)
    for i, c in enumerate(cells): y, x = divmod(i, 16); a[y * 8:y * 8 + 8, x * 8:x * 8 + 8][c] = 255
    Image.fromarray(a).save(os.path.join(out, "font.png"), optimize=True); D["font"] = ["".join(chars[i:i + 16]) for i in range(0, n, 16)]; D["ch"] = {str(k): v for k, v in R.CH.items()}
    open(os.path.join(out, "data.js"), "w", encoding="utf-8").write("window.SG=" + json.dumps(D, ensure_ascii=False, separators=(",", ":"), default=int) + ";\n"); print("場所 %d，敵の絵 %d" % (len(L), len(PICS)))
