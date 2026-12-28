#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""ステージごとの原画 (空, 障害物タイル, 手前の帯) を手続き的に描く．すべてオリジナル．
画素値は NES の色番号．255 は「背景色 (透明)」を表す"""
import numpy as np, random, math
from PIL import Image, ImageDraw
from art_common import vgrad_lines

T = 255  # 透明 (背景色)
HUD_PAL = [0x30, 0x25, 0x0F]

def _blobs(img, rnd, y0, color, n, rmin, rmax, yj=3, squash=0.7):
    """横に循環する雲のかたまり"""
    d = ImageDraw.Draw(img)
    W = img.width
    for i in range(n):
        x = int((i + rnd.random() * 0.8) * W / n); r = rnd.randint(rmin, rmax); y = y0 + rnd.randint(-yj, yj)
        for ox in (-W, 0, W):
            d.ellipse([x + ox - r, y - int(r * squash), x + ox + r, y + int(r * squash)], fill=color)

def _arr(img): return np.asarray(img, dtype=np.uint8).copy()

# ---------------------------------------------------------------- 障害物
def obst_pipe(dark, mid, light, ring):
    """金管 (パイプ)．32x32 = 列 [左, 中0, 中1, 右] x 行 [床の上端, 胴0, 胴1, 天井の下端]"""
    a = np.full((32, 32), T, dtype=np.uint8)
    shade = [dark, dark, mid, mid, light, light, light, mid, mid, mid, mid, mid, mid, mid, mid, mid,
             mid, mid, mid, mid, mid, mid, mid, mid, mid, mid, dark, mid, mid, dark, dark, dark]
    for y in range(8, 24):
        for x in range(3, 29):
            a[y, x] = shade[x]
        if y % 16 == 15 or y % 16 == 8:
            for x in range(3, 29): a[y, x] = ring if shade[x] != dark else dark
        a[y, 3] = dark; a[y, 28] = dark
    for (r0, flip) in ((0, False), (24, True)):
        for yy in range(8):
            y = r0 + (7 - yy if flip else yy)
            for x in range(32):
                c = shade[x]
                if yy == 0 or yy == 7: c = dark
                elif yy == 1: c = light if 2 < x < 29 else dark
                elif yy == 6: c = ring if shade[x] != dark else dark
                if x == 0 or x == 31: c = dark
                a[y, x] = c
        for (x, yy) in ((0, 0), (31, 0), (0, 7), (31, 7)):
            a[r0 + yy, x] = T
    return a

def obst_column(dark, mid, light, g1, g2, g3):
    """大理石の円柱 (縦溝つき) + 金の台座．32x32 = 列 [左, 中0, 中1, 右] x 行 [床の上端, 胴0, 胴1, 天井の下端]．
    空のグラデーションの上に立つので，透明な画素を作らず 32px 幅いっぱいに描く"""
    a = np.zeros((32, 32), dtype=np.uint8)
    flute = [light, light, light, mid, mid, dark, light, light]
    for y in range(32):
        for x in range(32):
            a[y, x] = flute[x % 8]
        a[y, 0] = dark; a[y, 1] = mid; a[y, 31] = dark; a[y, 30] = mid; a[y, 29] = mid
    for (r0, flip) in ((0, False), (24, True)):
        for yy in range(8):
            y = r0 + (7 - yy if flip else yy)
            for x in range(32):
                if yy == 0 or yy == 4: c = g1
                elif yy == 1: c = g3
                elif yy in (2, 3): c = g2 if (x // 2) % 4 else g3
                elif yy == 5: c = light
                elif yy == 6: c = mid
                else: c = dark
                if x in (0, 31) and yy <= 4: c = g1
                a[y, x] = c
    return a

def obst_building(wall, wall2, lit, dim):
    a = np.full((32, 32), wall, dtype=np.uint8)
    rnd = random.Random(5)
    for ty in range(4):
        for tx in range(4):
            c = lit if (tx + ty * 3) % 3 != 1 else dim
            for y in range(2, 6):
                for x in range(2, 6):
                    a[ty*8+y, tx*8+x] = c
            a[ty*8+2, tx*8+2:tx*8+6] = c
            a[ty*8+4, tx*8+2:tx*8+6] = wall2 if c == dim else c
    a[:, 0] = wall2; a[:, 1] = wall2; a[:, 31] = dim; a[:, 30] = wall2
    # 屋上 (床の上端) と 底 (天井の下端)
    a[0, :] = T; a[1, :] = dim; a[2, :] = wall2; a[3, :] = wall
    a[0, 4:6] = dim; a[0, 12] = dim; a[0, 20:23] = wall2; a[0, 27] = lit
    for x in range(32):
        for y in range(2, 6):
            if a[y, x] in (lit, dim) and y < 4: a[y, x] = wall
    a[31, :] = T; a[30, :] = dim; a[29, :] = wall2
    for x in range(2, 32, 8): a[31, x:x+2] = wall2
    return a

def obst_rock(c1, c2, c3, k1, k2, k3, seed=3):
    """岩 + 水晶．c1<c2<c3 が岩, k1-k3 が水晶"""
    rnd = random.Random(seed)
    tex = np.full((16, 16), c1, dtype=np.uint8)
    for i in range(22):
        x, y = rnd.randrange(16), rnd.randrange(16); w = rnd.randint(2, 4)
        for k in range(w):
            tex[y, (x + k) % 16] = c2
            if k < w - 1: tex[(y + 1) % 16, (x + k + 1) % 16] = c2
    for i in range(7):
        x, y = rnd.randrange(16), rnd.randrange(16)
        tex[y, x] = c3; tex[y, (x + 1) % 16] = c3
    a = np.zeros((32, 32), dtype=np.uint8)
    for y in range(32):
        for x in range(32):
            a[y, x] = tex[y % 16, x % 16]
    # 左右の縁
    for y in range(32):
        j = rnd.randint(0, 1)
        a[y, 0:j] = T; a[y, j] = c3 if y % 3 else c2
        j = rnd.randint(0, 1)
        a[y, 32-j:] = T; a[y, 31-j] = c1
    # 上端 (床): でこぼこ + 水晶
    for x in range(32):
        hgt = [1, 0, 0, 1, 2, 1, 0, 0][x % 8]
        a[0:hgt, x] = T; a[hgt, x] = c3; a[hgt+1, x] = c2
    def crystal(cx, base, up, hgt):
        for i in range(hgt):
            y = base - i if up else base + i
            w = 2 if i < hgt - 2 else (1 if i < hgt - 1 else 0)
            for x in range(cx - w, cx + w + 1):
                if 0 <= x < 32 and 0 <= y < 32:
                    a[y, x] = k3 if x == cx - w + (1 if w else 0) and w else (k2 if x <= cx else k1)
    crystal(11, 5, True, 6); crystal(21, 6, True, 5)
    # 下端 (天井): つらら
    for x in range(32):
        hgt = [2, 1, 0, 1, 3, 2, 1, 0][x % 8]
        a[32-hgt:, x] = T
        if hgt < 8: a[31-hgt, x] = c1
    crystal(12, 26, False, 6); crystal(22, 25, False, 5)
    return a

def obst_metal(d, m, l, neon, neon2):
    a = np.full((32, 32), m, dtype=np.uint8)
    for y in range(32):
        for x in range(32):
            if x in (0, 31): a[y, x] = d
            elif x in (1, 2): a[y, x] = l
            elif x in (29, 30): a[y, x] = d
            elif x in (15, 16): a[y, x] = neon if (y // 2) % 4 != 3 else neon2
            elif x in (14, 17): a[y, x] = d
            if y % 16 == 0 and 2 < x < 29 and x not in (14, 15, 16, 17): a[y, x] = d
            if y % 16 == 1 and 2 < x < 29 and x not in (14, 15, 16, 17): a[y, x] = l
    for (cx, cy) in ((6, 12), (24, 12), (6, 20), (24, 20)):
        a[cy, cx] = l; a[cy+1, cx] = d
    for r0, flip in ((0, False), (24, True)):
        for yy in range(8):
            y = r0 + (7 - yy if flip else yy)
            for x in range(32):
                c = m
                if yy == 0: c = T if (x < 2 or x > 29) else d
                elif yy == 1: c = l if 1 < x < 30 else d
                elif yy in (3, 4): c = neon if (x // 4) % 2 == 0 else neon2
                elif yy in (2, 5): c = d
                elif yy == 7: c = d
                if x in (0, 31) and yy > 0: c = d
                a[y, x] = c
    return a

def obst_rainbow(colsA, colsB, edge):
    """虹色の水晶柱．偶数行は colsA (3色), 奇数行は colsB (3色) の縞"""
    a = np.zeros((32, 32), dtype=np.uint8)
    for y in range(32):
        cols = colsA if (y // 8) % 2 == 1 else colsB
        yy = y % 8
        c = cols[0] if yy < 3 else (cols[1] if yy < 6 else cols[2])
        for x in range(32):
            a[y, x] = c
            # 斜めのきらめき
            if (x + y) % 16 == 0 or (x + y) % 16 == 1: a[y, x] = cols[2] if c != cols[2] else cols[1]
        a[y, 0] = edge; a[y, 31] = edge
        a[y, 1] = cols[2]
    for x in range(32):
        k = abs((x % 16) - 8)            # 上端・下端はぎざぎざ (結晶の先)
        hgt = max(0, k - 3)
        a[0:hgt, x] = T; a[hgt, x] = edge
        a[32-hgt:, x] = T; a[31-hgt, x] = edge
    return a

def obst_tiles(block):
    """32x32 のブロック -> 16 タイル分の絵 (8 x 128)．
    番号: 0-3 胴 [(行&1)*2 + (列&1)], 4,5 左縁, 6,7 右縁, 8-11 天井の下端 [左,中0,中1,右], 12-15 床の上端"""
    def t(r, c): return block[r*8:r*8+8, c*8:c*8+8]
    order = [t(1, 1), t(1, 2), t(2, 1), t(2, 2), t(1, 0), t(2, 0), t(1, 3), t(2, 3),
             t(3, 0), t(3, 1), t(3, 2), t(3, 3), t(0, 0), t(0, 1), t(0, 2), t(0, 3)]
    return np.concatenate(order, axis=1)

# ---------------------------------------------------------------- ボス (96x80)
def boss_bat(d1, d2, d3, eye, fang):
    """洞くつのぬし: 大コウモリ"""
    im = Image.new('L', (96, 80), T); d = ImageDraw.Draw(im)
    for sgn in (-1, 1):
        cx = 48 + sgn * 6
        pts = [(cx, 26), (cx + sgn * 20, 6), (cx + sgn * 41, 12), (cx + sgn * 40, 34), (cx + sgn * 32, 28),
               (cx + sgn * 30, 46), (cx + sgn * 22, 38), (cx + sgn * 18, 54), (cx + sgn * 8, 44)]
        d.polygon(pts, fill=d1, outline=d2)
        d.line([(cx, 26), (cx + sgn * 40, 34)], fill=d2); d.line([(cx, 26), (cx + sgn * 30, 46)], fill=d2)
        d.polygon([(48 + sgn * 10, 22), (48 + sgn * 20, 2), (48 + sgn * 24, 24)], fill=d2, outline=d3)
    d.ellipse([24, 18, 72, 70], fill=d2, outline=d3)
    d.ellipse([34, 44, 62, 68], fill=d3)
    for sgn in (-1, 1):
        ex = 48 + sgn * 11
        d.ellipse([ex - 7, 28, ex + 7, 42], fill=eye)
        d.ellipse([ex - 2 - sgn * 2, 33, ex + 3 - sgn * 2, 40], fill=T)
        d.line([(ex - sgn * 8, 30), (ex + sgn * 8, 24)], fill=T, width=3)
    d.rectangle([38, 50, 58, 52], fill=T)
    d.polygon([(40, 52), (43, 60), (46, 52)], fill=fang); d.polygon([(50, 52), (53, 60), (56, 52)], fill=fang)
    d.polygon([(34, 70), (38, 78), (42, 70)], fill=d1); d.polygon([(54, 70), (58, 78), (62, 70)], fill=d1)
    return _arr(im)

def boss_star(body, rim1, rim2, rim3, eye, iris):
    """さいごの相手: 光をのみこむ黒い星"""
    im = Image.new('L', (96, 80), T); d = ImageDraw.Draw(im)
    def star(r1, r2, **kw):
        pts = []
        for i in range(16):
            r = r1 if i % 2 == 0 else r2
            a = i * math.pi / 8 - math.pi / 2
            pts.append((48 + r * 1.15 * math.cos(a), 40 + r * math.sin(a)))
        d.polygon(pts, **kw)
    star(39, 25, fill=rim1); star(36, 23, fill=rim2); star(33, 21, fill=rim3); star(30, 19, fill=body)
    d.ellipse([28, 24, 68, 56], fill=body)
    d.ellipse([34, 28, 62, 52], fill=eye)
    d.ellipse([40, 31, 56, 49], fill=iris); d.ellipse([44, 35, 52, 45], fill=body)
    d.rectangle([45, 36, 46, 37], fill=eye)
    d.polygon([(30, 22), (66, 30), (66, 26), (34, 16)], fill=body)
    return _arr(im)

# ---------------------------------------------------------------- ステージ定義
def stage_defs():
    S = []
    # ===== 1: そよかぜの空 =====
    st = dict(name='SKY', bg=0x21, hud=HUD_PAL)
    st['sky'] = vgrad_lines(176, [(0, 0x21), (96, 0x21), (150, 0x31), (176, 0x31)])
    st['blank_sky'] = False
    st['obst'] = obst_column(0x22, 0x32, 0x30, 0x17, 0x27, 0x38)
    rnd = random.Random(11)
    a = Image.new('L', (256, 24), T)
    _blobs(a, rnd, 13, 0x31, 9, 9, 13); _blobs(a, rnd, 19, 0x30, 8, 10, 14)
    ImageDraw.Draw(a).rectangle([0, 20, 255, 23], fill=0x30)
    b = Image.new('L', (256, 16), 0x30)
    bb = Image.new('L', (256, 16), T); _blobs(bb, rnd, 12, 0x32, 5, 12, 18, 2, 0.5)
    b = np.where(_arr(bb) == T, 0x30, _arr(bb))
    st['top'] = None
    st['bot'] = np.concatenate([_arr(a), b], axis=0)      # 行 25-29
    st['sprpal3'] = [0x31, 0x30, 0x3C]
    st['bands'] = [(25, 'x15'), (28, 'x2')]
    S.append(st)
    # ===== 2: ゆうやけの街 =====
    st = dict(name='TOWN', bg=0x26, hud=HUD_PAL)
    st['sky'] = vgrad_lines(176, [(0, 0x15), (40, 0x26), (100, 0x26), (160, 0x37), (176, 0x37)])
    st['blank_sky'] = False
    st['obst'] = obst_building(0x03, 0x0F, 0x28, 0x13)
    rnd = random.Random(21)
    a = np.full((24, 256), T, dtype=np.uint8)
    x = 0
    while x < 256:
        w = rnd.choice([16, 16, 24, 32]); h = rnd.randint(8, 22)
        if x + w > 256: w = 256 - x
        a[24-h:, x:x+w] = 0x13
        a[24-h:, x+w-1] = 0x03
        for wy in range(24 - h + 2, 23, 4):
            for wx in range(x + 2, x + w - 3, 4):
                if rnd.random() < 0.55: a[wy:wy+2, wx:wx+2] = 0x28
        x += w
    b = np.full((16, 256), 0x03, dtype=np.uint8)
    x = 0
    while x < 256:
        w = rnd.choice([24, 32, 40]); h = rnd.randint(8, 15)
        if x + w > 256: w = 256 - x
        b[0:16-h, x:x+w] = 0x13 if False else b[0:16-h, x:x+w]
        b[16-h:, x:x+w] = 0x0F
        b[16-h, x:x+w] = 0x03
        for wx in range(x + 3, x + w - 4, 6):
            if rnd.random() < 0.5: b[16-h+3:16-h+5, wx:wx+3] = 0x28
        x += w
    b[0:1, :] = np.where(b[0:1, :] == 0x03, 0x13, b[0:1, :])
    st['top'] = None
    st['bot'] = np.concatenate([a, b], axis=0)
    st['sprpal3'] = [0x15, 0x37, 0x30]
    st['bands'] = [(25, 'x15'), (28, 'x2')]
    S.append(st)
    # ===== 3: クリスタルの洞くつ =====
    st = dict(name='CAVE', bg=0x0F, hud=HUD_PAL)
    st['sky'] = None; st['blank_sky'] = True
    st['obst'] = obst_rock(0x0C, 0x1C, 0x2C, 0x14, 0x24, 0x34)
    rnd = random.Random(31)
    top = np.full((16, 256), T, dtype=np.uint8)
    for x in range(256):
        k = x % 32
        h = int(4 + 9 * abs(math.sin(x * math.pi / 32.0)) ** 0.6 + (2 if (x // 3) % 2 else 0))
        top[0:h, x] = 0x0C
        if h > 1: top[h-1, x] = 0x1C
    for cx in range(16, 256, 64):
        for i in range(9):
            w = max(0, 2 - i // 3)
            top[4+i, cx-w:cx+w+1] = 0x24 if i < 6 else 0x34
            top[4+i, cx-w] = 0x14
    a = np.full((24, 256), T, dtype=np.uint8)
    for x in range(256):
        h = int(5 + 10 * abs(math.sin((x + 20) * math.pi / 40.0)) ** 0.7 + (1 if (x // 2) % 2 else 0))
        a[24-h:, x] = 0x0C; a[24-h, x] = 0x2C
        if h > 3: a[24-h+1, x] = 0x1C
    for cx in range(20, 256, 40):
        hh = rnd.randint(8, 14)
        for i in range(hh):
            w = max(0, min(3, (hh - i) // 3))
            a[23-i, max(0, cx-w):cx+w+1] = 0x24
            a[23-i, max(0, cx-w)] = 0x34
            a[23-i, min(255, cx+w)] = 0x14
    b = np.full((16, 256), 0x0C, dtype=np.uint8)       # 地底湖
    for y in range(16):
        for x in range(256):
            v = math.sin(x * math.pi / 16 + y * 1.3) + math.sin(x * math.pi / 64 + y * 0.5)
            b[y, x] = 0x2C if v > 1.2 else (0x1C if v > 0.2 else 0x0C)
    b[0, :] = 0x2C
    st['top'] = top                                     # 行 3-4
    st['bot'] = np.concatenate([a, b], axis=0)
    st['sprpal3'] = [0x1C, 0x2C, 0x34]
    st['bands'] = [(3, 'x15'), (5, 'x1'), (25, 'x15'), (28, 'x2w')]
    st['boss'] = boss_bat(0x14, 0x24, 0x34, 0x30, 0x30)
    S.append(st)
    # ===== 4: ほしぞらの宇宙 =====
    st = dict(name='SPACE', bg=0x0F, hud=HUD_PAL)
    st['sky'] = None; st['blank_sky'] = True
    st['obst'] = obst_metal(0x00, 0x10, 0x30, 0x2C, 0x1C)
    rnd = random.Random(41)
    a = np.full((24, 256), T, dtype=np.uint8)
    for x in range(256):
        h = int(9 + 5 * math.sin(x * math.pi / 64) + 3 * math.sin(x * math.pi / 16 + 1))
        a[24-h:, x] = 0x00; a[24-h, x] = 0x10
    im = Image.fromarray(a); d = ImageDraw.Draw(im)
    for i in range(9):
        cx = rnd.randrange(256); cy = rnd.randint(16, 22); r = rnd.randint(3, 6)
        for ox in (-256, 0, 256):
            d.ellipse([cx+ox-r, cy-r//2, cx+ox+r, cy+r//2], fill=0x0F, outline=0x10)
    a = _arr(im)
    b = np.full((16, 256), 0x10, dtype=np.uint8)
    im = Image.fromarray(b); d = ImageDraw.Draw(im)
    for i in range(7):
        cx = rnd.randrange(256); cy = rnd.randint(5, 12); r = rnd.randint(5, 10)
        for ox in (-256, 0, 256):
            d.ellipse([cx+ox-r, cy-r//2, cx+ox+r, cy+r//2], fill=0x00, outline=0x30)
    b = _arr(im); b[0, :] = 0x30
    st['top'] = None
    st['bot'] = np.concatenate([a, b], axis=0)
    st['sprpal3'] = [0x11, 0x30, 0x2C]
    st['bands'] = [(25, 'x15'), (28, 'x3')]
    S.append(st)
    # ===== 5: にじの空 =====
    st = dict(name='RAINBOW', bg=0x02, hud=HUD_PAL)
    st['sky'] = None; st['blank_sky'] = True
    st['obst'] = obst_rainbow([0x16, 0x27, 0x38], [0x2A, 0x2C, 0x23], 0x30)
    rnd = random.Random(51)
    a = np.full((24, 256), T, dtype=np.uint8)          # 虹の道 (4px x 6色, 斜めの切れ目で動きを見せる)
    cols = [0x16, 0x27, 0x38, 0x2A, 0x2C, 0x23]
    for y in range(24):
        for x in range(256):
            if (x + y) % 32 < 2: continue
            a[y, x] = cols[y // 4]
    im = Image.new('L', (256, 16), T)
    _blobs(im, rnd, 9, 0x25, 8, 9, 13, 2, 0.6); _blobs(im, rnd, 13, 0x30, 7, 10, 14, 2, 0.6)
    b = _arr(im); b[13:, :] = 0x30
    st['top'] = None
    st['bot'] = np.concatenate([a, b], axis=0)
    st['sprpal3'] = [0x23, 0x30, 0x2C]
    st['bands'] = [(25, 'x15'), (28, 'x2')]
    st['boss'] = boss_star(0x0F, 0x16, 0x27, 0x38, 0x30, 0x25)
    S.append(st)
    return S
