"""ケルナグールの ROM から，地形・建物・表を読み出す部品（エミュレータは使わない）．
地図の絵の決め方は，ゲームの処理（固定バンクの $DE3A〜$E5xx）を読んで同じ手順で書いたもの．番地は NOTES.md．"""
import numpy as np

PRG_OFF = 16


def prg(rom):
    return rom[16:16 + rom[4] * 0x4000]


def bank(p, n):
    """8KB のバンク n"""
    return p[n * 0x2000:(n + 1) * 0x2000]


def u16(b, o):
    return b[o] | b[o + 1] << 8


# ---- 地形 ----
def terrain(p):
    """バンク0：4 ビット×128×128"""
    a = np.frombuffer(bank(p, 0), np.uint8)
    return np.stack([a >> 4, a & 15], -1).reshape(128, 128)


def objects(p):
    """バンク1 $8300：16×16 マスごとの置き物の表．{(x, y): 種類(0〜15)}．番兵は FF FF"""
    b = bank(p, 1); out = {}
    for i in range(64):
        o = u16(b, 0x300 + i * 2) - 0x8000; bx, by = i >> 3, i & 7
        while not (b[o] == 0xFF and b[o + 1] == 0xFF):
            out.setdefault((bx * 16 + (b[o] >> 4), by * 16 + (b[o] & 15)), b[o + 1] >> 4); o += 2
    return out


def _slope(l, d, r, u):
    """$E3CB：4 方向の種類（$B0〜$B3．順に 上・右・下・左 が入る）から岩山の角の形を決める"""
    if l == 5:
        if u == 6: return 0x20
        if d == 4: return 0x70
        if u in (0, 8): return 0x20
        if d == 8: return 0x70
        if u == 3: return 0x20
        return 0x70
    if l == 7:
        if d == 6: return 0x30
        if u == 4: return 0x60
        if d in (0, 8): return 0x30
        if u == 8: return 0x60
        if d == 3: return 0x30
        return 0x60
    if d == 4:
        if r == 7: return 0x00
        if l == 8: return 0x70
        if r == 8: return 0x00
        if l == 3: return 0x70
        return 0x00
    if d == 6:
        if r == 5: return 0x40
        if l == 8: return 0x30
        if r == 8: return 0x40
        if l == 3: return 0x30
        return 0x40
    if r == 5:
        if u == 4: return 0x10
        if d in (0, 8): return 0x40
        if u == 8: return 0x10
        if d == 3: return 0x40
        return 0x10
    if r == 7:
        if u in (6, 0): return 0x50
        if d == 8: return 0x00
        if u == 8: return 0x50
        if d == 3: return 0x00
        return 0x50
    if u == 4:
        if l == 8: return 0x60
        if r == 8: return 0x10
        if l == 3: return 0x60
        return 0x10
    if l == 8: return 0x20
    if r == 8: return 0x50
    if l == 3: return 0x20
    return 0x50


def variant(kind, handler, t):
    """handler：$DF0E の飛び先．t(dx, dy) はとなりの種類"""
    l, r, u, d = t(-1, 0), t(1, 0), t(0, -1), t(0, 1)
    if handler == 0xDF2E: return 0
    # ゲームの処理は縦 1 列ずつなので，となりの順は 上（$10）・右（$20）・下（$40）・左（$80）
    if handler == 0xDF31: return (u != kind) * 0x10 | (r != kind) * 0x20 | (d != kind) * 0x40 | (l != kind) * 0x80
    if handler == 0xDF81: s = (0, 2, 15)
    elif handler == 0xDFE9: s = (0, 3, 15)
    elif handler == 0xE0DD: s = (10, 11)
    elif handler == 0xE040:
        return (l == 8 and t(-1, 1) in (7, 8)) * 0x10 | (r == 8 and t(1, 1) in (5, 8)) * 0x20
    elif handler == 0xE0B7: return (u == kind) * 0x10 | (d == kind) * 0x20
    elif handler == 0xE089: return _slope(u, r, d, l)
    else: raise ValueError("%04X" % handler)
    return (u not in s) * 0x10 | (r not in s) * 0x20 | (d not in s) * 0x40 | (l not in s) * 0x80


