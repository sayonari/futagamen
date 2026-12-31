"""Sa・Ga2 秘宝伝説の素材．どれも手元の ROM から作る（dist/ にだけ置く．取り出しは saga2rom.py）
  assets/data.js … 場所の見出しと並びの命令，敵・技・変身の表，出る組
  assets/cells.png … マスの絵（16×16，色番号 0〜3 をそのまま灰色で．色は app.js が付ける）
  assets/art.png，art.js … 敵 60 種と，歩く姿・宝箱
  assets/font.png … ゲームの字"""
import base64, json, os, sys, unicodedata
sys.path.insert(0, os.path.dirname(os.path.realpath(__file__)))
import numpy as np
from PIL import Image
import saga2rom as R, saga2names as names
b64 = lambda b: base64.b64encode(bytes(b)).decode()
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
SIZE = [(4, 4, 6, 0x4000), (4, 6, 6, 0x4700), (6, 6, 5, 0x4000), (6, 8, 6, 0x5F00), (8, 6, 6, 0x5900), (8, 8, 6, 0x7100), (14, 8, 6, 0x7900), (4, 4, 5, 0x7F00), (6, 6, 5, 0x6400)]
TINT = [((255, 255, 255), (214, 222, 240), (92, 108, 156), (20, 22, 44)), ((255, 252, 240), (240, 206, 150), (176, 92, 60), (44, 18, 16)), ((250, 255, 240), (184, 220, 140), (70, 130, 84), (14, 34, 30)), ((244, 250, 255), (158, 204, 240), (60, 104, 180), (14, 22, 54)), ((255, 246, 252), (232, 176, 214), (142, 72, 140), (38, 14, 44)), ((255, 252, 224), (244, 214, 104), (168, 112, 36), (40, 22, 8))]
KIND = [5, 1, 2, 1, 2, 5, 3, 0, 5, 4, 0, 2]      # 魔物の大きな仲間 12 とおり → 色


