"""ステージ背景アニメ（128x128px, 手続き生成・すべて自作）．
各シーンは「色系統 ramp(0-3) と明るさ lum(0-1)」のフレーム列を返す．
ramp: 0=シアン〜白, 1=アンバー, 2=マゼンタ, 3=曲ごとの色．16px ブロックごとに多数決で系統を1つに決め，
明るさを Bayer ディザで 4 階調（0=黒）にする．"""
import numpy as np

N = 128
yy, xx = np.mgrid[0:N, 0:N].astype(np.float32)
BAYER4 = (np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]], dtype=np.float32) + 0.5) / 16 - 0.5


class Canvas:
    def __init__(self):
        self.ramp = np.zeros((N, N), dtype=np.uint8)
        self.lum = np.zeros((N, N), dtype=np.float32)

    def put(self, mask, ramp, lum):
        self.ramp[mask] = ramp
        if np.isscalar(lum):
            self.lum[mask] = lum
        else:
            self.lum[mask] = lum[mask]


def stars(cv, seed, n=60, ramp=0):
    rng = np.random.RandomState(seed)
    for _ in range(n):
        y, x = rng.randint(0, N), rng.randint(0, N)
        cv.ramp[y, x] = ramp
        cv.lum[y, x] = rng.choice([0.45, 0.7, 1.0])


def scene_orbit(F=16):
    """縞のある惑星が自転し，輪と月が回る"""
    out = []
    cx, cy, R = 64, 64, 42
    dx, dy = (xx - cx) / R, (yy - cy) / R
    r2 = dx * dx + dy * dy
    inside = r2 < 1
    z = np.sqrt(np.clip(1 - r2, 0, 1))
    tilt = 0.35
    ny = dy * np.cos(tilt) - dx * np.sin(tilt)
    nx = dx * np.cos(tilt) + dy * np.sin(tilt)
    lat = np.arcsin(np.clip(ny, -1, 1))
    lon0 = np.arctan2(nx, z)
    light = np.clip(0.18 + 1.0 * (-0.6 * dx - 0.45 * dy + 0.62 * z), 0.22, 1)
    for f in range(F):
        ph = 2 * np.pi * f / F
        cv = Canvas()
        stars(cv, 1, 70)
        lon = lon0 + ph
        band = np.sin(lat * 8 + 0.8 * np.sin(lon * 2)) * 0.5 + 0.5
        spot = np.clip(np.cos(lon * 3) * np.cos(lat * 4 - 1), 0, 1) ** 3
        v = np.clip(light * (0.45 + 0.4 * band + 0.6 * spot), 0.2, 1)
        cv.put(inside, 3, v)
        ex, ey = (xx - cx) / 61.0, (yy - cy + (xx - cx) * 0.33) / 11.0
        rr = np.sqrt(ex * ex + ey * ey)
        ring = (np.abs(rr - 0.93) < 0.11)
        m = ring & ((ey > 0) | ~inside)
        dash = ((np.arctan2(ey, ex) * 12 / (2 * np.pi) + f / F) % 1.0) < 0.75
        cv.put(m & dash, 1, 0.5 + 0.5 * (np.abs(rr - 0.93) < 0.05))
        mx, my = cx + 56 * np.cos(ph), cy - 34 + 8 * np.sin(ph)
        md = (xx - mx) ** 2 + (yy - my) ** 2
        if np.sin(ph) > -0.3 or (mx - cx) ** 2 + (my - cy) ** 2 > R * R:
            cv.put(md < 20, 2, np.clip(1.1 - md / 30 + (xx < mx) * 0.2, 0.4, 1))
        out.append(cv)
    return out, [0x0F, 0x03, 0x13, 0x23], 5


def scene_tunnel(F=16):
    """奥から手前へ流れる四角いトンネル"""
    out = []
    dx, dy = xx - 63.5, yy - 63.5
    rad = np.maximum(np.abs(dx), np.abs(dy)) + 1
    side = np.where(np.abs(dx) > np.abs(dy), np.where(dx > 0, 0, 1), np.where(dy > 0, 2, 3))
    along = np.where(np.abs(dx) > np.abs(dy), dy, dx) / rad      # -1..1 壁面上の横位置
    depth = 64.0 / rad
    for f in range(F):
        t = f / F
        cv = Canvas()
        u = depth * 3.0 + t * 2
        ring = (u % 1.0)
        tile = (np.floor(u) + np.floor((along + 1) * 2)) % 2
        shade = np.clip(rad / 64.0, 0, 1) ** 0.8
        wall_l = np.array([0.75, 0.55, 0.4, 1.0])[side]
        v = shade * wall_l * (0.45 + 0.55 * tile)
        cv.put(rad > 0, 3, np.clip(v, 0.05, 1))
        line = (ring < 0.12) & (rad > 9)
        cv.put(line, 3, np.clip(shade * 1.6, 0.5, 1))
        # 流れてくる光の粒（マゼンタ/アンバー）
        for k in range(6):
            d = ((k / 6.0 + t) % 1.0)
            rr = 8 + 60 * d * d
            a = k * 2.4 + 0.5
            px, py = 63.5 + rr * np.cos(a), 63.5 + rr * np.sin(a)
            m = (xx - px) ** 2 + (yy - py) ** 2 < (1 + 5 * d) ** 2
            cv.put(m, 1 + k % 2, 1.0)
        cv.put(rad < 7, 0, 0.0)
        out.append(cv)
    return out, [0x0F, 0x01, 0x11, 0x21], 3


