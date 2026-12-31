"""アルルの冒険の素材．どれも手元の ROM から作る（dist/ にだけ置く）．
  assets/map<k>.png … 8×8 部屋（1部屋 160×128）の全体図 11 枚を半分の大きさで
  assets/mons.png   … もんすたあの絵 256 体と人 55 人（40×40 を 16 列）
  assets/data.js    … 部屋の名前・出入り口・もんすたあ・とくぎの表
ROM の表（バンク:番地）：部屋 11:5F25，色 11:5F6D，マスの絵 11:5FB5 と 11:6045，マスの色 11:5FFD と 11:6165，出入り口 11:6285，名前 12:6E30 と 12:7430，もんすたあ 0D:4000，とくぎ 0F:4000，説明 3C:4000，絵 31:4000〜 と 3E:4000〜，字 30:5120"""
import json, os, unicodedata
import numpy as np
from PIL import Image
from retro import tiles, rgb555

S = "あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをんぁぃぅぇぉゃゅょっアイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲンァィゥェォャュョッABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!?・0123456789"
CH = {6 + i: c for i, c in enumerate(S)}; CH.update({0xC2: "ー", 0xC3: "～", 0xC4: "…", 0xC6: " ", 0xC7: ":", 0xC8: "/", 0xFE: "゙", 0xFF: "゚"})
dec = lambda b: unicodedata.normalize("NFC", "".join(CH.get(x, "") for x in b)).strip()
# 同じ部屋の並びを，色と絵を替えて使い分けている地図の組．はじめの地図の番号で呼ぶ
SHEETS = [(0, 1, 2, 3), (4, 5, 6, 9), (7,), (8,), (10, 11), (12, 13), (14, 15), (16,), (17,), (18,), (19,)]


class Rom:
    def __init__(s, b): s.b = b
    def at(s, bank, a): return bank * 0x4000 + (a & 0x3FFF)
    def p3(s, bank, a): q = s.at(bank, a); return s.at(s.b[q + 2], s.b[q] | s.b[q + 1] << 8)
    def room(s, m, x, y): q = s.p3(0x11, 0x5F25 + m * 3) + 1 + (y * 8 + x) * 82; return s.b[q:q + 82]
    def render(s, m, x, y):
        b, r = s.b, s.room(m, x, y); q = s.p3(0x11, 0x5F6D + m * 3); pal = rgb555(b[q:q + 40]).reshape(5, 4, 3); k = m * 4 + (r[0] & 3); im = np.zeros((128, 160, 3), np.uint8)
        g = [tiles(b[p:p + 0x400], 2) for p in (s.p3(0x11, 0x5FB5 + m * 3), s.p3(0x11, 0x6045 + k * 3))]; a = [s.p3(0x11, 0x5FFD + m * 3), s.p3(0x11, 0x6165 + k * 3)]
        for i in range(80):
            c = r[2 + i] & 31; w = c >> 4; c &= 15
            for j in range(4):
                at = b[a[w] + c * 4 + j]; t = g[w][c * 4 + j]
                if at & 32: t = t[:, ::-1]
                if at & 64: t = t[::-1]
                yy, xx = i // 10 * 16 + (j >> 1) * 8, i % 10 * 16 + (j & 1) * 8; im[yy:yy + 8, xx:xx + 8] = pal[max(0, min((at & 7) - 1, 4))][t]
        return im
    def warps(s):
        o = {}
        for m in range(20):
            q = s.at(0x11, 0x6285 + m * 2); p = s.at(0x11, s.b[q] | s.b[q + 1] << 8)
            while s.b[p] != 255:
                e = tuple(s.b[p:p + 8]); o.setdefault(e[:4], e[4:]); o.setdefault(e[4:], e[:4]); p += 8
        return o
    def names(s):
        q = [s.p3(0x12, 0x7430 + i * 3) for i in range(74)]; return [dec(s.b[q[i]:max(q[i], min(q[i + 1], q[i] + 14))]) for i in range(73)]


def settle(r, ms):
    """部屋ごとに，どの地図の番号で使われるか．名前の表（地図の番号 × 部屋）で，名前が付いているのが本当に使う物（0 番は「なもなきとち」）"""
    q = r.at(0x12, 0x6E30); lab = {}; im = np.zeros((1024, 1280, 3), np.uint8); two = []
    for i in range(64):
        x, y = i & 7, i >> 3; o = [m for m in ms if r.b[q + m * 64 + i]]
        if len(o) > 1: two.append((x, y, o))
        if not o: continue
        lab[(x, y)] = o[0]; im[y * 128:y * 128 + 128, x * 160:x * 160 + 160] = r.render(o[0], x, y)
    if two: print("  2つの地図で使う部屋：", two)
    return lab, im


