#!/usr/bin/env python3
"""CHR-ROM（4KB ページ列）と画面データを生成する．
ページ割当:
  0-7   レーン用（微スクロール k=0..7 の事前シフト版）
  8     フォント/HUD/パネル
  9     タイトルロゴ
  10,11 スプライト（8x16, A セット）
  12-   ステージアニメ（1コマ=1ページ=128x128px）
出力: build/chr.bin, build/gfx_const.asm, build/screens.asm, build/stage_tab.asm
"""
import os, sys, json
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from nesgfx import *
import stages

ROOT = os.path.join(os.path.dirname(__file__), '..')
B = os.path.join(ROOT, 'build')
os.makedirs(B, exist_ok=True)

CHR_PAGES = 128                    # 512KB
PG_LANE, PG_FONT, PG_TITLE, PG_SPR0, PG_SPR1, PG_STAGE0 = 0, 8, 9, 10, 11, 12

# 共通 BG パレット: 0=左手の2列(シアン) 1=右手の2列(アンバー) 2=円盤(マゼンタ) 3=曲ごと
BG_PAL = [[0x0F, 0x0C, 0x2C, 0x30], [0x0F, 0x07, 0x27, 0x37], [0x0F, 0x04, 0x24, 0x34], [0x0F, 0x02, 0x12, 0x22]]
SP_PAL = [[0x0F, 0x30, 0x2C, 0x0C], [0x0F, 0x37, 0x27, 0x17], [0x0F, 0x3A, 0x2A, 0x0A], [0x0F, 0x36, 0x15, 0x05]]

pages = [bytearray(4096) for _ in range(CHR_PAGES)]


def put_tile(page, idx, px):
    pages[page][idx * 16:idx * 16 + 16] = encode_tile(px)


# ---------------------------------------------------------------- レーン
# 右半分 16 セルの割り当て：左(3) 下(3) 円盤(4) B(3) A(3)．コントローラーの並びと同じで，円盤＝SELECT が真ん中
# 色の区切り（2セル）とも合う：左手の2列=パレット0，円盤=2，右手の2列=1
LANE_COL = [6, 0, 3, 10, 13]       # レーン 0=円盤 1=左 2=下 3=B 4=A の左端のセル（右半分の中）
LANE_W = [4, 3, 3, 3, 3]
LANE_PAL = [0, 0, 0, 2, 2, 1, 1, 1]  # 2セルごと
NOTE_H = 5
STY_TAP, STY_HOLD, STY_DISC = 0, 1, 2
# タイルは左・中・右の3枚1組（円盤は中を2回使って4セル）
T_EMPTY, T_JAM, T_BODY, T_ENDA, T_STYLE0, STY_STRIDE = 0, 2, 4, 7, 12, 60
OFF_A, OFF_B, OFF_C = 0, 21, 45


def lane_bg(L, x, jam):
    if x == 0:
        return 2 if L % 8 == 0 else 1
    if jam and (x + L) % 8 == 0:
        return 1
    if jam and (x - L) % 8 == 4:
        return 1
    return 0


NOTE_ROWS = {  # 下の行から上へ．左7px（x=1..7）・中8px・右7px（x=16..22）
    STY_TAP: [("0111111", "11111111", "1111111"), ("0222222", "22222222", "2222222"), ("0222222", "22222222", "2222222"),
              ("0322222", "22222222", "2222223"), ("0033333", "33333333", "3333330")],
    STY_HOLD: [("0111111", "11111111", "1111111"), ("0222222", "22222222", "2222222"), ("0333333", "33333333", "3333333"),
               ("0322222", "22222222", "2222223"), ("0033333", "33333333", "3333330")],
    STY_DISC: [("0001111", "11111111", "1111000"), ("0122222", "22222222", "2222210"), ("1223322", "33223322", "3322321"),
               ("0122222", "22222222", "2222210"), ("0003333", "33333333", "3333000")],
}


def lane_content(style, o, jam=False, body_from=None, body_to=None):
    """コンテンツ座標（下から上へ L=0..39）の 40x24 配列．ノート下端は L=8+o"""
    c = np.zeros((40, 24), dtype=np.uint8)
    for L in range(40):
        for x in range(24):
            c[L, x] = lane_bg(L, x, jam)
    if body_from is not None:
        for L in range(max(0, body_from), min(40, body_to)):
            c[L, 6:18] = 2
            c[L, 6] = 1
            c[L, 17] = 1
            c[L, 11:13] = 3
    if style is not None:
        for j, r in enumerate(NOTE_ROWS[style]):
            for i, ch in enumerate("".join(r)):
                c[8 + o + j, 1 + i] = int(ch)
    return c


