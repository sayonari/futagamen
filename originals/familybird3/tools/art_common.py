#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""共通の原画: 8x8 フォント, HUD アイコン, スプライト (すべてこのファイル内で描いたオリジナル)"""
import numpy as np
from PIL import Image, ImageDraw
from gfxlib import tile_bytes

# ------------------------------------------------------------ 5x7 フォント
FONT = {
 '0': '0E 11 13 15 19 11 0E', '1': '04 0C 04 04 04 04 0E', '2': '0E 11 01 02 04 08 1F', '3': '1F 02 04 02 01 11 0E',
 '4': '02 06 0A 12 1F 02 02', '5': '1F 10 1E 01 01 11 0E', '6': '06 08 10 1E 11 11 0E', '7': '1F 01 02 04 08 08 08',
 '8': '0E 11 11 0E 11 11 0E', '9': '0E 11 11 0F 01 02 0C',
 'A': '0E 11 11 1F 11 11 11', 'B': '1E 11 11 1E 11 11 1E', 'C': '0E 11 10 10 10 11 0E', 'D': '1C 12 11 11 11 12 1C',
 'E': '1F 10 10 1E 10 10 1F', 'F': '1F 10 10 1E 10 10 10', 'G': '0E 11 10 17 11 11 0F', 'H': '11 11 11 1F 11 11 11',
 'I': '0E 04 04 04 04 04 0E', 'J': '07 02 02 02 02 12 0C', 'K': '11 12 14 18 14 12 11', 'L': '10 10 10 10 10 10 1F',
 'M': '11 1B 15 15 11 11 11', 'N': '11 11 19 15 13 11 11', 'O': '0E 11 11 11 11 11 0E', 'P': '1E 11 11 1E 10 10 10',
 'Q': '0E 11 11 11 15 12 0D', 'R': '1E 11 11 1E 14 12 11', 'S': '0F 10 10 0E 01 01 1E', 'T': '1F 04 04 04 04 04 04',
 'U': '11 11 11 11 11 11 0E', 'V': '11 11 11 11 11 0A 04', 'W': '11 11 11 15 15 15 0A', 'X': '11 11 0A 04 0A 11 11',
 'Y': '11 11 11 0A 04 04 04', 'Z': '1F 01 02 04 08 10 1F',
 '-': '00 00 00 1F 00 00 00', '!': '04 04 04 04 04 00 04', '.': '00 00 00 00 00 0C 0C', '*': '00 11 0A 04 0A 11 00',
 ':': '00 0C 0C 00 0C 0C 00', '/': '01 01 02 04 08 10 10', '?': '0E 11 01 02 04 00 04', ' ': '00 00 00 00 00 00 00',
 "'": '04 04 08 00 00 00 00', ',': '00 00 00 00 0C 04 08', '+': '00 04 04 1F 04 04 00',
}

def glyph(ch, bold=True):
    """8x8 の 0/1 配列 (左上 1px 空け)"""
    g = np.zeros((8, 8), dtype=np.uint8)
    rows = [int(h, 16) for h in FONT[ch].split()]
    for y, r in enumerate(rows):
        for x in range(5):
            if r & (0x10 >> x):
                g[y, x+1] = 1
                if bold: g[y, x+2] = 1
    return g

def text_mask(s, bold=True):
    """文字列 -> (8, 8*len) の 0/1 配列"""
    return np.concatenate([glyph(c, bold) for c in s], axis=1)