def world_tiles(p):
    """(256,256) の BG タイル番号と，(128,128) の色の組"""
    T = terrain(p); O = objects(p); b1 = bank(p, 1); fix = p[0x1C000:0x20000]
    H = [u16(fix, 0x1F0E + i * 2) for i in range(16)]        # $DF0E
    A = [fix[0x23BB + i] & 3 for i in range(16)]             # $E3BB
    tiles = np.zeros((256, 256), np.uint8); attr = np.zeros((128, 128), np.uint8)
    for y in range(128):
        for x in range(128):
            def t(dx, dy):
                xx, yy = x + dx, y + dy
                return int(T[yy, xx]) if 0 <= xx < 128 and 0 <= yy < 128 else 3
            k = int(T[y, x]); v = variant(k, H[k], t)
            if k in (0, 12, 14, 15) and (x, y) in O: v |= O[(x, y)] << 4
            o = u16(b1, k * 2) - 0x8000 + (v >> 2)
            tiles[y * 2, x * 2:x * 2 + 2] = b1[o], b1[o + 1]
            tiles[y * 2 + 1, x * 2:x * 2 + 2] = b1[o + 2], b1[o + 3]
            attr[y, x] = A[k]
    return T, O, tiles, attr


# ---- 色（NES の色番号 → 画面の色．Mesen の標準の色） ----
_PAL = ("666666 002A88 1412A7 3B00A4 5C007E 6E0040 6C0600 561D00 333500 0B4800 005200 004F08 00404D 000000 000000 000000 "
        "ADADAD 155FD9 4240FF 7527FE A01ACC B71E7B B53120 994E00 6B6D00 388700 0C9300 008F32 007C8D 000000 000000 000000 "
        "FFFEFF 64B0FF 9290FF C676FF F36AFF FE6ECC FE8170 EA9E22 BCBE00 88D800 5CE430 45E082 48CDDE 4F4F4F 000000 000000 "
        "FFFEFF C0DFFF D3D2FF E8C8FF FBC2FF FEC4EA FECCC5 F7D8A5 E4E594 CFEF96 BDF4AB B3F3CC B5EBF2 B8B8B8 000000 000000").split()
NESRGB = [tuple(int(c[i:i + 2], 16) for i in (0, 2, 4)) for c in _PAL]


def palette_set(p, n):
    """色の組 n（$C0CB に渡す番号）→ (背景 12 色, スプライト 12 色)．バンク A の $BD5F・$BD9B・$BDD5"""
    a = bank(p, 10); bg, sp = a[0x1D5F + n * 2], a[0x1D60 + n * 2]
    q = u16(a, 0x1D9B + bg * 2) - 0xA000; r = u16(a, 0x1DD5 + sp * 2) - 0xA000
    return a[q:q + 12], a[r:r + 12]


# ---- 絵 ----
def world_image(p, tiles8):
    """2048×2048 の地図（添字つき画像の画素と色表）"""
    T, O, tiles, attr = world_tiles(p)
    idx = tiles8[tiles].transpose(0, 2, 1, 3).reshape(2048, 2048)
    code = np.where(idx == 0, 0, np.kron(attr, np.ones((16, 16), np.uint8)) * 4 + idx).astype(np.uint8)
    bg = palette_set(p, 1)[0]
    pal = [(0, 0, 0)] * 16
    for a in range(4):
        for c in range(3): pal[a * 4 + c + 1] = NESRGB[bg[a * 3 + c] & 63]
    return T, O, code, pal


def s8(v): return v - 256 if v > 127 else v


