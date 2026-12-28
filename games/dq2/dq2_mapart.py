"""地形の表（マスごとの種類）から，羊皮紙に描いた古地図を作る（numpy と Pillow だけ）．絵はすべて計算で描いた自作で，ゲームからは地形の並びだけを使う．
  draw(grid, W, H, kinds, …) → (描いた地図, 紙だけの絵)  大きさ W×H の RGB
  kinds: {種類の番号: {"wash": 色, "glyph": "peak"|"tree"|"wave"|"grave"|"hill"|"dune"|"bog"|None, "coast": 輪郭を強く引くか}}
  Q: 何倍の細かさで描いてから縮めるか．大きな地図では 1 にして，使うメモリを抑える（1000 画素で 2 にすると 1GB を超える）"""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

INK = np.array([74, 44, 20], np.float32)


def _up(a, W, H, blur=0.0):
    im = Image.fromarray(a.astype(np.float32), "F").resize((W, H), Image.BICUBIC)
    return _blur(np.asarray(im), blur) if blur else np.asarray(im)


def _blur(a, r):
    """箱ぼかしを3回（ほぼガウス）．F 形式の画像は ImageFilter が使えないので自前で行う"""
    k = max(1, int(round(r)))
    for _ in range(3):
        for ax in (0, 1):
            p = np.concatenate([np.repeat(a.take([0], ax), k + 1, ax), a, np.repeat(a.take([-1], ax), k, ax)], ax).cumsum(ax, dtype=np.float64); n = a.shape[ax]
            a = ((p.take(range(2 * k + 1, 2 * k + 1 + n), ax) - p.take(range(n), ax)) / (2 * k + 1)).astype(np.float32)
    return a


def noise(R, W, H, cells):
    """なめらかな乱れ（いくつかの細かさを重ねる）"""
    out = np.zeros((H, W), np.float32)
    for c, k in cells: out += _up(R.rand(max(2, int(H / c) + 2), max(2, int(W / c) + 2)) - 0.5, W, H) * k
    return out