ICONS = {
 'heart': ["........", ".22.22..", "2212222.", "2122222.", "2222222.", ".22222..", "..222...", "...2...."],
 'heart0': ["........", ".22.22..", "2..2..2.", "2.....2.", "2.....2.", ".2...2..", "..2.2...", "...2...."],
 'gfull': ["........", "2222222.", "2111112.", "2111112.", "2111112.", "2111112.", "2222222.", "........"],
 'gempty': ["........", "2222222.", "2.....2.", "2.....2.", "2.....2.", "2.....2.", "2222222.", "........"],
 'pempty': ["........", "........", "........", "22222222", "22222222", "........", "........", "........"],
 'pfull': ["........", "........", "11111111", "11111111", "11111111", "11111111", "........", "........"],
 'phead': ["..11....", ".1111...", "111121..", "1111111.", "111111..", ".1111...", "..11....", "........"],
 'flag': [".1......", ".1222...", ".122222.", ".1222...", ".1......", ".1......", ".1......", "111....."],
 'star': ["...1....", "...1....", "..111...", "1111111.", ".11111..", ".11.11..", "11...11.", "........"],
 'note': ["...111..", "...1.11.", "...1..1.", "...1....", ".111....", "1111....", "1111....", ".11....."],
 'bfull': ["........", "2222222.", "2222222.", "2222222.", "2222222.", "2222222.", "........", "........"],
 'bempty': ["........", "........", "........", ".22222..", "........", "........", "........", "........"],
}
ICON_ORDER = ['heart', 'heart0', 'gfull', 'gempty', 'pempty', 'pfull', 'phead', 'flag', 'star', 'note', 'bfull', 'bempty']
ICON_BASE = 0x80

def build_font_bank():
    """HUD 用の 4KB バンク (256 タイル)．色 1=白, 2=ピンク, 3=黒 (文字の地)．
    タイル番号 = ASCII コード．$80- はアイコン．タイル 0 は空白"""
    bank = bytearray(4096)
    def put(i, px): bank[i*16:i*16+16] = tile_bytes(px)
    for ch in FONT:
        g = glyph(ch)
        px = np.where(g == 1, 1, 3)
        put(ord(ch), px)
    for k, name in enumerate(ICON_ORDER):
        px = np.full((8, 8), 3, dtype=np.uint8)
        for y, r in enumerate(ICONS[name]):
            for x, c in enumerate(r):
                if c != '.': px[y, x] = int(c)
        put(ICON_BASE + k, px)
    # $60-$7F: 地が透明の文字 (白 + 黒い影) : 数字と一部の記号
    for k, ch in enumerate('0123456789ABCDEFGHIJKLMNOPQRSTUV'):
        g = glyph(ch)
        px = np.zeros((8, 8), dtype=np.uint8)
        for y in range(8):
            for x in range(8):
                if g[y, x]: px[y, x] = 1
                elif y > 0 and x > 0 and g[y-1, x-1]: px[y, x] = 3
        put(0xC0 + k, px)
    return bytes(bank)