def cut_cell(content, k, cell):
    """微スクロール k のとき，セル cell(0=A,1=B,2=C) に見える 8x24（上が行0）"""
    out = np.zeros((8, 24), dtype=np.uint8)
    for r in range(8):
        ln = cell * 8 + 7 - r
        out[r] = content[ln + k]
    return out


def build_lanes():
    for k in range(8):
        pg = PG_LANE + k

        def put(idx, cell, n=3):
            for i in range(n):
                put_tile(pg, idx + i, cell[:, i * 8:i * 8 + 8])
        put(T_EMPTY, cut_cell(lane_content(None, 0), k, 1), 2)
        put(T_JAM, cut_cell(lane_content(None, 0, jam=True), k, 1), 2)
        put(T_BODY, cut_cell(lane_content(None, 0, body_from=0, body_to=40), k, 1))
        put(T_ENDA, cut_cell(lane_content(None, 0, body_from=0, body_to=16), k, 1))
        for s in (STY_TAP, STY_HOLD, STY_DISC):
            base = T_STYLE0 + s * STY_STRIDE
            for o in range(8):
                c = lane_content(s, o, body_from=(8 + o + NOTE_H if s == STY_HOLD else None), body_to=40)
                if o < 7:
                    put(base + OFF_A + o * 3, cut_cell(c, k, 0))
                put(base + OFF_B + o * 3, cut_cell(c, k, 1))
                if o >= 4:
                    put(base + OFF_C + (o - 4) * 3, cut_cell(c, k, 2))


# ---------------------------------------------------------------- フォント/パネル
P_LINE, P_GAUGE0, P_GAUGE1, P_VBAR, P_HBAR, P_SOL1, P_SOL2, P_SOL3, P_STAR0, P_STAR1, P_FLOOR, P_KEY, P_DISC = 0x80, 0x8E, 0x8F, 0x91, 0x92, 0x93, 0x94, 0x95, 0x9C, 0x9D, 0xA0, 0xB0, 0xD4


