# -*- coding: utf-8 -*-
"""スプライト原画 (すべて図形プリミティブから手続き的に描く) と 8x16 セルへの切り分け"""
import math
import numpy as np
from PIL import Image, ImageDraw

S = 4


class Cv:
    def __init__(s, w, h):
        s.w, s.h = w, h
        s.im = Image.new('L', (w * S, h * S), 0); s.d = ImageDraw.Draw(s.im)

    def poly(s, pts, c): s.d.polygon([(x * S, y * S) for x, y in pts], fill=c)
    def ell(s, x0, y0, x1, y1, c): s.d.ellipse([x0 * S, y0 * S, x1 * S - 1, y1 * S - 1], fill=c)
    def rect(s, x0, y0, x1, y1, c): s.d.rectangle([x0 * S, y0 * S, x1 * S - 1, y1 * S - 1], fill=c)
    def line(s, x0, y0, x1, y1, c, w=1): s.d.line([x0 * S, y0 * S, x1 * S, y1 * S], fill=c, width=int(w * S))

    def get(s, outline=3, mirror_v=False):
        a = np.array(s.im)[S // 2::S, S // 2::S].copy()
        if mirror_v:
            h = a.shape[0]; a[h // 2:] = a[:h - h // 2][::-1]
        if outline:
            op = a > 0
            p = np.pad(op, 1)
            edge = op & ~(p[:-2, 1:-1] & p[2:, 1:-1] & p[1:-1, :-2] & p[1:-1, 2:])
            a[edge] = outline
        return a


def disc(w, h, cx, cy, r, light=(-0.5, -0.6), levels=(1, 2, 3), rim=True):
    """陰影つきの球 (番号 1=明 2=中 3=暗)"""
    a = np.zeros((h, w), dtype=np.uint8)
    for y in range(h):
        for x in range(w):
            dx = (x + 0.5 - cx) / r; dy = (y + 0.5 - cy) / r
            d2 = dx * dx + dy * dy
            if d2 > 1: continue
            nz = math.sqrt(1 - d2)
            l = -dx * light[0] * -1 + -dy * light[1] * -1
            l = (dx * light[0] + dy * light[1]) + nz * 0.6
            a[y, x] = levels[0] if l > 0.72 else (levels[1] if l > 0.12 else levels[2])
            if rim and d2 > 0.78: a[y, x] = levels[2]
    return a


def paste(dst, src, x, y):
    h, w = src.shape
    sub = dst[y:y + h, x:x + w]
    m = src[:sub.shape[0], :sub.shape[1]] > 0
    sub[m] = src[:sub.shape[0], :sub.shape[1]][m]


# ------------------------------------------------------------ 共通 (自機・弾・爆発)
def ship(flame=0, tilt=0):
    c = Cv(24, 16)
    t = tilt
    c.poly([(4, 2 - t), (10, 2 - t), (15, 6), (7, 6)], 2)            # 上翼
    c.poly([(4, 14 - t), (10, 14 - t), (15, 10), (7, 10)], 2)        # 下翼
    c.poly([(3, 8), (7, 5), (16, 5), (23.5, 8), (16, 11), (7, 11)], 2)   # 胴
    a = c.get()
    c2 = Cv(24, 16)
    c2.poly([(9, 6), (15, 6), (19, 7.6), (9, 7.6)], 1)               # 風防
    c2.line(5, 3 - t, 9, 3 - t, 1, 0.6)
    c2.rect(15, 7.6, 23, 8.4, 1)                                     # 槍先
    c2.rect(3, 6.5, 5, 9.5, 3)                                       # 噴射口
    b = c2.get(outline=0)
    a[b > 0] = b[b > 0]
    fl = Cv(24, 16)
    if flame == 0: fl.poly([(0, 8), (3, 6.8), (3, 9.2)], 1)
    else: fl.poly([(1.2, 8), (3, 7.2), (3, 8.8)], 1)
    f = fl.get(outline=0); a[(f > 0) & (a == 0)] = 1
    return a


def pshot():
    a = np.zeros((16, 8), dtype=np.uint8)
    a[7:9, 0:8] = 1; a[6, 2:7] = 2; a[9, 2:7] = 2; a[7:9, 0:2] = 2
    return a


def pshot_diag(up=True):
    a = np.zeros((16, 8), dtype=np.uint8)
    for i in range(7):
        y = 10 - i if up else 5 + i
        a[y, i:i + 2] = 1; a[y + 1 if up else y - 1, i:i + 2] = 2
    return a


def ebullet(frame):
    a = np.zeros((16, 8), dtype=np.uint8)
    d = disc(8, 8, 4, 4, 3.4, rim=False)
    d[d == 1] = 1; d[d == 2] = 1; d[d == 3] = 2
    if frame: d[(d == 2)] = 3
    d2 = np.zeros((8, 8), dtype=np.uint8)
    for y in range(8):
        for x in range(8):
            r = math.hypot(x + .5 - 4, y + .5 - 4)
            if r < 1.9: d2[y, x] = 1
            elif r < 3.6: d2[y, x] = 2 if not frame else 3
    a[4:12] = d2
    return a


def ebullet_needle(frame):
    a = np.zeros((16, 8), dtype=np.uint8)
    pts = [(3, 4), (4, 4), (2, 5), (5, 5), (1, 6), (6, 6), (0, 7), (7, 7), (0, 8), (7, 8), (1, 9), (6, 9), (2, 10), (5, 10), (3, 11), (4, 11)]
    for y in range(4, 12):
        xs = [p[0] for p in pts if p[1] == y]
        a[y, min(xs):max(xs) + 1] = 3 if frame else 2
        if max(xs) - min(xs) > 2: a[y, min(xs) + 1:max(xs)] = 1
    return a


def explosion(k):
    a = np.zeros((16, 16), dtype=np.uint8)
    rs = np.random.RandomState(5 + k)
    R = [4.0, 6.5, 7.8, 7.8][k]
    for y in range(16):
        for x in range(16):
            dx, dy = x + .5 - 8, y + .5 - 8
            r = math.hypot(dx, dy) + (rs.rand() - .5) * 1.6 + 1.2 * math.sin(math.atan2(dy, dx) * 5 + k)
            if k < 3:
                if r < R * 0.45: a[y, x] = 1
                elif r < R * 0.8: a[y, x] = 2
                elif r < R: a[y, x] = 3
            else:
                if R * 0.62 < r < R and rs.rand() < 0.55: a[y, x] = 3
                elif R * 0.4 < r < R * 0.62 and rs.rand() < 0.25: a[y, x] = 2
    return a


def spark(k):
    a = np.zeros((16, 8), dtype=np.uint8)
    if k == 0:
        a[6:10, 3:5] = 1; a[7:9, 1:7] = 1; a[5, 3:5] = 2; a[10, 3:5] = 2; a[7:9, 0] = 2; a[7:9, 7] = 2
    else:
        a[7:9, 3:5] = 1; a[6, 3:5] = 2; a[9, 3:5] = 2; a[7:9, 2] = 2; a[7:9, 5] = 2
    return a


def item_power(k):
    c = Cv(16, 16)
    c.poly([(8, 1), (14, 8), (8, 15), (2, 8)], 2)
    a = c.get(outline=3)
    c2 = Cv(16, 16)
    c2.poly([(8, 3.5), (11.5, 8), (8, 9), (5 + k, 8)], 1)
    b = c2.get(outline=0); a[b > 0] = 1
    return a


def bigshot(k):
    a = disc(16, 16, 8, 8, 6.5 if k == 0 else 7.2, rim=False, levels=(1, 1, 2))
    r = disc(16, 16, 8, 8, 7.6, rim=False, levels=(3, 3, 3))
    r[a > 0] = a[a > 0]
    if k: r[r == 2] = 3
    return r


def hitdot():
    a = np.zeros((16, 8), dtype=np.uint8)
    a[6:10, 2:6] = 3; a[7:9, 3:5] = 1
    return a


def ring_piece(k):
    a = np.zeros((16, 8), dtype=np.uint8)
    if k == 0: a[5:11, 2:6] = 2; a[6:10, 3:5] = 1; a[4, 3:5] = 3; a[11, 3:5] = 3
    else: a[6:10, 3:5] = 2; a[7:9, 3:5] = 1
    return a


# ------------------------------------------------------------ 敵
def e_drone(k):
    c = Cv(16, 16)
    c.ell(1, 4, 15, 12, 2)
    c.ell(4, 1.5, 12, 9, 2)
    a = c.get()
    c2 = Cv(16, 16)
    c2.ell(5.5, 3, 10.5, 7, 1)
    c2.rect(2 + k * 3, 8.4, 4 + k * 3, 9.6, 1); c2.rect(8 + k * 3, 8.4, 10 + k * 3, 9.6, 1)
    c2.rect(6, 11, 10, 13, 3)
    b = c2.get(outline=0); a[b > 0] = b[b > 0]
    return a


def e_dart(k):
    c = Cv(16, 16)
    c.poly([(0, 8), (9, 3), (15, 1 + k), (12, 8), (15, 15 - k), (9, 13)], 2)
    a = c.get()
    c2 = Cv(16, 16)
    c2.poly([(2.5, 8), (8, 5.5), (10, 8), (8, 10.5)], 1)
    c2.rect(11, 7, 13, 9, 3)
    b = c2.get(outline=0); a[b > 0] = b[b > 0]
    return a


def e_orb(k):
    a = disc(16, 16, 8, 8, 7.2)
    c = Cv(16, 16)
    if k == 0: c.ell(3, 5, 9, 11, 3); c.ell(4, 6, 7, 9, 1)
    else: c.ell(3, 6.5, 9, 9.5, 3); c.rect(4, 7.5, 8, 8.5, 1)
    b = c.get(outline=0); a[b > 0] = b[b > 0]
    return a


def e_turret(k):
    c = Cv(16, 16)
    c.poly([(1, 16), (3, 9), (13, 9), (15, 16)], 2)
    c.ell(3, 4, 13, 13, 2)
    a = c.get()
    c2 = Cv(16, 16)
    c2.line(7, 8, 1, 3 + k, 3, 2.2)
    c2.line(7, 8, 2, 3.6 + k, 1, 0.8)
    c2.ell(6, 6, 10, 10, 1)
    c2.rect(3, 14, 13, 15, 3)
    b = c2.get(outline=0); a[b > 0] = b[b > 0]
    return a


def e_wasp(k):
    c = Cv(16, 16)
    c.ell(2, 5, 12, 11, 2)
    c.poly([(9, 6), (16, 4), (16, 12), (9, 10)], 2)
    wy = 0 if k == 0 else 3
    c.poly([(5, 5), (8, wy), (12, wy + 1), (10, 6)], 1)
    c.poly([(5, 11), (8, 16 - wy), (12, 15 - wy), (10, 10)], 1)
    a = c.get()
    c2 = Cv(16, 16)
    c2.ell(3, 6.5, 6, 9.5, 1); c2.rect(11, 6, 12, 10, 3); c2.rect(14, 6, 15, 10, 3)
    b = c2.get(outline=0); a[b > 0] = b[b > 0]
    return a


def e_shell(k):
    """前面 (左) に厚い盾を持つ敵．盾側からの弾は通らない"""
    c = Cv(16, 16)
    c.ell(5, 3, 16, 13, 2)
    c.poly([(0, 1), (5, 0), (7, 8), (5, 16), (0, 15), (2, 8)], 3)
    a = c.get()
    c2 = Cv(16, 16)
    c2.poly([(1.5, 2.5), (4, 2), (5.5, 8), (4, 14), (1.5, 13.5), (3.2, 8)], 1)
    c2.ell(9, 5.5 + k, 13, 9.5 + k, 1)
    c2.rect(13, 7, 15, 9, 3)
    b = c2.get(outline=0); a[b > 0] = b[b > 0]
    return a


def e_heavy(k):
    c = Cv(32, 32)
    c.poly([(1, 16), (8, 6), (26, 4), (31, 12), (31, 20), (26, 28), (8, 26)], 2)
    c.poly([(10, 2), (22, 0), (26, 5), (9, 7)], 2)
    c.poly([(10, 30), (22, 32), (26, 27), (9, 25)], 2)
    a = c.get()
    c2 = Cv(32, 32)
    c2.poly([(4, 16), (9, 9), (17, 8), (17, 12), (10, 13), (7, 16), (10, 19), (17, 20), (17, 24), (9, 23)], 1)
    c2.ell(18, 11, 28, 21, 3); c2.ell(20, 13 - k, 26, 19 - k, 1)
    c2.rect(11, 2.5, 21, 3.5, 1); c2.rect(11, 28.5, 21, 29.5, 1)
    c2.rect(0, 14.5, 5, 17.5, 3)
    b = c2.get(outline=0); a[b > 0] = b[b > 0]
    return a


def e_mine(k):
    a = disc(16, 16, 8, 8, 5.2)
    for (x, y) in [(8, 0), (8, 14), (0, 7), (14, 7), (2, 2), (12, 2), (2, 12), (12, 12)]:
        a[y:y + 2, x:x + 2] = 3 if k == 0 else 1
    return a


# ------------------------------------------------------------ ボス部品
def b_pod(k):
    a = disc(16, 16, 8, 8, 7.5)
    c = Cv(16, 16)
    c.ell(4.5, 4.5, 11.5, 11.5, 3)
    c.ell(6, 6, 10, 10, 1 if k == 0 else 2)
    b = c.get(outline=0); a[b > 0] = b[b > 0]
    return a


def b_joint():
    a = disc(16, 16, 8, 8, 6.6)
    return a


def b_claw(k):
    c = Cv(16, 16)
    c.poly([(16, 4), (6, 1), (0, 5 - k * 2), (6, 6), (10, 8), (6, 10), (0, 11 + k * 2), (6, 15), (16, 12)], 2)
    a = c.get()
    c2 = Cv(16, 16)
    c2.poly([(14, 5.5), (7, 3), (3, 4.5 - k), (8, 5.5)], 1)
    c2.rect(12, 7, 15, 9, 3)
    b = c2.get(outline=0); a[b > 0] = b[b > 0]
    return a


def b_eye(k):
    """ボスの弱点 (コア)．k=0 開, 1 半開, 2 閉"""
    a = disc(16, 16, 8, 8, 7.8, levels=(2, 2, 3))
    c = Cv(16, 16)
    if k == 0: c.ell(3, 3, 13, 13, 1); c.ell(5.5, 5.5, 10.5, 10.5, 3); c.ell(7, 7, 9, 9, 1)
    elif k == 1: c.ell(3, 5.5, 13, 10.5, 1); c.ell(6, 6.5, 10, 9.5, 3)
    else: c.rect(3, 7.5, 13, 8.5, 3)
    b = c.get(outline=0); a[b > 0] = b[b > 0]
    return a


def b_seg(k):
    """多関節の胴 (節)"""
    c = Cv(16, 16)
    c.ell(0.5, 1.5, 15.5, 14.5, 2)
    a = c.get()
    c2 = Cv(16, 16)
    c2.ell(3, 3, 10, 8, 1)
    c2.poly([(8, 1.5), (10, 0), (12, 2.5)], 3) if k else None
    c2.rect(4, 11, 12, 12, 3)
    b = c2.get(outline=0); a[b > 0] = b[b > 0]
    return a


def b_blade(k):
    """回転刃 (4 方向 2 コマで回転に見せる)"""
    c = Cv(16, 16)
    ang = k * math.pi / 4
    for i in range(4):
        t = ang + i * math.pi / 2
        c.poly([(8 + 2 * math.cos(t + 1.2), 8 + 2 * math.sin(t + 1.2)), (8 + 8 * math.cos(t), 8 + 8 * math.sin(t)),
                (8 + 3 * math.cos(t - 0.9), 8 + 3 * math.sin(t - 0.9))], 2)
    a = c.get()
    c2 = Cv(16, 16); c2.ell(5.5, 5.5, 10.5, 10.5, 1); c2.ell(7, 7, 9, 9, 3)
    b = c2.get(outline=0); a[b > 0] = b[b > 0]
    return a


def cursor():
    c = Cv(8, 16); c.poly([(1, 4), (7, 8), (1, 12)], 1)
    return c.get(outline=3)


# ------------------------------------------------------------ シート
class Sheet:
    """8x16 セルの並び．table=0 は共通 (OAM タイル番号 = セル*2)，table=1 は敵 (セル*2+1)"""
    def __init__(self, table):
        self.table = table; self.cells = []; self.map = {}

    def cell(self, a):
        key = a.tobytes()
        if key not in self.map:
            assert len(self.cells) < 128, 'sprite sheet full'
            self.map[key] = len(self.cells); self.cells.append(a.copy())
        return self.map[key] * 2 + self.table

    def chr(self):
        out = bytearray(4096)
        for i, a in enumerate(self.cells):
            for half in range(2):
                t = a[half * 8:half * 8 + 8]
                for y in range(8):
                    lo = hi = 0
                    for x in range(8):
                        v = int(t[y, x]); lo = (lo << 1) | (v & 1); hi = (hi << 1) | (v >> 1)
                    out[(i * 2 + half) * 16 + y] = lo; out[(i * 2 + half) * 16 + 8 + y] = hi
        return bytes(out)


class Sprites:
    def __init__(self):
        self.sheets = [Sheet(0), Sheet(1)]
        self.frames = []     # (name, [(dy, tile, attr, dx)], w, h)

    def add(self, name, a, pal, table=0, flip_h=False):
        h, w = a.shape
        assert h % 16 == 0 and w % 8 == 0, (name, a.shape)
        if flip_h: a = a[:, ::-1]
        ox, oy = w // 2, h // 2
        parts = []
        for cy in range(h // 16):
            for cx in range(w // 8):
                c = a[cy * 16:cy * 16 + 16, cx * 8:cx * 8 + 8]
                if not c.any(): continue
                src = c[:, ::-1] if flip_h else c
                t = self.sheets[table].cell(src)
                parts.append(((cy * 16 - oy - 1) & 255, t, pal | (0x40 if flip_h else 0), (cx * 8 - ox) & 255))
        self.frames.append((name, parts, w, h))

    def asm(self):
        L = ['; 自動生成 (tools/sprites.py): メタスプライト表']
        for i, (n, parts, w, h) in enumerate(self.frames):
            L.append('MS_%s = %d' % (n, i))
            if len(parts) == 1:
                L.append('T_%s = $%02X' % (n, parts[0][1])); L.append('A_%s = $%02X' % (n, parts[0][2]))
        L.append('ms_lo: .lobytes ' + ','.join('msd_%d' % i for i in range(len(self.frames))))
        L.append('ms_hi: .hibytes ' + ','.join('msd_%d' % i for i in range(len(self.frames))))
        for i, (n, parts, w, h) in enumerate(self.frames):
            L.append('msd_%d: .byte %d' % (i, len(parts)) + ''.join(', $%02X,$%02X,$%02X,$%02X' % p for p in parts) + ' ; ' + n)
        return '\n'.join(L) + '\n'


def build_sprites():
    sp = Sprites()
    P_SHIP, P_HOT, P_ENE, P_MIR = 0, 1, 2, 3
    for t, nm in ((0, ''), (1, 'U'), (-1, 'D')):
        for f in (0, 1):
            sp.add('SHIP%s%d' % (nm, f), ship(f, t), P_SHIP)
    for t, nm in ((0, ''), (1, 'U'), (-1, 'D')):
        sp.add('MIRAGE%s' % nm, ship(1, t), P_MIR)
    sp.add('PSHOT', pshot(), P_SHIP); sp.add('MSHOT', pshot(), P_MIR)
    sp.add('PSHOT_U', pshot_diag(True), P_SHIP); sp.add('PSHOT_D', pshot_diag(False), P_SHIP)
    sp.add('EB0', ebullet(0), P_HOT); sp.add('EB1', ebullet(1), P_HOT)
    sp.add('EN0', ebullet_needle(0), P_MIR); sp.add('EN1', ebullet_needle(1), P_MIR)
    for k in range(4): sp.add('EXPL%d' % k, explosion(k), P_HOT)
    sp.add('SPARK0', spark(0), P_HOT); sp.add('SPARK1', spark(1), P_HOT)
    sp.add('ITEM0', item_power(0), P_HOT); sp.add('ITEM1', item_power(1), P_HOT)
    sp.add('BIG0', bigshot(0), P_HOT); sp.add('BIG1', bigshot(1), P_HOT)
    sp.add('HITDOT', hitdot(), P_HOT)
    sp.add('RING0', ring_piece(0), P_MIR); sp.add('RING1', ring_piece(1), P_MIR)
    sp.add('CURSOR', cursor(), P_HOT)
    # 敵 (table 1)
    for nm, fn in (('DRONE', e_drone), ('DART', e_dart), ('ORB', e_orb), ('TURRET', e_turret), ('WASP', e_wasp),
                   ('SHELL', e_shell), ('HEAVY', e_heavy), ('MINE', e_mine)):
        for k in (0, 1):
            sp.add('%s%d' % (nm, k), fn(k), P_ENE, table=1)
    for k in (0, 1):
        sp.add('TURRETV%d' % k, e_turret(k)[::-1], P_ENE, table=1)      # 天井用 (上下反転)
        sp.add('SHELLR%d' % k, e_shell(k)[:, ::-1], P_ENE, table=1)     # 右向き (盾が右)
    sp.add('POD0', b_pod(0), P_ENE, table=1); sp.add('POD1', b_pod(1), P_HOT, table=1)
    sp.add('JOINT', b_joint(), P_ENE, table=1)
    sp.add('CLAW0', b_claw(0), P_ENE, table=1); sp.add('CLAW1', b_claw(1), P_ENE, table=1)
    for k in range(3): sp.add('EYE%d' % k, b_eye(k), P_HOT, table=1)
    sp.add('SEG0', b_seg(0), P_ENE, table=1); sp.add('SEG1', b_seg(1), P_ENE, table=1)
    sp.add('BLADE0', b_blade(0), P_ENE, table=1); sp.add('BLADE1', b_blade(1), P_ENE, table=1)
    return sp


def sheet_preview(sp, pals, path):
    from gfxlib import NESRGB
    rows = []
    for n, parts, w, h in sp.frames:
        pass
    W = 16 * 8 * 2; im = np.zeros((16 * 8 * 2, W, 3), dtype=np.uint8) + 96
    for si, sh in enumerate(sp.sheets):
        for i, c in enumerate(sh.cells):
            x = (i % 16) * 8 + si * 128; y = (i // 16) * 16
            lut = np.array([[96, 96, 96]] + [NESRGB[c2] for c2 in pals[(0 if si == 0 else 2)]], dtype=np.uint8)
            im[y:y + 16, x:x + 8] = lut[c]
    Image.fromarray(im).resize((W * 3, im.shape[0] * 3), Image.NEAREST).save(path)