def person(p, tiles8, n, w=48, h=64):
    """人物の絵（バンク 9 の $9400：枚数，絵のバンク，[下, 番号, 向きと色, 右]×枚数）→ RGBA"""
    b = bank(p, 9); o = u16(b, 0x1400 + n * 2) - 0x8000; k, bk = b[o], b[o + 1]; sp = palette_set(p, 5)[1]
    im = np.zeros((h, w, 4), np.uint8)
    for i in reversed(range(k)):
        dy, tile, at, dx = b[o + 2 + i * 4:o + 6 + i * 4]
        g = tiles8[(bk if tile < 64 else 9) * 64 + (tile & 63)]
        if at & 0x40: g = g[:, ::-1]
        if at & 0x80: g = g[::-1]
        _blit(im, g, w // 2 + s8(dx), h - 4 + s8(dy), [NESRGB[c & 63] for c in sp[(at & 3) * 3:(at & 3) * 3 + 3]])
    return im


def pose(p, tiles8, n, cloth, w=64, h=64):
    """対戦の絵（バンク 9 の $8000：枚数，絵のバンク，[下, 番号, 右]×枚数）．右向きにして返す"""
    b = bank(p, 9); o = u16(b, n * 2) - 0x8000; k, bk = b[o], b[o + 1]
    im = np.zeros((h, w, 4), np.uint8); cols = [NESRGB[0x0F], NESRGB[cloth & 63], NESRGB[0x36]]
    for i in reversed(range(k)):
        dy, tile, dx = b[o + 2 + i * 3:o + 5 + i * 3]
        _blit(im, tiles8[bk * 64 + (tile & 63)], w // 2 + s8(dx), h - 4 + s8(dy), cols)
    return im[:, ::-1]


def _blit(im, g, x0, y0, cols):
    for y in range(8):
        for x in range(8):
            v = g[y, x]; X, Y = x0 + x, y0 + y
            if v and 0 <= X < im.shape[1] and 0 <= Y < im.shape[0]: im[Y, X] = cols[v - 1] + (255,)


# ---- 文字 ----
ROWS = ["0123456789あいうえおか", "きくけこさしすせそたちつてとなに", "ぬねのはひふへほまみむめもやゆよ", "らりるれろわをんゃゅょっ\0\0ェ/",
        " \0\0\0アイウエオカキクケコサシ", "スセソタチツテトナニヌネノハヒフ", "ィホマミムメモヤユヨラリルレロワ", "ォンャュョッー"]
CH = {r * 16 + i: c for r, row in enumerate(ROWS) for i, c in enumerate(row) if c != "\0"}
CH.update({0x80 + i: c for i, c in enumerate("がぎぐげござじずぜぞだぢづでどぱぴぷぺぽばびぶべぼ")})
CH.update({0xBA + i: c for i, c in enumerate("ガギグゲゴザジズゼゾダヂヅデドパピプペポバビブベボ")})
CH.update({0x3C: "゛", 0x3D: "゜", 0x77: "B", 0x9C: "「", 0x9E: "」", 0xFE: "◎", 0xFD: "◇", 0xFC: "◆", 0xFB: "★", 0xFA: "★"})
KATA = "".join(chr(c) for c in range(0x30A1, 0x30FD))


def text(b):
    s = "".join(CH.get(c, "") for c in b if c != 0xFF)
    out = list(s)          # 「ヘ・ベ・ペ」は平仮名と同じ字なので，片仮名にはさまれていたら片仮名にする
    for i, c in enumerate(out):
        if c in "へべぺ" and ((i and out[i - 1] in KATA) or (i + 1 < len(out) and out[i + 1] in KATA and (i == 0 or out[i - 1] == " "))): out[i] = {"へ": "ヘ", "べ": "ベ", "ぺ": "ペ"}[c]
    return "".join(out).rstrip()


def message(b, ptr, width=20):
    """ptr から 3 行．(行のリスト, 3 行目の先頭の番地)．ゲームは表示し終わると $04-$05 に最後の行の先頭を残す．
    行は FF で終わるが，窓の幅（width 字）ちょうどまで埋まった行には FF が無い"""
    o = ptr - 0x8000; lines = []; third = 0
    for k in range(3):
        if k == 2: third = o + 0x8000
        e = o
        while b[e] != 0xFF and e - o < width: e += 1
        lines.append(text(b[o:e])); o = e + (1 if e - o < width else 0)
    while lines and not lines[-1]: lines.pop()
    return lines, third


# せりふの表：(バンク, 番地表の場所, 個数, 窓の幅)
MSG_TABLES = [(5, 0x8000, 110, 20), (5, 0x9080, 102, 20), (6, 0x8000, 83, 20), (6, 0x9000, 100, 20), (7, 0x8100, 128, 22), (7, 0x9800, 48, 22),
              (1, 0x8880, 23, 22), (1, 0x9600, 33, 20), (4, 0x8000, 15, 20), (4, 0x8200, 21, 20), (4, 0x8500, 14, 20), (4, 0x8704, 36, 20), (4, 0x8E00, 9, 20),
              (4, 0x9000, 2, 20), (4, 0x9088, 21, 20), (4, 0x9300, 15, 20), (4, 0x9488, 28, 20), (4, 0x9920, 28, 20), (4, 0x9E00, 7, 20)]


def messages(p):
    """{"バンク:3行目の番地": [行…]}"""
    out = {}
    for bk, tab, n, w in MSG_TABLES:
        b = bank(p, bk)
        for i in range(n):
            q = u16(b, tab - 0x8000 + i * 2)
            if 0x8000 <= q < 0xA000:
                l, t = message(b, q, w); out["%d:%04x" % (bk, t)] = l
    return out


# ---- 場所・人・持ち物・対戦の表 ----
def pairs(b, o, n): return [[b[o + i * 2], b[o + i * 2 + 1]] for i in range(n)]


def tables(p):
    b1, b2, b4, b7, b8, b10, b12, b13 = (bank(p, i) for i in (1, 2, 4, 7, 8, 10, 12, 13)); fx = p[0x1C000:0x20000]
    F = lambda a: a - 0xC000
    d = {}
    d["town"] = pairs(b2, 0x400, 26) + pairs(b2, 0x440, 7)              # 村 26＋町 7
    d["house"] = pairs(b2, 0x1780, 45)                                   # 家（42 番は泰南飯店）
    d["spot"] = pairs(b7, 0, 96)                                         # 何かがある地点
    d["sign"] = pairs(b1, 0x800, 23)
    d["gate"] = pairs(b4, 0x1900, 9)                                     # 0 番＝腕だめし，1〜7＝城の門
    d["items"] = [text(b2[q - 0x7FFF:q - 0x7FFF + b2[q - 0x8000]]) for q in (u16(b2, 0x1800 + i * 2) for i in range(89))]
    # 対戦相手：名前と強さ（$9E00 の表：体力 2，基本技，大技 2，くらいなど，ジャンプ，くせ）
    nm = lambda b, o, n: text(b[o:o + n]).strip()
    st = lambda t, i: (lambda o: [u16(b1, o)] + list(b1[o + 2:o + 8]))(u16(b1, 0x1E00 + t * 2) - 0x8000 + i * 8)
    foes = []
    tn = [u16(b2, 0x1D00 + i * 2) - 0x8000 for i in range(13)]; tn = [text(b2[q + 1:q + 1 + b2[q]]) for q in tn]
    for i in range(12): foes.append([tn[(i % 3) * 4 + i // 3], "t", i] + st(0, i))
    for i in range(33): foes.append([nm(b4, 0xD00 + i * 4, 4), "v", i] + st(1, i))
    for i in range(7): foes.append([nm(b4, 0x14C1 + i * 5, 4), "c", i] + st(2, i))
    for i in range(8): foes.append([nm(b4, 0x21 + i * 6, b4[0x20 + i * 6]), "e", i] + st(3, i))
    a = b13[0xA4B:0xA50]; foes.append([text(a), "u", 0] + st(4, 0))
    foes.append([nm(b7, 0x1860 + 6 * 5, 5), "f", 6] + st(4, 1))
    for i in range(6): foes.append([nm(b7, 0x1860 + i * 5, 5), "f", i])
    foes.append([tn[12], "g", 0])
    d["foes"] = foes
    # 絵の番号：家・仙人・村人・街角（人物の絵 $9400 の番号）
    d["face"] = {"h": list(fx[F(0xD465):F(0xD465) + 45]), "k": list(fx[F(0xD539):F(0xD539) + 5]), "p": list(fx[F(0xEC52):F(0xEC52) + 33]), "s": list(fx[F(0xECD6):F(0xECD6) + 23])}
    # 技：1〜$15＝地上，$16〜＝空中
    pt = lambda o: u16(b12, o) - 0xA000
    def seq(o):
        s = []
        while b12[o] and len(s) < 32: s.append(b12[o]); o += 1
        return s
    d["pow"] = list(b12[0x6A9:0x6A9 + 27]); d["hitx"] = [s8(b12[0xB43 + i * 2]) for i in range(27)]; d["hity"] = [s8(b12[0xB42 + i * 2]) for i in range(27)]
    d["body"] = [[s8(v) for v in b12[o:o + 94]] for o in (0xBD6, 0xB78, 0xC92, 0xC34, 0xD4E, 0xCF0, 0xE0A, 0xDAC)]     # 横・縦×4 か所
    d["bonus"] = list(b12[0xB03:0xB07])
    po = []
    for c in range(1, 0x16):
        s = seq(pt(0x4A3 + c * 2)); h = b12[0x576 + c]; po.append(s[h] if h < len(s) else {2: 3, 5: 2}[c])
    j1, j2, j3, j4 = (pt(0x276 + i * 2) for i in (1, 2, 3, 4))
    po += [b12[j1 + 1], b12[j1 + 5], b12[j2 + 1], b12[j3 + 1], b12[j4]]
    d["pose"] = po
    d["range"] = {"mid": list(b12[0x8AB:0x8B4]), "down": list(b12[0x721:0x725]), "up": list(b12[0x7C6:0x7CA])}
    # レベルの計算（$CDF4）の表，合言葉の字の並びと混ぜ方，占いの方角
    d["sq"] = list(fx[F(0xCF48):F(0xCF48) + 8]); d["wl"] = list(fx[F(0xCF50):F(0xCF50) + 14])
    d["pwc"] = text(bytes(b10[0x3FD:0x43D])); d["pwx"] = list(b10[0x546:0x566]); d["pwt"] = list(b10[0x3FD:0x43D])
    d["enc"] = [list(fx[F(0xF776):F(0xF776) + 6]), list(fx[F(0xF77D):F(0xF77D) + 6])]
    d["cloth"] = list(b10[0x1D4E:0x1D4E + 17])
    d["zone"] = [list(b13[0xE00:0xE21]), list(b13[0xE21:0xE21 + 89])]
    return d
