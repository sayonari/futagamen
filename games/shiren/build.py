"""風来のシレンの素材．どれも手元の ROM から作る（dist/ にだけ置く）．表の読み方は shiren.py，番地の説明は NOTES.md
  assets/data.js（道具・敵の名前と表，値段，階ごとの出る敵），art.png・art.js（敵・人・道具の姿）"""
import json, os, sys
HERE = os.path.dirname(os.path.realpath(__file__)); sys.path.insert(0, HERE)
import numpy as np
from PIL import Image
import shiren


def build(g, theme, rom):
    R = shiren.Data(rom); out = os.path.join(theme, "assets"); D = {}; N = 230; w = R.w
    D["items"] = ["" if x.startswith("新規") or x.startswith("-") else x for x in R.items]; D["look"] = R.look; D["cat"] = list(R.b(0xC341BB, N)); D["pow"] = list(R.b(0xC342A3, N)); D["seal"] = [w(0xC30301 + 2 * i) for i in range(40)]
    # 値段：[買う, 売る, 1 ごとの足し分 買う, 売る]（店の計算 C3:3CAD と同じ表）
    P = [0] * N; q = lambda a: [w(a), w(a + 2)]
    for a, n, t, u in ((40, 46, 0xD9A298, 0), (86, 26, 0xD9A2FC, 0), (174, 5, 0xD9A394, 0), (0, 16, 0xD9A3AC, 0xD9A3EC), (16, 3, 0xD9A45C, 0), (22, 16, 0xD9A474, 0xD9A4BC), (147, 15, 0xD9A538, 0), (124, 11, 0xD9A574, 0xD9A5A0), (180, 18, 0xD9A892, 0xD9A8DA)):
        for i in range(n): P[a + i] = q(t + 4 * i) + (q(u + 4 * i) if u else [0, 0])
    D["price"] = P; D["sealw"] = [q(0xD9A42C + 4 * i) for i in range(10)]; D["seals"] = [q(0xD9A504 + 4 * i) for i in range(11)]; D["meat"] = [[q(0xD9A5CC + 12 * i + 4 * k) for k in range(3)] for i in range(58)]
    # 敵：名前 3 つ，強さごとの [HP, 攻撃, 守備, 落とす割合（64 分のいくつ．1 の強さの表）, 経験値]
    M = []
    for t in range(60):
        L = []
        for b in (0xC294A2, 0xC299E2, 0xC29F22): v = [R.b(b + 0xC0 * j + t)[0] for j in range(7)]; L.append([v[0], v[1], v[2], R.b(0xC296E2 + t)[0], v[4] | v[5] << 8 | v[6] << 16])
        M.append([[R.monname(t, k) for k in (1, 2, 3)], L])
    D["mons"] = M; D["who"] = [R.S[2 + t] for t in range(192)]; D["places"] = R.places; D["spawn"] = [R.spawn(x) for x in range(5)]; D["font"] = {str(k): v for k, v in shiren.CH.items() if k < 0xB0}
    open(os.path.join(out, "data.js"), "w", encoding="utf-8").write("window.SR=" + json.dumps(D, ensure_ascii=False, separators=(",", ":")) + ";")
    # ---- 姿 ----
    pal = np.zeros((8, 16, 3), np.uint8)
    for k in range(1, 8):
        v = np.frombuffer(R.b(0xFBC5B9 + 30 * (k - 1), 30), "<u2").astype(int); pal[k, 1:] = np.stack([(v >> s & 31) * 255 // 31 for s in (0, 5, 10)], 1)
    v = np.frombuffer(R.b(0xD900F0, 30), "<u2").astype(int); pal[0, 1:] = np.stack([(v >> s & 31) * 255 // 31 for s in (0, 5, 10)], 1)
    art = {}; pos = []; X = Y = H = 0; memo = {}
    def put(name, spr, k, pl=None):
        nonlocal X, Y, H
        ptr, at = R.anim(spr, k)
        if ptr not in memo: memo[ptr] = R.frame(ptr)[0]
        im = memo[ptr]; im = im[:, ::-1] if at & 0x40 else im; ys, xs = np.nonzero(im)
        if not len(ys): return
        im = im[ys.min():ys.max() + 1, xs.min():xs.max() + 1]; h, w_ = im.shape; c = np.dstack([pal[at >> 1 & 7 if pl is None else pl][im], (im > 0) * 255]).astype(np.uint8)
        if X + w_ > 512: X = 0; Y += H + 1; H = 0
        pos.append((X, Y, c)); art[name] = [X, Y, w_, h]; X += w_ + 1; H = max(H, h)
    for t in list(range(1, 47)) + [56, 57]:
        for lv in (1, 2, 3): put("m%d.%d" % (t, lv), t, 15, None if lv == 1 else R.b(0xC69060 + 2 * t + lv - 2)[0] >> 1 & 7)
    for c, s in zip((3, 4, 5, 6, 1, 7, 0, 11, 2), range(47, 56)): put("i%d" % c, s, 0)      # 種類ごとの道具の絵（c＝C3:41BB の種類）
    for k in range(3): put("p0" if not k else "p0_%d" % k, 0, 18 + k)
    put("koppa", 199, 18); put("shop", 77, 18); put("ossan", 65, 18)
    for t in range(60, 192):
        try: put("n%d" % t, t, 18)
        except Exception: pass
    Z = np.zeros((Y + H, 512, 4), np.uint8)
    for x, y, c in pos: Z[y:y + c.shape[0], x:x + c.shape[1]] = c
    Image.fromarray(Z).save(os.path.join(out, "art.png"), optimize=True); open(os.path.join(out, "art.js"), "w").write("window.ART=" + json.dumps(art, separators=(",", ":")) + ";")