def scene_disc(F=16):
    """斜めに見たレコード盤が回る"""
    out = []
    cx, cy = 62, 72
    ex, ey = (xx - cx) / 58.0, (yy - cy) / 38.0
    r = np.sqrt(ex * ex + ey * ey)
    a = np.arctan2(ey, ex)
    for f in range(F):
        ph = 2 * np.pi * f / F
        cv = Canvas()
        stars(cv, 4, 30)
        base = (np.abs(xx - cx) < 64) & (yy > cy + 26) & (yy < cy + 50)
        cv.put(base, 1, 0.3 + 0.15 * (yy < cy + 30))
        disc = r < 1
        groove = (np.floor(r * 20) % 2 == 0)
        shine = np.clip(np.cos((a + 0.9) * 2), 0, 1) ** 5
        v = 0.22 + 0.16 * groove + 0.75 * shine
        cv.put(disc, 3, np.clip(v, 0, 1))
        rim = disc & (r > 0.95)
        cv.put(rim, 3, 0.7)
        lab = r < 0.38
        seg = (np.floor((a - ph) / (2 * np.pi) * 6 + 100) % 2 == 0)
        cv.put(lab, 1, np.where(seg, 1.0, 0.55))
        cv.put(r < 0.06, 0, 0.0)
        for k2 in range(3):
            px, py = cx + 58 * 0.68 * np.cos(ph + k2 * 2.094), cy + 38 * 0.68 * np.sin(ph + k2 * 2.094)
            cv.put((xx - px) ** 2 + (yy - py) ** 2 < 5, 3, 1.0)
        arm = (np.abs((yy - 14) + (xx - 116) * 0.62) < 2.0) & (xx > 76) & (xx < 117)
        cv.put(arm, 2, 0.8)
        cv.put((xx - 116) ** 2 + (yy - 14) ** 2 < 45, 2, 0.55 + 0.45 * ((xx - 114) ** 2 + (yy - 12) ** 2 < 12))
        out.append(cv)
    return out, [0x0F, 0x02, 0x12, 0x22], 4


def scene_aurora(F=24):
    """オーロラの幕が揺れる夜の山と湖"""
    out = []
    ridge = 92 + 10 * np.sin(xx[0] * 0.09) + 6 * np.sin(xx[0] * 0.23 + 1) + 4 * np.sin(xx[0] * 0.51)
    for f in range(F):
        ph = 2 * np.pi * f / F
        cv = Canvas()
        stars(cv, 9, 80)
        for k2, (off, amp) in enumerate(((0, 1.0), (2.1, 0.8), (4.0, 0.65))):
            top = 14 + k2 * 12 + 9 * np.sin(xx * 0.049 + ph + off) + 5 * np.sin(xx * 0.147 - 2 * ph + off)
            length = 44 + 14 * np.sin(xx * 0.098 - ph + off * 2)
            d = np.clip((yy - top) / length, 0, 1)
            cur = (yy > top) & (d < 1)
            ray = 0.62 + 0.38 * np.sin(xx * 0.8 + 3 * np.sin(ph + xx * 0.049) + off)
            v = np.clip((1 - d) ** 1.4 * ray * amp, 0, 1)
            better = cur & (v > cv.lum * (cv.ramp == 3))
            cv.put(better, 3, v)
        m1 = yy > ridge[None, :]
        cv.put(m1, 0, 0.3)
        cv.put(m1 & (yy < ridge[None, :] + 2.5), 0, 0.72)
        lake = yy > 108
        refl = 0.5 + 0.5 * np.sin(xx * 0.35 + yy * 2.1 + 2 * ph)
        cv.put(lake, 3, np.clip(0.12 + 0.45 * refl * ((yy - 108) / 20.0), 0, 0.7))
        cv.put(lake & (np.abs(yy - 108) < 1), 0, 0.5)
        out.append(cv)
    return out, [0x0F, 0x0B, 0x1A, 0x2A], 4