# ------------------------------------------------------------ スプライト
# 文字の意味:  . 透明 / # 色1 (輪郭) / o 色2 / w 色3      … 本体レイヤ
#             Y 色1 / y 色2 / L 色3                       … 重ねレイヤ (別パレット)
BIRD_A = [  # 羽: 中
"......#.#.......",
".....#o#o#......",
"....#oo#o#......",
"...##oooo###....",
"..#oooooooooo#..",
".#ooooooooo#oo#.",
".#oooooooo#w#o#.",
"#ooooooooo###ooY",
"#o###ooooooooyyy",
"#o#oo##ooowwoYY.",
".##oooo#owwwww#.",
".#o####owwwww#..",
"..#ooowwwwww#...",
"...##wwwww##....",
".....#####......",
"................",
]
BIRD_B = [  # 羽: 上
"......#.#.......",
".....#o#o#......",
"..##.#oo#o#.....",
".#oo###ooo###...",
".#ooooo#ooooo#..",
".#oooo#oooo#oo#.",
"..#ooo#ooo#w#o#.",
"#o#####ooo###ooY",
"#oooooooooooooyyy",
"#oooooooowwooYY.",
".#ooooooowwwww#.",
".#ooooowwwwww#..",
"..#ooowwwwww#...",
"...##wwwww##....",
".....#####......",
"................",
]
BIRD_C = [  # 羽: 下
"......#.#.......",
".....#o#o#......",
"....#oo#o#......",
"...##oooo###....",
"..#oooooooooo#..",
".#ooooooooo#oo#.",
".#oooooooo#w#o#.",
"#ooooooooo###ooY",
"#o#####oooooooyyy",
"#o#ooo#oowwooYY.",
".#o#oo#owwwwww#.",
".#o#oo#wwwwww#..",
"..#o##wwwwww#...",
"...#.#wwww##....",
".....#####......",
"................",
]
BIRD_HURT = [
"......#.#.......",
".....#o#o#......",
"....#oo#o#......",
"...##oooo###....",
"..#oooooooooo#..",
".#oooooooo#o#o#.",
".#ooooooooo#oo#.",
"#ooooooooo#o#ooY",
"#o###ooooooooyyy",
"#o#oo##ooowwoyyY",
".##oooo#owwwwYY.",
".#o####owwwww#..",
"..#ooowwwwww#...",
"...##wwwww##....",
".....#####......",
"................",
]
STAR_A = [
".......YY.......",
".......YY.......",
"......YyyY......",
"......YyyY......",
".....YyyyyY.....",
"YYYYYYyLLyYYYYYY",
"YyyyyyyLLyyyyyyY",
".YyyyyLLLLyyyyY.",
"..YyyyLLLLyyyY..",
"...YyyyLLyyyY...",
"...YyyyyyyyyY...",
"..YyyyyYYyyyyY..",
"..YyyyY..YyyyY..",
".YyyYY....YYyyY.",
".YYY........YYY.",
"................",
]
STAR_B = [
"................",
".......YY.......",
".......YY.......",
"......YyyY......",
"......YyyY......",
".YYYYYyLLyYYYYY.",
".YyyyyyLLyyyyyY.",
"..YyyyLLLLyyyY..",
"...YyyLLLLyyY...",
"...YyyyLLyyyY...",
"...YyyyyyyyyY...",
"..YyyyyYYyyyyY..",
"..YyyYY..YYyyY..",
"..YYY......YYY..",
"................",
"................",
]
NOTE_A = [   # 8px 幅 (横に並んでもスプライト数を食わないように)
"...YYYYY",
"...YyyyY",
"...YyYyY",
"...YyYYY",
"...YyY..",
"...YyY..",
"...YyY..",
"...YyY..",
".YYYyY..",
"YyyyyY..",
"YyLyyY..",
"YyyyyY..",
".YyyY...",
"..YY....",
"........",
"........",
]
HEART_A = [
"................",
"..###....###....",
".#ooo#..#ooo#...",
"#owwoo##ooooo#..",
"#owooooooooooo#.",
"#oooooooooooo#..",
"#ooooooooooooo#.",
".#ooooooooooo#..",
".#ooooooooooo#..",
"..#ooooooooo#...",
"...#ooooooo#....",
"....#ooooo#.....",
".....#ooo#......",
"......#o#.......",
".......#........",
"................",
]
# 敵「モヤ」: 音を食べる黒い雲 (オリジナル)
MOYA_A = [
"................",
"....###..###....",
"...#ooo##ooo#...",
"..#oooooooooo#..",
".#oooooooooooo#.",
"#oo##oooooo##oo#",
"#ooww#oooo#wwoo#",
"#oow##oooo##woo#",
"#oooooooooooooo#",
".#oooo####oooo#.",
".#ooo#wwww#ooo#.",
"#ooooo####ooooo#",
"#oooooooooooooo#",
".#oo#oooooo#oo#.",
"..##.##oo##.##..",
".......##.......",
]
MOYA_B = [
"................",
"...###....###...",
"..#ooo#..#ooo#..",
".#ooooo##ooooo#.",
"#oooooooooooooo#",
"#oo##oooooo##oo#",
"#ooww#oooo#wwoo#",
"#oow##oooo##woo#",
"#oooooooooooooo#",
"#ooooo####ooooo#",
".#ooo#wwww#ooo#.",
".#oooo####oooo#.",
"#oooooooooooooo#",
"#oo#ooo##ooo#oo#",
".##.###..###.##.",
"................",
]
# とげ玉
SPIKE_A = [
".......##.......",
"..#....##....#..",
"..##..#oo#..##..",
"...#o#oooo#o#...",
"...#oooooooo#...",
"..#oowwoooooo#..",
".#oowwoooooooo#.",
"##oowoooooooooo##",
"##oooooooooooo##",
".#oooooooooooo#.",
"..#oooooooooo#..",
"...#oooooooo#...",
"...#o#oooo#o#...",
"..##..#oo#..##..",
"..#....##....#..",
".......##.......",
]
# 流れ星 (敵・左へ飛ぶ)
COMET_A = [
"................",
"................",
"....YYYY........",
"..YYyyyyYY...Y..",
".YyyLLyyyyYYY.Y.",
"YyyLLLLyyyyyyYyY",
"YyyLLLLyyyyyyyyY",
"YyyyLLyyyyyyYYY.",
".YyyyyyyyYYY..Y.",
"..YYyyyyYY..Y...",
"....YYYY........",
"................",
"................",
"................",
"................",
"................",
]
BULLET_A = [
"........",
"........",
"........",
"........",
"..####..",
".#owwo#.",
"#owwwwo#",
"#owwwwo#",
"#owwwwo#",
"#owwwwo#",
".#owwo#.",
"..####..",
"........",
"........",
"........",
"........",
]
SPARK_A = [
"........",
"........",
"........",
"...L....",
"...L....",
"...L....",
".LLyLL..",
"...L....",
"...L....",
"...L....",
"........",
"........",
"........",
"........",
"........",
"........",
]
SPARK_B = [
"........",
"........",
"........",
"........",
".L...L..",
"..y.y...",
"...L....",
"..y.y...",
".L...L..",
"........",
"........",
"........",
"........",
"........",
"........",
"........",
]
PUFF_A = [
"........",
"........",
"........",
"..www...",
".wwwww..",
"wwwwwww.",
"wwwwwww.",
"wwwwwww.",
".wwwww..",
"..www...",
"........",
"........",
"........",
"........",
"........",
"........",
]
PUFF_B = [
"........",
"........",
".w...w..",
"........",
"...w....",
"w.....w.",
"........",
"...w....",
"w.....w.",
"........",
".w...w..",
"........",
"........",
"........",
"........",
"........",
]
# 遠景 (パレット 3): 小さな星, きらめき, 雲
FAR_DOT = ["........"]*6 + ["...w....", "........"] + ["........"]*8
FAR_DOT2 = ["........"]*5 + ["...o....", "..owo...", "...o...."] + ["........"]*8
FAR_TW = ["........"]*3 + ["...w....", "...w....", ".wwwww..", "...w....", "...w...."] + ["........"]*8
FAR_CLOUD = [
"................",
"................",
"................",
"......wwww......",
"....wwwwwwww....",
"..wwwwwwwwwwww..",
".wwwwwwwwwwwwww.",
"wwwwwwwwwwwwwwww",
"oowwwwwwwwwwwwoo",
".oooowwwwwwoooo.",
"...oooooooooo...",
"................",
"................",
"................",
"................",
"................",
]
ARROW_UP = [
"........",
"...ww...",
"..wwww..",
".wwwwww.",
"...ww...",
"...ww...",
"........",
"...ww...",
"..wwww..",
".wwwwww.",
"...ww...",
"...ww...",
"........",
"........",
"........",
"........",
]
RING_A = [   # ゴールの輪 (左半分. 右半分は左右反転で使う)
"......YY",
"....YYyy",
"...YyyLL",
"..YyyL..",
".YyyL...",
".YyL....",
"YyyL....",
"YyL.....",
"YyL.....",
"YyyL....",
".YyL....",
".YyyL...",
"..YyyL..",
"...YyyLL",
"....YYyy",
"......YY",
]