def build(g, theme, rom):
    r = R.Rom(rom); out = os.path.join(theme, "assets"); D = {}; hd = r.heads(); ps = sorted(p for p in hd if p); ix = {p: i for i, p in enumerate(ps)}
    ex = [p for p in sorted(names.EXTRA) if p not in ix]
    for p in ex: ix[p] = len(ix)
    L = []
    def dest(v):
        h = v >> 8
        if h in (5, 6):
            i = (h - 5) << 8 | v & 255; w = r.warp(i); return [ix.get(w[0], -1), w[1], w[2]] if i != 0x1FF and w[0] else 0
        if h == 14: q = r.b(7, 0x6F80 + 4 * (v & 255), 4); return [ix.get(q[0] | q[1] << 8, -1), q[2] & 63, q[3] & 63]
        return 0
    for p in ps + ex:
        h = r.head(p); w, n = names.place(ix[p]) if p in hd else names.EXTRA[p]; bank, a = (9, h["map"]) if h["map"] & 0x4000 else (8, h["map"] + 0x4000); r.grid(h["map"], [15] * 16); r.grid(h["map"])
        ch = {}
        for o in h["ob"]:
            if o[0] == 0x80 and o[5] & 15 in (9, 10, 11): ch[o[1]] = [o[2] & 63, o[3] & 63, o[4], (o[5] & 15) - 9]
        L.append({"p": p, "w": w, "n": n, "s": h["set"], "k": h["anim"], "z": h.get("zone", -1), "m": b64(r.b(bank, a, r.maplen(h["map"]))), "ev": [dest(v) for v in h["ev"]], "ch": [[c] + v for c, v in ch.items()]})
    D["maps"] = L; D["worlds"] = names.WORLD; D["ring"] = [0] + [b64(r.b(0, a, 40)[:list(r.b(0, a, 40)).index(255)]) for a in [r.w(0, 0x2670 + 2 * i) for i in range(7)]]
    # マスの絵
    C = np.zeros((16 * 16, 256), np.uint8)
    for i in range(256): a = join(tl(r.b(2, 0x4000 + 64 * i, 64)), 2, 2) if 1 else 0; y, x = divmod(i, 16); C[y * 16:y * 16 + 16, x * 16:x * 16 + 16] = a
    Image.fromarray(C * 80).save(os.path.join(out, "cells.png"), optimize=True)
    mat = ["k"] * 256
    for k, s in names.MAT.items():
        for v in names._m(s): mat[v] = k
    D["mat"] = "".join(mat); D["setmat"] = names.SETMAT; D["out"] = names.OUT; D["sets"] = [b64(r.b(7, 0x7800 + 32 * s, 32)) for s in range(64)]; D["prop"] = [b64(r.b(7, 0x7000 + 32 * s, 32)) for s in range(64)]
    # 敵・技・変身
    M = r.monnames(); D["mon"] = [[M[i], (lambda m: [m["hp"]] + m["st"])(r.mon(i)), r.mon(i)["sk"], r.b(13, 0x6400 + i, 1)[0], r.b(13, 0x6B70 + i, 1)[0]] for i in range(255)]
    D["item"] = r.items(); D["use"] = b64(r.b(12, 0x7E80, 256)); D["cls"] = b64(r.b(12, 0x7800, 256)); D["fam"] = b64(r.b(12, 0x7900, 576)); D["lv"] = b64(r.b(12, 0x7D50, 256)); D["zone"] = [r.zone(z) for z in range(136)]; D["rate"] = b64(r.b(13, 0x6560, 8)); D["magi"] = names.MAGI
    # 絵
    pos = []; art = {}; X = Y = H = 0
    def put(name, im):
        nonlocal X, Y, H
        h, w = im.shape[:2]
        if X + w > 512: X = 0; Y += H + 1; H = 0
        pos.append((X, Y, im)); art[name] = [X, Y, w, h]; X += w + 1; H = max(H, h)
    seen = {}
    for i in range(256):
        v = r.b(13, 0x6400 + i, 1)[0]
        if v in seen: continue
        seen[v] = i; w, h, b, a = SIZE[v >> 4]; im = join(tl(r.b(b, a + (v & 15) * w * h * 16, w * h * 16)), w, h); c = r.b(12, 0x7800 + i, 1)[0] >> 4; T = np.array(TINT[KIND[c]] if c < 12 and i < 180 else TINT[v * 5 % 6], np.uint8)[[2, 0, 1, 3]]
        put("m%02x" % v, np.dstack([T[im], np.uint8(~outside(im == 1)) * 255]))
    cols = [TINT[1], TINT[4], TINT[5], TINT[2], TINT[0], TINT[1], TINT[1], TINT[2], TINT[5], TINT[0], TINT[1], TINT[3], TINT[2], TINT[4], TINT[1]]
    for k in range(0x31):
        q = tl(r.b(3, 0x4000 + 256 * k, 256)); T = np.array(cols[k % 15], np.uint8)[[2, 0, 1, 3]]
        for f in (0, 1):      # 前を向いた2コマ（2コマ目は右下と左下を入れかえた歩き）
            a = join(q[f * 4:f * 4 + 4], 2, 2); put("s%02x%d" % (k, f), np.dstack([T[a], np.uint8(a > 0) * 255]))
    S = np.zeros((Y + H, 512, 4), np.uint8)
    for x, y, im in pos: S[y:y + im.shape[0], x:x + im.shape[1]] = im
    Image.fromarray(S).save(os.path.join(out, "art.png"), optimize=True); open(os.path.join(out, "art.js"), "w").write("window.ART=" + json.dumps(art, separators=(",", ":")) + ";")
    # 字：濁点つきは合成して並べる
    F = tl(r.b(4, 0x4800, 0x800)); rows = []; cells = []; chars = []
    for v in range(0x80, 0xF7): cells.append(F[v - 0x80] == 3); chars.append(R.CH[v])
    ink = {c: cells[i] for i, c in enumerate(chars)}
    for ch, base in list(ink.items()):
        for m, c in (("゛", "゙"), ("゜", "゚")):
            n = unicodedata.normalize("NFC", ch + c)
            if len(n) == 1 and n != ch:
                q = ink[m]; ys, xs = np.nonzero(q); a = base.copy(); hh, ww = ys.max() - ys.min() + 1, xs.max() - xs.min() + 1; a[0:hh, 8 - ww:8] = q[ys.min():ys.max() + 1, xs.min():xs.max() + 1]; cells.append(a); chars.append(n)
    for a, b in (("へ", "ヘ"), ("べ", "ベ"), ("ぺ", "ペ")): cells.append(cells[chars.index(a)]); chars.append(b)
    n = len(cells); a = np.zeros(((n + 15) // 16 * 8, 128, 4), np.uint8)
    for i, c in enumerate(cells): y, x = divmod(i, 16); a[y * 8:y * 8 + 8, x * 8:x * 8 + 8][c] = 255
    Image.fromarray(a).save(os.path.join(out, "font.png"), optimize=True); D["font"] = ["".join(chars[i:i + 16]) for i in range(0, n, 16)]
    open(os.path.join(out, "data.js"), "w", encoding="utf-8").write("window.SG=" + json.dumps(D, ensure_ascii=False, separators=(",", ":"), default=int) + ";\n")
    print("場所 %d，敵の絵 %d" % (len(L), len(seen)))