def build(g, theme, rom):
    r = Rom(rom); out = os.path.join(theme, "assets"); W = r.warps(); D = {"sheet": [0] * 20, "who": [], "names": r.names()}
    for k, ms in enumerate(SHEETS):
        lab, im = settle(r, ms); Image.fromarray(im).quantize(64).save(os.path.join(out, "map%d.png" % k), optimize=True)
        for m in ms: D["sheet"][m] = k
        D["who"].append([lab.get((i & 7, i >> 3), -1) for i in range(64)])
    b = r.b; q = r.at(0x12, 0x6E30); D["room"] = [list(b[q + m * 64:q + m * 64 + 64]) for m in range(20)]; D["warp"] = [list(a) + list(c) for a, c in sorted(W.items())]
    q = r.at(0x0D, 0x4000); u = lambda p: b[p] | b[p + 1] << 8; D["mons"] = []
    for i in range(323):
        p = q + i * 64; n = dec(b[p:p + 16])
        if not n or not 0 < b[p + 16] < 100: D["mons"].append(0); continue
        D["mons"].append([n, b[p + 16], u(p + 17), u(p + 19), list(b[p + 21:p + 25]), list(b[p + 29:p + 37]), [u(p + 37 + j * 2) for j in range(6) if u(p + 37 + j * 2) != 0xFFFF]])
    q = r.at(0x0F, 0x4000); D["skill"] = [[dec(b[q + i * 32:q + i * 32 + 16]), b[q + i * 32 + 16], b[q + i * 32 + 19]] for i in range(0xAC)]
    # 絵：幅，高さ，4 色，8×8 の絵が並ぶ．バンクの終わりに入りきらない分は次のバンクの頭から
    s = np.zeros((20 * 40, 16 * 40, 4), np.uint8); bk, p, i = 0x31, 0, 0
    while i < 256:
        c = bk * 0x4000 + p; w, h = b[c], b[c + 1]
        if p > 0x3FF0 or (w, h) != (5, 5) or p + 410 > 0x4000: bk, p = bk + 1, 0; continue
        pal = rgb555(b[c + 2:c + 10]); t = tiles(b[c + 10:c + 410], 2); a = np.zeros((40, 40), np.uint8)
        for k in range(25): a[k // 5 * 8:k // 5 * 8 + 8, k % 5 * 8:k % 5 * 8 + 8] = t[k]
        q = s[i // 16 * 40:i // 16 * 40 + 40, i % 16 * 40:i % 16 * 40 + 40]; q[..., :3] = pal[a]; q[..., 3] = outside(a) * 255; p += 410; i += 1
    # 人の絵（表の 268 番から 55 人）：4 色，8×8 の絵 16 枚．はじめの 8 枚が立ち姿．大きい物は 16 枚で 1 つ
    D["face"] = {}
    for k in range(55):
        c = 0x3E * 0x4000 + k * 264; big = k in (5, 19, 54); pal = rgb555(b[c:c + 8]); t = tiles(b[c + 8:c + 264], 2); a = np.zeros((40, 40), np.uint8)
        for j in range(16 if big else 8): y, x = 4 + j % 8 // 2 * 8, (4 if big else 12) + (j // 8 * 2 + j % 2) * 8; a[y:y + 8, x:x + 8] = t[j]
        i = 256 + k; q = s[i // 16 * 40:i // 16 * 40 + 40, i % 16 * 40:i % 16 * 40 + 40]; q[..., :3] = pal[a]; q[..., 3] = outside(a) * 255; D["face"].setdefault(D["mons"][268 + k][0], i) if D["mons"][268 + k] else None
    Image.fromarray(s).save(os.path.join(out, "mons.png"), optimize=True)
    open(os.path.join(out, "data.js"), "w", encoding="utf-8").write("window.AR = " + json.dumps(D, ensure_ascii=False, separators=(",", ":"), default=int) + ";\n")


def outside(a):
    """まわりとつながった地の色（0 番）を抜いた，見える所の印"""
    h, w = a.shape; seen = np.zeros((h + 2, w + 2), bool); m = np.ones((h + 2, w + 2), bool); m[1:-1, 1:-1] = a == 0; st = [(0, 0)]; seen[0, 0] = True
    while st:
        y, x = st.pop()
        for p in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if 0 <= p[0] < h + 2 and 0 <= p[1] < w + 2 and m[p] and not seen[p]: seen[p] = True; st.append(p)
    return ~seen[1:-1, 1:-1]