def scene_cube(F=24):
    """面ごとに陰影の付いた立方体が床の上で回る"""
    out = []
    V = np.array([[x, y, z] for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)], dtype=np.float32)
    faces = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    L = np.array([0.45, -0.7, -0.55])
    L = L / np.linalg.norm(L)
    for f in range(F):
        a = 2 * np.pi * f / F / 4 * 1.0          # 1ループで 90 度（立方体の対称性で継ぎ目なし）
        tx = 0.62
        Ry = np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]])
        Rx = np.array([[1, 0, 0], [0, np.cos(tx), -np.sin(tx)], [0, np.sin(tx), np.cos(tx)]])
        P = V @ Ry.T @ Rx.T
        cv = Canvas()
        stars(cv, 12, 40)
        fy = yy - 86
        fl = fy > 1
        zf = 260.0 / np.maximum(fy, 1)
        gx = np.floor(((xx - 64) * zf / 70.0) % 2.0)
        gz = np.floor((zf / 10.0 + f * 2.0 / F) % 2.0)
        cv.put(fl, 2, np.where(gx != gz, 0.62, 0.3) * np.clip(fy / 26.0, 0.25, 1))
        bob = 3 * np.sin(2 * np.pi * f / F)
        zs = P[:, 2] + 4.4
        sx = 64 + P[:, 0] * 150 / zs
        sy = 50 + bob + P[:, 1] * 150 / zs
        order = sorted(range(6), key=lambda i: -np.mean([P[v, 2] for v in faces[i]]))
        for i in order:
            q = list(faces[i])
            pts = np.array([[sx[v], sy[v]] for v in q])
            area = sum(pts[j][0] * pts[(j + 1) % 4][1] - pts[(j + 1) % 4][0] * pts[j][1] for j in range(4))
            if area > 0:
                pts = pts[::-1]
            n3 = np.cross(P[q[1]] - P[q[0]], P[q[2]] - P[q[0]])
            n3 = n3 / (np.linalg.norm(n3) + 1e-6)
            c3 = P[q].mean(0)
            if np.dot(n3, c3) < 0:
                n3 = -n3
            if np.dot(n3, c3 - np.array([0, 0, -4.4])) >= 0:
                continue
            mask = np.ones((N, N), dtype=bool)
            edge = np.zeros((N, N), dtype=bool)
            for j in range(4):
                x1, y1 = pts[j]
                x2, y2 = pts[(j + 1) % 4]
                d = ((x2 - x1) * (yy - y1) - (y2 - y1) * (xx - x1)) / (np.hypot(x2 - x1, y2 - y1) + 1e-6)
                mask &= d <= 0
                edge |= (d > -1.8)
            lum = float(np.clip(0.2 + 0.85 * max(0.0, float(np.dot(n3, L))), 0.2, 0.95))
            cv.put(mask, 3, lum)
            cv.put(mask & edge, 3, 1.0)
        out.append(cv)
    return out, [0x0F, 0x06, 0x16, 0x27], 3


SCENES = [('orbit', scene_orbit), ('tunnel', scene_tunnel), ('disc', scene_disc), ('aurora', scene_aurora), ('cube', scene_cube)]


def quantize(cvs):
    F = len(cvs)
    ramp = np.stack([c.ramp for c in cvs])
    lum = np.stack([c.lum for c in cvs])
    idx = np.zeros((F, N, N), dtype=np.uint8)
    attr = np.zeros((N // 16, N // 16), dtype=np.uint8)
    bay = np.tile(BAYER4, (N // 4, N // 4))
    lv = np.clip(np.floor(lum * 3 + 0.5 + bay[None] * 0.95), 0, 3).astype(np.uint8)
    lv[lum <= 0.01] = 0
    lv[(lum > 0.01) & (lv == 0) & (lum > 0.12)] = 1
    for by in range(N // 16):
        for bx in range(N // 16):
            sl = (slice(None), slice(by * 16, by * 16 + 16), slice(bx * 16, bx * 16 + 16))
            w = [(lum[sl] * (ramp[sl] == r) * (lum[sl] > 0.01)).sum() + ((ramp[sl] == r) & (lum[sl] > 0.01)).sum() * 0.3 for r in range(4)]
            attr[by, bx] = int(np.argmax(w))
    idx[:] = lv
    return idx, attr


def build_all(bg_pal):
    out = []
    for name, fn in SCENES:
        cvs, pal3, div = fn()
        idx, attr = quantize(cvs)
        out.append((name, idx, attr, pal3, div))
    return out


if __name__ == '__main__':
    import sys, os
    from PIL import Image
    from nesgfx import idx_to_rgb
    bg = [[0x0F, 0x0C, 0x2C, 0x30], [0x0F, 0x07, 0x27, 0x37], [0x0F, 0x04, 0x24, 0x34]]
    outdir = sys.argv[1]
    sheets = []
    for name, idx, attr, pal3, div in build_all(bg):
        pals = bg + [pal3]
        n = idx.shape[0]
        sheets.append(np.concatenate([idx_to_rgb(idx[f], attr, pals) for f in (0, n // 4, n // 2, 3 * n // 4)], axis=1))
    sheet = np.concatenate(sheets, axis=0)
    Image.fromarray(sheet).resize((sheet.shape[1] * 2, sheet.shape[0] * 2), Image.NEAREST).save(os.path.join(outdir, 'all.png'))