BASE_KEY = {'.': 0, '#': 1, 'o': 2, 'w': 3}
OVER_KEY = {'Y': 1, 'y': 2, 'L': 3}

def split_layers(rows, w=None):
    h = len(rows); w = w or max(len(r) for r in rows)
    w = (w + 7) // 8 * 8
    base = np.zeros((16, w), dtype=np.uint8); over = np.zeros((16, w), dtype=np.uint8)
    for y, r in enumerate(rows[:16]):
        for x, ch in enumerate(r[:w]):
            if ch in BASE_KEY: base[y, x] = BASE_KEY[ch]
            elif ch in OVER_KEY: over[y, x] = OVER_KEY[ch]
    return base, over

def text_sprite(s):
    """文字列を 8x16 スプライト列用の絵 (白文字 + 黒縁) にする．幅 = 8*len"""
    m = text_mask(s)
    h, w = m.shape
    a = np.zeros((16, w), dtype=np.uint8)
    for y in range(8):
        for x in range(w):
            if m[y, x]:
                for dy in (-1, 0, 1):
                    for dx in (-1, 0, 1):
                        yy, xx = y + 4 + dy, x + dx
                        if 0 <= xx < w and a[yy, xx] == 0: a[yy, xx] = 1
    for y in range(8):
        for x in range(w):
            if m[y, x]: a[y+4, x] = 3
    return a