def build_font():
    for ch in FONT:
        if 0x20 <= ord(ch) < 0x80:
            put_tile(PG_FONT, ord(ch), glyph_tile(ch))
    # 判定ライン（左端のセル・それ以外のセル）
    ln = np.zeros((8, 16), dtype=np.uint8)
    ln[0, :] = 3
    ln[1, :] = 3
    ln[2, :] = 2
    ln[3, :] = 1
    ln[:, 0] = 1
    ln[0:2, 0] = 3
    put_tile(PG_FONT, P_LINE, ln[:, :8])
    put_tile(PG_FONT, P_LINE + 1, ln[:, 8:])
    # 鍵（24x24）：ボタンの印を大きく描く．面は色0＝押すと後ろのスプライトの光が透ける
    arrow = ["0000011000000", "0000111000000", "0001111000000", "0011111111111", "0111111111111", "1111111111111", "0111111111111", "0011111111111", "0001111000000", "0000111000000", "0000011000000"]
    left = np.array([[int(c) for c in r] for r in arrow], dtype=np.uint8)
    for n, face in enumerate((left, np.rot90(left), np.kron(glyph('B')[:7, :5], np.ones((2, 2), dtype=np.uint8)), np.kron(glyph('A')[:7, :5], np.ones((2, 2), dtype=np.uint8)))):
        key = np.zeros((24, 24), dtype=np.uint8)
        key[1:23, 2:23] = 2
        key[4:20, 4:20] = 0
        key[1, 3:22] = 3
        key[21:23, 2:23] = 1
        h, w = face.shape
        y0, x0 = 11 - h // 2, 12 - w // 2
        key[y0:y0 + h, x0:x0 + w][face > 0] = 3
        for i in range(9):
            put_tile(PG_FONT, P_KEY + n * 9 + i, key[i // 3 * 8:i // 3 * 8 + 8, i % 3 * 8:i % 3 * 8 + 8])
    # 円盤（32x32．まん中に SEL の字）
    disc = np.zeros((32, 32), dtype=np.uint8)
    for y in range(32):
        for x in range(32):
            d = ((x - 15.5) ** 2 + (y - 15.5) ** 2) ** 0.5
            if d < 15.6:
                disc[y, x] = 3 if d > 14.4 else 2 if d > 12.6 else 1 if int(d) % 2 == 0 and d > 9 else 0
    disc[11:21, 5:27] = 0
    for i, ch in enumerate("SEL"):
        g = glyph(ch)[:7, :5]
        disc[12:19, 7 + i * 6:12 + i * 6][g > 0] = 3
    for i in range(16):
        put_tile(PG_FONT, P_DISC + i, disc[i // 4 * 8:i // 4 * 8 + 8, i % 4 * 8:i % 4 * 8 + 8])
    # 七つの星（まだ・ともった）
    for idx, on in ((P_STAR0, 0), (P_STAR1, 1)):
        art = ["00010000", "00010000", "00111000", "11111110", "01111100", "00111000", "01101100", "01000100"]
        t = np.array([[int(c) for c in r] for r in art], dtype=np.uint8)
        put_tile(PG_FONT, idx, t * (3 if on else 1))
    g0 = np.zeros((8, 8), dtype=np.uint8)
    g0[1:7, 1:7] = 1
    g1 = np.zeros((8, 8), dtype=np.uint8)
    g1[1:7, 1:7] = 2
    g1[1, 1:7] = 3
    g1[1:7, 1] = 3
    put_tile(PG_FONT, P_GAUGE0, g0)
    put_tile(PG_FONT, P_GAUGE1, g1)
    vb = np.zeros((8, 8), dtype=np.uint8)
    vb[:, 0] = 2
    vb[:, 1] = 1
    put_tile(PG_FONT, P_VBAR, vb)
    hb = np.zeros((8, 8), dtype=np.uint8)
    hb[3, :] = 2
    hb[4, :] = 1
    put_tile(PG_FONT, P_HBAR, hb)
    for i, v in enumerate((1, 2, 3)):
        put_tile(PG_FONT, P_SOL1 + i, np.full((8, 8), v, dtype=np.uint8))
    # 床（ラスター用の格子模様 8 種）
    for i in range(8):
        t = np.zeros((8, 8), dtype=np.uint8)
        w = i + 1
        t[:, 0:max(1, w // 2)] = 2
        t[0, :] = 1
        put_tile(PG_FONT, P_FLOOR + i, t)
    # 星（タイトル/選曲の背景）
    st = np.zeros((8, 8), dtype=np.uint8)
    st[3, 3] = 3
    put_tile(PG_FONT, 0x98, st)
    st2 = np.zeros((8, 8), dtype=np.uint8)
    st2[2, 5] = 2
    st2[6, 1] = 1
    put_tile(PG_FONT, 0x99, st2)
    st3 = np.zeros((8, 8), dtype=np.uint8)
    st3[3, 2:5] = 3
    st3[2:5, 3] = 3
    put_tile(PG_FONT, 0x9A, st3)


# ---------------------------------------------------------------- スプライト
SPR_BEAM, SPR_KEYLIGHT, SPR_LETTER0, SPR_STAR = 0x02, 0x08, 0x10, 0x60
SPR_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!"


def put_spr(idx, img16):
    put_tile(PG_SPR0, idx, img16[:8])
    put_tile(PG_SPR0, idx + 1, img16[8:])


def build_sprites():
    # 光の柱 3コマ
    for f in range(3):
        im = np.zeros((16, 8), dtype=np.uint8)
        w = [4, 3, 1][f]
        for y in range(16):
            ww = max(0, w - (15 - y) // 6) if f < 2 else (1 if y > 6 else 0)
            for x in range(8):
                d = abs(x - 3.5)
                if d < ww:
                    im[y, x] = 1 if d < ww - 1.2 else 2
                elif d < ww + 1 and (y + x) % 2 == 0 and f < 2:
                    im[y, x] = 3
        put_spr(SPR_BEAM + f * 2, im)
    kl = np.zeros((16, 8), dtype=np.uint8)
    kl[:, :] = 2                    # 中間の明るさ．白いボタンの印が読める
    put_spr(SPR_KEYLIGHT, kl)
    for i, ch in enumerate(SPR_CHARS):
        g = glyph(ch)
        g2 = np.kron(g, np.ones((2, 1), dtype=np.uint8))        # 14x5
        im = np.zeros((16, 8), dtype=np.uint8)
        for y in range(14):
            for x in range(5):
                if g2[y, x]:
                    im[y + 1, x + 1] = 1
                    im[y + 1, x + 2] = 1
        sh = np.zeros_like(im)
        sh[1:, 1:] = (im[:-1, :-1] > 0)
        im[(im == 0) & (sh > 0)] = 3
        im[1:5][im[1:5] == 1] = 1
        im[9:15][im[9:15] == 1] = 2
        put_spr(SPR_LETTER0 + i * 2, im)
    for f in range(2):
        im = np.zeros((16, 8), dtype=np.uint8)
        if f == 0:
            im[7, 1:7] = 1
            im[4:11, 3] = 1
            im[7, 3] = 1
            im[6, 2] = im[6, 4] = im[8, 2] = im[8, 4] = 2
        else:
            im[7, 3] = 1
            im[6, 3] = im[8, 3] = im[7, 2] = im[7, 4] = 2
        put_spr(SPR_STAR + f * 2, im)


# ---------------------------------------------------------------- タイトルロゴ
def build_title():
    W, H = 256, 96
    img = np.zeros((H, W), dtype=np.uint8)
    rng = np.random.RandomState(7)
    for _ in range(60):
        img[rng.randint(0, H), rng.randint(0, W)] = rng.choice([1, 2, 3])

    def big(s, scale, y0, colors):
        bm = text_bitmap(s, scale)
        h, w = bm.shape
        x0 = (W - w) // 2
        # 影
        for y in range(h):
            for x in range(w):
                if bm[y, x]:
                    for dy, dx in ((2, 2), (1, 2), (2, 1)):
                        if img[y0 + y + dy, x0 + x + dx] == 0:
                            img[y0 + y + dy, x0 + x + dx] = 1
        for y in range(h):
            for x in range(w):
                if bm[y, x]:
                    img[y0 + y, x0 + x] = colors[min(len(colors) - 1, y * len(colors) // h)]
        return x0, w
    big("NANABOSHI", 3, 16, [3, 3, 2, 2, 2, 3, 2])
    big("SESSION", 3, 56, [3, 2, 2, 3, 2, 2, 2])
    # 北斗七星（7つの鍵の象徴）: 上端の帯に小さく
    dip = [(20, 6), (36, 10), (50, 9), (64, 12), (70, 4), (88, 3), (84, 12)]
    order = [0, 1, 2, 3, 6, 5, 4, 3]
    for a, b in zip(order[:-1], order[1:]):
        (xa, ya), (xb, yb) = dip[a], dip[b]
        n = max(abs(xb - xa), abs(yb - ya))
        for i in range(0, n + 1, 2):
            img[round(ya + (yb - ya) * i / n), 150 + round(xa + (xb - xa) * i / n)] = 1
    for (x, y) in dip:
        img[y, 150 + x] = 3
        img[y - 1, 150 + x] = img[y + 1, 150 + x] = img[y, 149 + x] = img[y, 151 + x] = 2
    # タイル重複排除
    tiles, name = {}, []
    blank = bytes(16)
    tiles[blank] = 0
    for ty in range(H // 8):
        row = []
        for tx in range(W // 8):
            t = encode_tile(img[ty * 8:ty * 8 + 8, tx * 8:tx * 8 + 8])
            if t not in tiles:
                tiles[t] = len(tiles)
            row.append(tiles[t])
        name.append(row)
    assert len(tiles) <= 256, len(tiles)
    for t, i in tiles.items():
        pages[PG_TITLE][i * 16:i * 16 + 16] = t
    return name


# ---------------------------------------------------------------- 画面（名前テーブル）
def blank_nt():
    return [[0] * 32 for _ in range(30)], [[0] * 16 for _ in range(15)]


def puts(nt, r, c, s):
    for i, ch in enumerate(s):
        nt[r][c + i] = ord(ch)


def nt_bytes(nt, at):
    b = bytearray()
    for r in nt:
        b += bytes(r)
    return bytes(b) + attr_bytes(at)


def screen_play():
    """左半分=HUD+ステージ（通常BG），右半分=レーン（縦スプリット/ExRAM）．行23以降は全幅パネル"""
    nt, at = blank_nt()
    puts(nt, 2, 1, "SCORE 000000")
    puts(nt, 3, 1, "COMBO 000")
    for r in range(16):
        for c in range(16):
            nt[4 + r][c] = r * 16 + c
    puts(nt, 20, 1, "NORI")
    for c in range(16):
        nt[21][c] = P_GAUGE0
    for i in range(7):
        nt[20][8 + i] = P_STAR0
    for lane, (c0, w) in enumerate(zip(LANE_COL, LANE_W)):
        for c in range(w):
            nt[23][16 + c0 + c] = P_LINE + (c > 0)
            for r in range(4 if lane == 0 else 3):
                nt[24 + r][16 + c0 + c] = P_DISC + r * 4 + c if lane == 0 else P_KEY + (lane - 1) * 9 + r * 3 + c
    for c in range(0, 16):
        nt[23][c] = P_HBAR
    puts(nt, 24, 1, "SHINE 000")
    puts(nt, 25, 1, "GOOD  000")
    puts(nt, 26, 1, "OK    000")
    puts(nt, 27, 1, "MISS  000")
    puts(nt, 28, 1, "HOLD START:END")
    for by in range(15):
        for bx in range(8):
            at[by][8 + bx] = LANE_PAL[bx]
    for bx in range(0, 8):
        at[10][bx] = 1
    return nt, at


def stars(nt, seed, rows):
    rng = np.random.RandomState(seed)
    for r in rows:
        for c in range(32):
            v = rng.randint(0, 40)
            if nt[r][c] == 0 and v < 3:
                nt[r][c] = 0x98 + v


def screen_title(logo):
    nt, at = blank_nt()
    for r, row in enumerate(logo):
        for c, t in enumerate(row):
            nt[1 + r][c] = t
    puts(nt, 15, 6, "4 KEYS + DISC RHYTHM")
    puts(nt, 18, 10, "PUSH  START")
    for r in range(21, 28):
        for c in range(32):
            nt[r][c] = P_FLOOR + (r - 21)
    puts(nt, 28, 3, "2026 FREE SOFTWARE / GPL-3")
    stars(nt, 3, range(13, 20))
    for by in range(15):
        for bx in range(16):
            at[by][bx] = 1 if by < 4 else 0 if by < 7 else 1 if by == 7 else 0 if by < 10 else 2
    at[14] = [0] * 16
    for bx in range(16):
        at[9][bx] = 1
    return nt, at


def screen_select():
    nt, at = blank_nt()
    puts(nt, 2, 9, "SELECT  MUSIC")
    for c in range(32):
        nt[3][c] = P_HBAR
        nt[19][c] = P_HBAR
    puts(nt, 20, 3, "LEVEL")
    puts(nt, 22, 3, "SPEED")
    puts(nt, 22, 17, "ADJUST")
    puts(nt, 24, 3, "PLAY")
    puts(nt, 26, 2, "UP/DOWN:MUSIC  LEFT:LEVEL")
    puts(nt, 27, 2, "B:SPEED A:ADJUST RIGHT:DEMO")
    puts(nt, 28, 2, "START:PLAY HOLD SELECT:TITLE")
    stars(nt, 5, list(range(4, 19)))
    for by in range(15):
        for bx in range(16):
            at[by][bx] = 1 if by < 2 else 0 if by < 10 else 2 if by < 13 else 1
    return nt, at


def screen_result():
    nt, at = blank_nt()
    puts(nt, 2, 12, "RESULT")
    for c in range(32):
        nt[3][c] = P_HBAR
    puts(nt, 8, 8, "SHINE")
    puts(nt, 10, 8, "GOOD")
    puts(nt, 12, 8, "OK")
    puts(nt, 14, 8, "MISS")
    puts(nt, 16, 8, "MAX COMBO")
    puts(nt, 18, 8, "SCORE")
    puts(nt, 20, 8, "STARS")
    puts(nt, 22, 8, "RANK")
    puts(nt, 26, 9, "PUSH  START")
    stars(nt, 9, list(range(4, 8)) + [25, 27])
    for by in range(15):
        for bx in range(16):
            at[by][bx] = 1 if by < 2 else 0 if by < 10 else 1 if by < 12 else 2
    return nt, at


def main():
    build_lanes()
    build_font()
    build_sprites()
    logo = build_title()
    st = stages.build_all(BG_PAL)          # [(name, idx[F,128,128], attr[8,8], pal3, div)]
    page = PG_STAGE0
    tab = []
    for name, idx, attr, pal3, div in st:
        F = idx.shape[0]
        for f in range(F):
            pages[page + f][:] = encode_image(idx[f])
        tab.append((name, page, F, attr, pal3, div))
        page += F
    assert page <= CHR_PAGES, page
    open(os.path.join(B, 'chr.bin'), 'wb').write(b''.join(bytes(p) for p in pages))

    with open(os.path.join(B, 'gfx_const.asm'), 'w') as f:
        for k, v in dict(PG_LANE=PG_LANE, PG_FONT=PG_FONT, PG_TITLE=PG_TITLE, PG_SPR0=PG_SPR0, PG_SPR1=PG_SPR1,
                         T_EMPTY=T_EMPTY, T_JAM=T_JAM, T_BODY=T_BODY, T_ENDA=T_ENDA, T_STYLE0=T_STYLE0,
                         STY_STRIDE=STY_STRIDE, OFF_A=OFF_A, OFF_B=OFF_B, OFF_C=OFF_C,
                         P_STAR0=P_STAR0, P_STAR1=P_STAR1, P_GAUGE0=P_GAUGE0, P_GAUGE1=P_GAUGE1,
                         SPR_BEAM=SPR_BEAM, SPR_KEYLIGHT=SPR_KEYLIGHT, SPR_LETTER0=SPR_LETTER0, SPR_STAR=SPR_STAR,
                         NUM_STAGES=len(tab)).items():
            f.write('%s\t.equ\t%d\n' % (k, v))

    def dbs(b, per=16):
        return '\n'.join('\t.db ' + ','.join('$%02X' % x for x in b[i:i + per]) for i in range(0, len(b), per))
    with open(os.path.join(B, 'screens.asm'), 'w') as f:
        for nm, (nt, at) in (('scr_title', screen_title(logo)), ('scr_select', screen_select()),
                             ('scr_result', screen_result()), ('scr_play', screen_play())):
            f.write('%s:\n%s\n' % (nm, dbs(nt_bytes(nt, at))))
    # ステージ表（固定バンクに置く）: ページ先頭, コマ数, 分周, pal3(3), 属性16バイト（右半分 行4-19 = 属性行2-4... を 4x? で保持）
    with open(os.path.join(B, 'stage_tab.asm'), 'w') as f:
        f.write('pal_bg:\n%s\n' % dbs(bytes(sum(BG_PAL, []))))
        f.write('pal_sp:\n%s\n' % dbs(bytes(sum(SP_PAL, []))))
        f.write('lane_col:\t.db ' + ','.join(str(c) for c in LANE_COL) + '\n')
        f.write('lane_x:\t.db ' + ','.join(str(128 + c * 8 + w * 4 - 4) for c, w in zip(LANE_COL, LANE_W)) + '\n')      # 列のまん中に置くスプライトの横位置
        ex = [sum(LANE_PAL[c * 2 + i] * (1 << (i * 2)) * 17 for i in (0, 1)) for c in range(4)]
        f.write('exattr:\t.db ' + ','.join('$%02X' % v for v in ex) + '\n')
        sep = [0 if c in LANE_COL else 1 for c in range(16)]
        f.write('row_bg:\t.db ' + ','.join(str(T_EMPTY + v) for v in sep) + '\n')
        f.write('row_jam:\t.db ' + ','.join(str(T_JAM + v) for v in sep) + '\n')
        f.write('stage_page:\t.db ' + ','.join(str(t[1]) for t in tab) + '\n')
        f.write('stage_nfrm:\t.db ' + ','.join(str(t[2]) for t in tab) + '\n')
        f.write('stage_divt:\t.db ' + ','.join(str(t[5]) for t in tab) + '\n')
        f.write('stage_pal:\n' + '\n'.join('\t.db ' + ','.join('$%02X' % c for c in t[4][1:4]) for t in tab) + '\n')
        # 属性: ステージは NT 行4-19, 列16-31 → 属性バイト (行1..4, 列4..7) の 4x4=16 バイト
        f.write('stage_attr:\n')
        for t in tab:
            at = t[3]
            bs = []
            for ar in range(1, 5):
                for ac in range(0, 4):
                    v = 0
                    for dy in (0, 1):
                        for dx in (0, 1):
                            by = ar * 2 + dy - 2     # ステージ内ブロック行 (NT行4 = ブロック行2)
                            bx = ac * 2 + dx
                            p = int(at[by][bx]) if 0 <= by < 8 else 0
                            v |= p << ((dy << 2) | (dx << 1))
                    bs.append(v)
            f.write('\t.db ' + ','.join('$%02X' % b for b in bs) + '\n')
    json.dump({'stages': [(t[0], t[1], t[2]) for t in tab], 'pages_used': page}, open(os.path.join(B, 'gfx_meta.json'), 'w'))
    print('gfx: %d pages used / %d, stages=%s' % (page, CHR_PAGES, [(t[0], t[2]) for t in tab]))


if __name__ == '__main__':
    main()