def paper(R, W, H, c=(236, 214, 164)):
    n = noise(R, W, H, ((260, 26), (90, 16), (30, 8), (6, 6), (2, 7)))
    a = np.array(c, np.float32) + n[..., None] * np.array([1.0, 1.05, 1.15], np.float32)
    im = Image.new("L", (W, H), 0); d = ImageDraw.Draw(im)          # 紙の繊維
    for _ in range(W * H // 1500):
        x, y, t, l = R.randint(W), R.randint(H), R.rand() * 6.28, 4 + R.rand() * 16
        d.line([x, y, x + np.cos(t) * l, y + np.sin(t) * l], fill=int(20 + R.rand() * 34))
    return np.clip(a - np.asarray(im, np.float32)[..., None] * 0.55, 0, 255)


def _line(f, lv, w):
    """なめらかな面 f の，値が lv の所をたどる線（太さ w 画素くらい）の濃さ 0〜1"""
    gy, gx = np.gradient(f); g = np.sqrt(gx * gx + gy * gy) + 1e-4
    return np.clip(w - np.abs(f - lv) / g + 0.5, 0, 1) * (g > 1.5e-3)


def draw(grid, W, H, kinds, seed=1, ground=(236, 214, 164), glyph=1.0, landmarks=(), Q=2):
    R = np.random.RandomState(seed); w, h = W * Q, H * Q; gh, gw = grid.shape; cell = w / gw
    pap = paper(R, W, H, ground)
    wob = noise(R, w, h, ((cell * 2.2, 0.34), (cell * 0.8, 0.16)))        # 手で引いたような揺れ
    ink = np.zeros((h, w), np.float32); washes = []
    for k, o in kinds.items():
        f = _up((grid == k).astype(np.float32), w, h, cell * o.get("soft", 0.32)); f = f + wob * 0.42 * np.exp(-((f - 0.5) / 0.35) ** 2)
        m = np.clip((f - 0.5) * 9 + 0.5, 0, 1)
        if o.get("wash"):
            near = np.clip(1 - np.abs(f - 0.56) / 0.3, 0, 1)                # 絵の具がたまる縁
            washes.append((o["wash"], m, near, o.get("a", 0.62)))
        if o.get("coast"):
            ink = np.maximum(ink, _line(f, 0.5, 1.25 * max(Q / 2, .8)) * 0.95)
            far = _up((grid == k).astype(np.float32), w, h, cell * 1.1) + wob * 0.2
            for lv, a in ((0.72, 0.42), (0.86, 0.26)): ink = np.maximum(ink, _line(far, lv, 0.5) * a * (f > 0.6))        # 岸に沿った細い線
        elif o.get("edge"): ink = np.maximum(ink, _line(f, 0.5, 0.7) * o["edge"])
    # 山・木などの小さな絵．上から順に描き，手前の絵が奥の絵を隠す
    lay = Image.new("L", (w, h), 0); hide = Image.new("L", (w, h), 0); d, e = ImageDraw.Draw(lay), ImageDraw.Draw(hide); items = []
    for k, o in kinds.items():
        gl = o.get("glyph")
        if not gl: continue
        m = _up((grid == k).astype(np.float32), w, h, cell * 0.2); sz = {"peak": 9.5, "hill": 7.5, "tree": 5.0, "grave": 6.5, "wave": 13, "dune": 11, "bog": 6.5}[gl] * glyph * Q
        for r, y in enumerate(np.arange(sz * 0.4, h, sz * (0.62 if gl in ("peak", "tree") else 0.9))):
            for x in np.arange((r & 1) * sz * 0.5, w, sz):
                px, py = x + (R.rand() - 0.5) * sz * 0.4, y + (R.rand() - 0.5) * sz * 0.3; ix, iy = int(min(w - 1, max(0, px))), int(min(h - 1, max(0, py)))
                if m[iy, ix] < (0.55 if gl != "wave" else 0.9) or (gl in ("wave", "dune") and R.rand() < 0.55): continue
                items.append((py, px, gl, sz * (0.85 + R.rand() * 0.3), R.rand()))
    for py, px, gl, s, q in sorted(items):
        L = 190; t = Q
        if gl in ("peak", "hill"):
            a = s * (0.62 if gl == "peak" else 0.34); b = s * 0.52; top = (px + (q - 0.5) * s * 0.2, py - a)
            e.polygon([(px - b, py + 1), top, (px + b, py + 1)], fill=255); d.polygon([(px - b, py + 1), top, (px + b, py + 1)], fill=0)
            d.line([(px - b, py), top, (px + b, py)], fill=235, width=t, joint="curve")
            for z in (0.3, 0.55, 0.8): d.line([(top[0] + (b) * z * 0.9, py - a * (1 - z)), (px + b * z * 0.35, py - a * 0.06)], fill=130, width=1)
        elif gl == "tree":
            b = s * 0.4; e.ellipse([px - b, py - s * 0.75, px + b, py], fill=255); d.ellipse([px - b, py - s * 0.75, px + b, py], fill=0, outline=205, width=t - 1 or 1)
            d.line([(px, py), (px, py + s * 0.18)], fill=205, width=t); d.arc([px - b * 0.4, py - s * 0.62, px + b, py - s * 0.08], 330, 100, fill=150, width=t)
        elif gl == "grave":
            e.rectangle([px - s * 0.22, py - s * 0.6, px + s * 0.22, py], fill=255); d.rectangle([px - s * 0.22, py - s * 0.4, px + s * 0.22, py], outline=L, width=1); d.arc([px - s * 0.22, py - s * 0.62, px + s * 0.22, py - s * 0.2], 180, 360, fill=L, width=1)
        elif gl == "wave":
            for z in (-0.25, 0.1): d.arc([px + s * (z - 0.05), py - s * 0.1, px + s * (z + 0.3), py + s * 0.1], 190, 350, fill=105, width=1)
        elif gl == "dune": d.arc([px - s * 0.4, py - s * 0.1, px + s * 0.4, py + s * 0.4], 205, 330, fill=110, width=1)
        elif gl == "bog":
            for z in (-0.3, 0, 0.3): d.line([(px + s * z, py), (px + s * z * 1.4, py - s * 0.4)], fill=L, width=1)
    hid = np.asarray(hide, np.float32) / 255; ink = np.maximum(ink * (1 - hid * 0.9), np.asarray(lay, np.float32) / 255)
    ink *= 0.86 + noise(R, w, h, ((9, 0.5), (40, 0.4)))                      # 墨のかすれ
    sm = lambda a: np.asarray(Image.fromarray(np.clip(a, 0, 1).astype(np.float32), "F").resize((W, H), Image.BOX))
    ik = sm(ink)[..., None]; body = pap.copy(); mott = 1 + noise(R, W, H, ((70, 0.5), (18, 0.35), (5, 0.16)))
    for c, m, near, a in washes:
        c = np.array(c, np.float32); al = (sm(m) * np.clip(a * mott + 0.22 * sm(near), 0, 0.96))[..., None]
        body = body * (1 - al) + (c * (0.62 + 0.38 * pap / 236)) * al
    new = body * (1 - ik * 0.88) + INK * 0.72 * ik * 0.88
    f = lambda a: Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
    return f(new), f(pap)


def torn(W, H, seed=1, m=4.0):
    """ちぎれた紙のふち：ふちからの距離（画素）．負の所は紙の外"""
    R = np.random.RandomState(seed); y, x = np.mgrid[0:H, 0:W].astype(np.float32); d = np.minimum(np.minimum(x, W - 1 - x), np.minimum(y, H - 1 - y))
    return d - m - noise(R, W, H, ((70, 7), (22, 6), (7, 3.5), (3, 1.5)))


def age(im, d):
    """ふちを焦がして，紙の外を透明にする"""
    a = np.asarray(im, np.float32); k = np.clip(1 - d / 26, 0, 1)[..., None] ** 1.6; b = np.clip(1 - d / 5, 0, 1)[..., None]
    a = a * (1 - k * 0.5) + np.array([120, 66, 20], np.float32) * k * 0.5; a = a * (1 - b * 0.62)
    return Image.fromarray(np.dstack([np.clip(a, 0, 255), np.clip(d + 0.5, 0, 1) * 255]).astype(np.uint8), "RGBA")
