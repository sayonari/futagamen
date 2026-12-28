#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""一枚絵の原画 (タイトル, 幕間, エンディング) を手続き的に描く．すべてオリジナル．
art/slots/<名前>.png があれば，自動生成の絵のかわりにその PNG を使う (差し替え枠)．"""
import numpy as np, random, math, os
from PIL import Image, ImageDraw
from art_common import paste_mask
import kana
from gfxlib import rgb_to_nes, reduce_colors

BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16.0

def sky(h, w, stops):
    """縦グラデーション (ベイヤーディザ)．stops = [(y, 色), ...]"""
    a = np.zeros((h, w), dtype=np.uint8)
    for y in range(h):
        c0, c1, t = stops[-1][1], stops[-1][1], 0.0
        for (y0, a0), (y1, a1) in zip(stops, stops[1:]):
            if y0 <= y < y1:
                c0, c1, t = a0, a1, (y - y0) / (y1 - y0); break
        if y < stops[0][0]: c0 = c1 = stops[0][1]
        for x in range(w):
            a[y, x] = c1 if t > BAYER[y & 3, x & 3] else c0
    return a

def stars(a, rnd, n, y1, cols=(0x30, 0x30, 0x21, 0x38)):
    for i in range(n):
        x, y = rnd.randrange(a.shape[1]), rnd.randrange(y1)
        a[y, x] = rnd.choice(cols)
        if rnd.random() < 0.12 and 1 < x < a.shape[1] - 2 and 1 < y < y1 - 2:
            a[y-1, x] = a[y+1, x] = a[y, x-1] = a[y, x+1] = 0x30

def draw_bird(a, cx, cy, s=1.0, flip=False, wing=0, simple=False):
    """大きな鳥 (主人公)．s=1 でおよそ 64x56"""
    im = Image.fromarray(a); d = ImageDraw.Draw(im)
    K, P, W, B, Dk = 0x0F, 0x25, 0x30, 0x27, 0x15
    if simple: Dk = P; B = W        # 色数を抑える版 (1 タイル 3 色に収める)
    f = -1 if flip else 1
    def E(x0, y0, x1, y1, **kw):
        xa, xb = cx + f * x0 * s, cx + f * x1 * s
        d.ellipse([min(xa, xb), cy + y0 * s, max(xa, xb), cy + y1 * s], **kw)
    def PL(pts, **kw): d.polygon([(cx + f * x * s, cy + y * s) for x, y in pts], **kw)
    PL([(-30, -4), (-44, -14), (-38, -2), (-46, 2), (-36, 6), (-42, 14), (-26, 10)], fill=Dk, outline=K)   # 尾
    PL([(-4, -26), (-10, -40), (0, -32), (2, -44), (8, -30), (14, -38), (12, -24)], fill=P, outline=K)      # 冠羽
    E(-30, -26, 30, 26, fill=P, outline=K)                 # 体
    E(-14, 0, 24, 24, fill=W)                              # おなか
    E(-30, -26, 30, 26, outline=K)
    PL([(26, -4), (44, 2), (26, 10)], fill=B, outline=K)    # くちばし
    E(8, -14, 20, 0, fill=W, outline=K); E(12, -11, 19, -3, fill=K); E(13, -10, 15, -8, fill=W)   # 目
    E(14, 4, 24, 10, fill=Dk)                              # ほっぺ
    if wing == 0: PL([(-22, -2), (2, -4), (6, 8), (-8, 18), (-24, 12)], fill=Dk, outline=K)
    else: PL([(-20, 0), (-26, -24), (-10, -30), (4, -6), (0, 6)], fill=Dk, outline=K)
    a[:] = np.asarray(im)

def clouds(a, rnd, y0, n, rmin, rmax, light, shade):
    im = Image.fromarray(a); d = ImageDraw.Draw(im); W = a.shape[1]
    for col, dy in ((shade, -3), (light, 0)):
        r2 = random.Random(rnd.random())
        for i in range(n):
            x = int((i + 0.5) * W / n) + r2.randint(-6, 6); r = r2.randint(rmin, rmax)
            for ox in (-W, 0, W):
                d.ellipse([x+ox-r, y0+dy-r*0.6, x+ox+r, y0+dy+r*0.6], fill=col)
    d.rectangle([0, y0 + 4, W, a.shape[0]], fill=light)
    a[:] = np.asarray(im)

def rainbow(a, cx, cy, r, cols=(0x16, 0x27, 0x38, 0x2A, 0x2C, 0x23), wdt=4):
    im = Image.fromarray(a); d = ImageDraw.Draw(im)
    for i, c in enumerate(cols):
        rr = r - i * wdt
        d.ellipse([cx-rr, cy-rr, cx+rr, cy+rr], outline=c, width=wdt)
    a[:] = np.asarray(im)

def logo(a, s, x, y, size, fill, edge, shadow=None, w=.2):
    m = kana.letters(s, size, w)
    if shadow is not None: paste_mask(a, m, x + 2, y + 2, shadow, outline=shadow)
    paste_mask(a, m, x, y, fill, outline=edge)
    return m.shape

def jtext(a, s, y, fill=0x30, edge=None, en=False, pitch=9):
    """中央そろえの1行．y=濁点の段の上端"""
    m = kana.line(s, en, 8 if en else pitch)
    paste_mask(a, m, (a.shape[1] - m.shape[1]) // 2, y, fill, outline=edge)

# ---------------------------------------------------------------- 各絵
def lsky(h, w, stops):
    """横縞ディザの縦グラデーション (ゲーム中の空と同じ作り)"""
    from art_common import vgrad_lines
    col = vgrad_lines(h, stops)
    return np.repeat(np.array(col, dtype=np.uint8)[:, None], w, axis=1)

def pic_title(en=False):
    rnd = random.Random(7)
    a = lsky(240, 256, [(0, 0x02), (40, 0x02), (88, 0x13), (120, 0x13), (160, 0x24), (184, 0x24), (212, 0x36)])
    stars(a, rnd, 60, 96, cols=(0x30, 0x30, 0x38))
    # 月を背にして飛ぶ
    im = Image.fromarray(a); d = ImageDraw.Draw(im)
    d.ellipse([150, 112, 238, 200], fill=0x30)
    a = np.asarray(im).copy()
    rainbow(a, 60, 262, 150, cols=(0x25, 0x38, 0x2C), wdt=6)
    draw_bird(a, 194, 156, 0.8, wing=1, simple=True)
    clouds(a, rnd, 212, 7, 14, 22, 0x30, 0x32)
    im = Image.fromarray(a); d = ImageDraw.Draw(im); d.ellipse([168, 197, 214, 228], fill=0x30); a = np.asarray(im).copy()      # 虹の足もとを雲で隠す
    logo(a, 'FAMILY', 12, 12, 36, 0x30, 0x0F, 0x0F, .25)
    logo(a, 'BIRD', 34, 54, 38, 0x30, 0x0F, 0x0F, .25)
    logo(a, '3', 188, 30, 58, 0x25, 0x0F, 0x0F, .26)
    jtext(a, 'The Search for the Note Stars' if en else 'おんぷの ほしを さがして', 94, 0x30, 0x0F, en, 10)
    from art_common import text_mask
    m = text_mask('PUSH START')
    paste_mask(a, m, 88, 208, 0x02)
    return a

def story_page(lines, top_fn, en=False, bgcol=0x0F):
    """上 2/3 が絵, 下が文章の幕間ページ"""
    a = np.full((240, 256), bgcol, dtype=np.uint8)
    top = np.full((144, 256), bgcol, dtype=np.uint8)
    top_fn(top)
    a[8:152, :] = top
    a[6:8, :] = 0x30; a[152:154, :] = 0x30
    y = 158
    for ln in lines:
        jtext(a, ln, y, 0x30, en=en)
        y += 19
    return a

def _intro1(t):
    rnd = random.Random(3)
    t[:] = sky(144, 256, [(0, 0x02), (60, 0x12), (120, 0x23), (144, 0x35)])
    stars(t, rnd, 60, 90)
    # 五線譜の流れ星
    im = Image.fromarray(t); d = ImageDraw.Draw(im)
    for k in range(5):
        pts = [(x, 50 + k * 6 + 14 * math.sin(x / 40.0)) for x in range(0, 257, 4)]
        d.line(pts, fill=0x30)
    for (x, c) in ((40, 0x38), (88, 0x25), (140, 0x2C), (190, 0x38), (228, 0x2A)):
        yy = 50 + 12 + 14 * math.sin(x / 40.0)
        d.ellipse([x-5, yy-4, x+5, yy+4], fill=c, outline=0x0F); d.line([x+5, yy, x+5, yy-18], fill=0x0F, width=2)
    t[:] = np.asarray(im)
    clouds(t, rnd, 128, 6, 14, 20, 0x30, 0x32)

def _intro2(t):
    rnd = random.Random(4)
    t[:] = sky(144, 256, [(0, 0x0F), (70, 0x02), (144, 0x03)])
    stars(t, rnd, 25, 100, cols=(0x00, 0x10, 0x02))
    im = Image.fromarray(t); d = ImageDraw.Draw(im)
    for (cx, cy, r) in ((70, 52, 30), (112, 44, 38), (160, 54, 32), (196, 62, 22)):
        d.ellipse([cx-r, cy-r*0.7, cx+r, cy+r*0.7], fill=0x13, outline=0x0F)
    d.ellipse([92, 36, 108, 52], fill=0x30, outline=0x0F); d.ellipse([98, 42, 106, 50], fill=0x0F)
    d.ellipse([132, 36, 148, 52], fill=0x30, outline=0x0F); d.ellipse([134, 42, 142, 50], fill=0x0F)
    d.line([88, 30, 110, 38], fill=0x0F, width=2); d.line([152, 30, 130, 38], fill=0x0F, width=2)
    d.arc([104, 56, 136, 76], 200, 340, fill=0x0F, width=2)
    t[:] = np.asarray(im)
    draw_bird(t, 60, 112, 0.5)

def _mid(t):
    rnd = random.Random(5)
    t[:] = sky(144, 256, [(0, 0x0F), (90, 0x01), (144, 0x11)])
    stars(t, rnd, 80, 130)
    im = Image.fromarray(t); d = ImageDraw.Draw(im)
    d.ellipse([150, 14, 230, 94], fill=0x38, outline=0x0F); d.ellipse([170, 8, 240, 78], fill=0x0F)
    t[:] = np.asarray(im)
    stars(t, rnd, 30, 100)
    draw_bird(t, 84, 84, 0.8, wing=1)

def _end1(t):
    rnd = random.Random(6)
    t[:] = sky(144, 256, [(0, 0x12), (60, 0x23), (110, 0x25), (144, 0x37)])
    stars(t, rnd, 60, 70, cols=(0x30, 0x38))
    rainbow(t, 128, 170, 140, wdt=5)
    clouds(t, rnd, 130, 6, 14, 22, 0x30, 0x32)
    draw_bird(t, 128, 84, 0.8, wing=1)

def _end2(t):
    rnd = random.Random(8)
    t[:] = sky(144, 256, [(0, 0x21), (80, 0x31), (144, 0x30)])
    rainbow(t, 128, 200, 170, wdt=5)
    clouds(t, rnd, 128, 6, 14, 22, 0x30, 0x32)
    draw_bird(t, 80, 76, 0.7, wing=0); draw_bird(t, 180, 70, 0.45, flip=True, wing=1)

TEXT = dict(
    intro1=(['ここは うたが だいすきな ほしの くに．', 'よぞらには いつも「おんぷの ほし」が', 'きらきらと ながれていました．'], ['This is a land of stars', 'that love to sing. Each night', 'the Note Stars drift by.']),
    intro2=(['ところが あるよる おとを たべる くも', '「モヤ」が ほしを のみこんでしまいます．', 'ピヨは ほしを さがす たびに でました．'], ['One night the cloud Moya,', 'eater of sounds, swallows', 'them. Piyo flies after them.']),
    mid=(['どうくつの ぬしを おいはらった ピヨ．', 'のこりの ほしは そらの ずっと うえ，', 'うちゅうの むこうに あるようです．'], ['Piyo beats the cave monster.', 'The other stars lie far above,', 'beyond outer space.']),
    end1=(['おんぷの ほしが そらに もどりました．', 'ほしの くにに また うたごえが', 'ひびきはじめます．'], ['The Note Stars are home again,', 'and the land of stars', 'is filled with song.']),
    end2=(['あそんでくれて ありがとう！', '', ''], ['Thank you for playing!', '', '']))

def pictures(en=False):
    """(名前, 絵) の列．表示順は scene.s の表と合わせる"""
    k = 1 if en else 0
    return [('title', pic_title(en))] + [(n, story_page(TEXT[n][k], f, en)) for n, f in (('intro1', _intro1), ('intro2', _intro2), ('mid', _mid), ('end1', _end1), ('end2', _end2))]

def load_slot(name, default, slotdir):
    """art/slots/<name>.png があればそれを NES 色へ減色して使う"""
    p = os.path.join(slotdir, name + '.png')
    if not os.path.exists(p): return default, False
    im = Image.open(p).convert('RGB').resize((256, 240), Image.LANCZOS)
    return reduce_colors(rgb_to_nes(im), 13), True