# (名前, 絵, レイヤ) の順に 8x16 スプライト番号を割り当てる
def sprite_sheet():
    """戻り値: tiles (16バイトのタイル列, 2 個で 8x16 1 枚), ids {名前: 先頭のスプライト番号}"""
    tiles = []; ids = {}
    def add(name, a):
        ids[name] = len(tiles) // 2
        for c in range(a.shape[1] // 8):
            tiles.append(tile_bytes(a[0:8, c*8:c*8+8])); tiles.append(tile_bytes(a[8:16, c*8:c*8+8]))
    blank = np.zeros((16, 8), dtype=np.uint8)
    add('BLANK', blank)
    for name, art in [('BIRD_A', BIRD_A), ('BIRD_B', BIRD_B), ('BIRD_C', BIRD_C), ('BIRD_HURT', BIRD_HURT)]:
        b, o = split_layers(art, 16)
        add(name, b); add(name + '_OV', o[:, 8:16])
    for name, art in [('STAR_A', STAR_A), ('STAR_B', STAR_B), ('NOTE_A', NOTE_A), ('COMET_A', COMET_A),
                      ('SPARK_A', SPARK_A), ('SPARK_B', SPARK_B), ('RING_A', RING_A)]:
        b, o = split_layers(art)
        add(name, o)
    for name, art in [('HEART_A', HEART_A), ('MOYA_A', MOYA_A), ('MOYA_B', MOYA_B), ('SPIKE_A', SPIKE_A),
                      ('BULLET_A', BULLET_A), ('PUFF_A', PUFF_A), ('PUFF_B', PUFF_B),
                      ('FAR_DOT', FAR_DOT), ('FAR_DOT2', FAR_DOT2), ('FAR_TW', FAR_TW), ('FAR_CLOUD', FAR_CLOUD),
                      ('ARROW_UP', ARROW_UP)]:
        b, o = split_layers(art)
        add(name, b)
    for name, s in [('TXT_READY', 'READY'), ('TXT_GO', 'GO!'), ('TXT_PERFECT', 'PERFECT!'), ('TXT_NICE', 'NICE!'),
                    ('TXT_PAUSE', 'PAUSE'), ('TXT_CLEAR', 'CLEAR!'), ('TXT_OVER', 'GAMEOVER'), ('TXT_WARN', 'WARNING!'), ('TXT_EASY', 'EASY')]:
        add(name, text_sprite(s))
    assert len(tiles) <= 256, len(tiles)
    return tiles, ids

# ------------------------------------------------------------ 描画の補助
def paste_mask(arr, mask, x, y, color, outline=None, shadow=None):
    """0/1 の mask を arr の (x,y) に color で描く．outline: 縁取りの色, shadow: 右下の影の色"""
    h, w = mask.shape
    H, W = arr.shape
    def put(dx, dy, col):
        for yy in range(h):
            for xx in range(w):
                if mask[yy, xx]:
                    X, Y = x + xx + dx, y + yy + dy
                    if 0 <= X < W and 0 <= Y < H: arr[Y, X] = col
    if outline is not None:
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                if dx or dy: put(dx, dy, outline)
    if shadow is not None:
        put(1, 1, shadow); put(0, 1, shadow) if outline is None else None
    put(0, 0, color)

def vgrad_lines(h, stops):
    """横縞ディザの縦グラデーション (横方向に不変)．stops = [(y, 色), ...] を上から下へ．
    戻り値: 長さ h の色の列"""
    out = [stops[0][1]] * h
    for (y0, c0), (y1, c1) in zip(stops, stops[1:]):
        n = y1 - y0
        for y in range(y0, min(y1, h)):
            t = (y - y0) / max(1, n)
            # 0-1 を 5 段階の縞模様に
            lvl = int(t * 5)
            k = (y - y0)
            pat = {0: 0, 1: (k % 4 == 3), 2: (k % 2 == 1), 3: (k % 4 != 0), 4: 1}[min(lvl, 4)]
            out[y] = c1 if pat else c0
    for y in range(stops[-1][0], h): out[y] = stops[-1][1]
    return out
