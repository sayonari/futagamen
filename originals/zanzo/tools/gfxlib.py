# -*- coding: utf-8 -*-
"""ZANZO DRIVE グラフィック変換ライブラリ
原画 (numpy RGB) -> MMC5 ExGrafix 用タイル (8x8 ごとに 4 パレットから最良を選択) へ変換する．
原画はすべてこのリポジトリ内のコードで手続き的に描く (外部素材なし)．
"""
import numpy as np

NESPAL = [
 (84,84,84),(0,30,116),(8,16,144),(48,0,136),(68,0,100),(92,0,48),(84,4,0),(60,24,0),
 (32,42,0),(8,58,0),(0,64,0),(0,60,0),(0,50,60),(0,0,0),(0,0,0),(0,0,0),
 (152,150,152),(8,76,196),(48,50,236),(92,30,228),(136,20,176),(160,20,100),(152,34,32),(120,60,0),
 (84,90,0),(40,114,0),(8,124,0),(0,118,40),(0,102,120),(0,0,0),(0,0,0),(0,0,0),
 (236,238,236),(76,154,236),(120,124,236),(176,98,236),(228,84,236),(236,88,180),(236,106,100),(212,136,32),
 (160,170,0),(116,196,0),(76,208,32),(56,204,108),(56,180,204),(60,60,60),(0,0,0),(0,0,0),
 (236,238,236),(168,204,236),(188,188,236),(212,178,236),(236,174,236),(236,174,212),(236,180,176),(228,196,144),
 (204,210,120),(180,222,120),(168,226,144),(152,226,180),(160,214,228),(160,162,160),(0,0,0),(0,0,0)]
NESRGB = np.array(NESPAL, dtype=np.float32)
# 使ってよい色 ($0D は使わない, 黒は $0F, 重複する白/黒は除く)
USABLE = [c for c in range(64) if (c & 15) < 13 and c not in (0x0D, 0x20)] + [0x0F, 0x2D, 0x3D, 0x00, 0x10]
USABLE = sorted(set(USABLE))
W3 = np.array([0.55, 1.0, 0.33], dtype=np.float32)   # 知覚重み (R,G,B)

COHERE = 14000.0      # となりのマスと色の組をそろえる強さ（1 マス分の誤差の単位）
BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]], dtype=np.float32) / 16.0 - 0.47


# ---------------------------------------------------------------- ノイズ
def _lattice(gw, gh, seed):
    return np.random.RandomState(seed).rand(gh + 1, gw + 1).astype(np.float32)


def vnoise(w, h, cell, seed, tilex=True, celly=None):
    """値ノイズ (0..1)．tilex=True で横方向に周期 w で繰り返せる．"""
    celly = celly or cell
    gw = max(1, int(round(w / cell)))
    gh = max(1, int(np.ceil(h / celly)))
    lat = _lattice(gw, gh, seed)
    if tilex:
        lat[:, gw] = lat[:, 0]
    xs = np.arange(w, dtype=np.float32) * gw / w
    ys = np.arange(h, dtype=np.float32) / celly
    xi = np.minimum(xs.astype(int), gw - 1); yi = np.minimum(ys.astype(int), gh - 1)
    xf = xs - xi; yf = ys - yi
    xf = xf * xf * (3 - 2 * xf); yf = yf * yf * (3 - 2 * yf)
    a = lat[yi][:, xi]; b = lat[yi][:, xi + 1]; c = lat[yi + 1][:, xi]; d = lat[yi + 1][:, xi + 1]
    top = a + (b - a) * xf[None, :]; bot = c + (d - c) * xf[None, :]
    return top + (bot - top) * yf[:, None]


def fbm(w, h, cell, seed, octaves=4, tilex=True, celly=None, gain=0.5):
    out = np.zeros((h, w), dtype=np.float32); amp = 1.0; tot = 0.0
    cy = celly or cell
    for o in range(octaves):
        if cell < 1.5: break
        out += amp * vnoise(w, h, cell, seed + o * 131, tilex, cy)
        tot += amp; amp *= gain; cell /= 2; cy = max(cy / 2, 1.5)
    return out / tot


def lerp(a, b, t):
    a = np.asarray(a, dtype=np.float32); b = np.asarray(b, dtype=np.float32)
    t = np.asarray(t, dtype=np.float32)
    return a + (b - a) * t[..., None]


def ramp(t, stops):
    """t(0..1) の配列を色の折れ線グラデーションへ．stops = [(位置, (r,g,b)), ...]"""
    t = np.clip(np.asarray(t, dtype=np.float32), 0, 1)
    out = np.zeros(t.shape + (3,), dtype=np.float32)
    for (p0, c0), (p1, c1) in zip(stops[:-1], stops[1:]):
        m = (t >= p0) & (t <= p1)
        k = (t - p0) / max(p1 - p0, 1e-6)
        out[m] = lerp(c0, c1, k)[m]
    out[t < stops[0][0]] = stops[0][1]; out[t > stops[-1][0]] = stops[-1][1]
    return out


def nes(c):
    return NESRGB[c]


# ---------------------------------------------------------------- パレット最適化と変換
def _tile_err(img, pal4):
    """img (H,W,3), pal4 = 4 色の NES 番号．タイルごとの誤差 (H/8, W/8) と最近色番号を返す"""
    cols = NESRGB[list(pal4)]                       # (4,3)
    d = ((img[:, :, None, :] - cols[None, None, :, :]) ** 2 * W3).sum(-1)   # (H,W,4)
    e = d.min(-1)
    H, W = e.shape
    return e.reshape(H // 8, 8, W // 8, 8).sum((1, 3))


def optimize_palettes(img, bg, init, passes=2, sub=1, log=None):
    """4 パレット×3 色を，タイルごとに最良パレットを選ぶ前提で誤差が小さくなるよう貪欲に入れ替える"""
    H, W, _ = img.shape
    im = img[: H // 8 * 8, : W // 8 * 8]
    if sub > 1:   # タイル単位で間引く
        t = im.reshape(H // 8, 8, W // 8, 8, 3)
        hsh = (np.arange(H // 8)[:, None] * 7 + np.arange(W // 8)[None, :] * 3) % sub == 0
        t = t[hsh]                                   # (n,8,8,3)
        im = t.transpose(1, 0, 2, 3).reshape(8, -1, 3)
    pals = [list(p) for p in init]
    errs = [_tile_err(im, [bg] + p) for p in pals]

    def total(es):
        return float(np.minimum.reduce(es).sum())
    best = total(errs)
    for _ in range(passes):
        for pi in range(4):
            for ci in range(3):
                keep = pals[pi][ci]; bc = keep; be = best; berr = errs[pi]
                for c in USABLE:
                    if c == bg or c in pals[pi]: continue
                    trial = list(pals[pi]); trial[ci] = c
                    e = _tile_err(im, [bg] + trial)
                    tt = total(errs[:pi] + [e] + errs[pi + 1:])
                    if tt < be - 1e-3:
                        be, bc, berr = tt, c, e
                pals[pi][ci] = bc; errs[pi] = berr; best = be
    if log: print('  palette', log, ' '.join(','.join('%02X' % c for c in p) for p in pals), 'err=%.0f' % best)
    return pals


def convert(img, bg, pals, dither=22.0, yofs=0, ban=()):
    """img (H,W,3) -> (tiles[(H/8,W/8)] bytes16, palidx[(H/8,W/8)])．dither は Bayer の強さ"""
    H, W, _ = img.shape
    assert H % 8 == 0 and W % 8 == 0, (H, W)
    by = BAYER[(np.arange(H)[:, None] + yofs) % 4, np.arange(W)[None, :] % 4] * dither
    dimg = img + by[..., None]
    errs = []; idxs = []
    for p in pals:
        cols = NESRGB[[bg] + list(p)]
        d0 = ((img[:, :, None, :] - cols[None, None]) ** 2 * W3).sum(-1)
        d1 = ((dimg[:, :, None, :] - cols[None, None]) ** 2 * W3).sum(-1)
        # 選択は「ディザ後の見た目」を 2x2 平均で評価するのが理想だが，簡易に元画像との誤差で選ぶ
        errs.append(d0.min(-1).reshape(H // 8, 8, W // 8, 8).sum((1, 3)))
        idxs.append(d1.argmin(-1).astype(np.uint8))
    errs = np.stack(errs)
    for k in ban: errs[k] = 1e12          # この絵では使わない色の組
    # となりと同じ色の組を選びやすくする：わずかな誤差の差で 1 マスだけ別の組になり，四角い斑点が出るのを防ぐ
    pal = errs.argmin(0); h8, w8 = pal.shape; sel = np.arange(len(pals))[:, None, None]
    for _ in range(6):
        p = np.pad(pal, 1, constant_values=-1)
        same = sum((sel == n[None]).astype(np.float32) for n in (p[:-2, 1:-1], p[2:, 1:-1], p[1:-1, :-2], p[1:-1, 2:]))
        new = (errs - COHERE * same).argmin(0); chk = (np.add.outer(np.arange(h8), np.arange(w8)) + _) % 2 == 0
        pal = np.where(chk, new, pal)
    pal = pal.astype(np.uint8)
    idxs = np.stack(idxs)                                                  # (4,H,W)
    palpix = np.repeat(np.repeat(pal, 8, 0), 8, 1)
    pix = np.take_along_axis(idxs, palpix[None], 0)[0]                     # (H,W) 0..3
    return pix, pal


def pix_to_tiles(pix):
    """(H,W) 0..3 -> (H/8, W/8) の bytes(16) 配列 (list of list)"""
    H, W = pix.shape
    t = pix.reshape(H // 8, 8, W // 8, 8).transpose(0, 2, 1, 3)          # (ty,tx,8,8)
    wts = (1 << np.arange(7, -1, -1)).astype(np.uint16)
    lo = ((t & 1) * wts).sum(-1).astype(np.uint8); hi = (((t >> 1) & 1) * wts).sum(-1).astype(np.uint8)
    both = np.concatenate([lo, hi], -1)                                    # (ty,tx,16)
    return [[both[y, x].tobytes() for x in range(W // 8)] for y in range(H // 8)]


def preview(pix, pal, bg, pals):
    """変換結果を RGB 画像へ戻す (目視確認用)"""
    H, W = pix.shape
    lut = np.zeros((4, 4, 3), dtype=np.uint8)
    for i, p in enumerate(pals):
        lut[i] = NESRGB[[bg] + list(p)]
    palpix = np.repeat(np.repeat(pal, 8, 0), 8, 1)
    return lut[palpix, pix]


# ---------------------------------------------------------------- CHR 配置
PAGE_TILES = 16384
SPR_TILES = 2048        # ページ0 先頭: スプライト用 (1KB バンク 0..31)
ANIM_BASE = 2048        # 各ページ 2048..4095: $5130 切替アニメ用 (ページ番号 = コマ)
ANIM_TILES = 2048
STATIC_BASE = 4096


class Chr:
    def __init__(self):
        self.data = bytearray(PAGE_TILES * 16 * 4)
        self.static_next = [STATIC_BASE] * 4
        self.anim_next = ANIM_BASE
        self.anim_map = {}
        self.l0map = {}; self.l0next = {}

    def put(self, page, idx, b):
        o = (page * PAGE_TILES + idx) * 16
        self.data[o:o + 16] = b

    def new_set(self, need=0, page=None):
        if page is None:
            page = min(range(4), key=lambda p: self.static_next[p])
        return TileSet(self, page)

    def line0_tile(self, page, b):
        """下位バイトが $FF の空き番号へタイルを置く (走査線 0 の先頭タイル用)．戻り値はページ内の番号"""
        key = (page, bytes(b))
        if key not in self.l0map:
            k = self.l0next.get(page, 17)
            i = k * 256 + 255
            assert i < PAGE_TILES
            self.l0next[page] = k + 1
            self.put(page, i, b); self.l0map[key] = i
        return self.l0map[key]

    def anim_tile(self, frames):
        """4 コマ分の同位置タイル -> アニメ領域の番号"""
        key = b''.join(frames)
        if key not in self.anim_map:
            i = self.anim_next; self.anim_next += 1
            assert i < ANIM_BASE + ANIM_TILES, 'anim region full'
            for p in range(4):
                self.put(p, i, frames[p])
            self.anim_map[key] = i
        return self.anim_map[key]


class TileSet:
    def __init__(self, chr_, page):
        self.chr = chr_; self.page = page; self.map = {}

    def tile(self, b):
        if b not in self.map:
            if self.chr.static_next[self.page] & 255 == 255:      # 下位バイト $FF の番号は「走査線 0 の先頭タイル」用に空けておく
                self.chr.static_next[self.page] += 1
            i = self.chr.static_next[self.page]
            assert i < PAGE_TILES, 'page %d full' % self.page
            self.chr.static_next[self.page] = i + 1
            self.chr.put(self.page, i, b)
            self.map[b] = i
        return self.map[b]


def cells(tileset, tiles, pal):
    """tiles[y][x] (bytes16), pal[y][x] -> (nt[y][x], ex[y][x])"""
    h = len(tiles); w = len(tiles[0])
    nt = np.zeros((h, w), dtype=np.uint8); ex = np.zeros((h, w), dtype=np.uint8)
    for y in range(h):
        for x in range(w):
            i = tileset.tile(tiles[y][x])
            nt[y, x] = i & 255; ex[y, x] = (int(pal[y][x]) << 6) | (i >> 8)
    return nt, ex


def rle(data):
    """PackBits 風: n<128 -> 続く n+1 バイトをそのまま, n>=128 -> 次の 1 バイトを n-126 回, $FF で終端はしない (長さは呼び出し側が知る)"""
    out = bytearray(); i = 0; n = len(data); data = bytes(data)
    while i < n:
        j = i
        while j < n and data[j] == data[i] and j - i < 129: j += 1
        if j - i >= 3:
            out += bytes([126 + (j - i), data[i]]); i = j
            continue
        k = i
        while k < n and k - i < 128:
            if k + 2 < n and data[k] == data[k + 1] == data[k + 2]: break
            k += 1
        out += bytes([k - i - 1]) + data[i:k]; i = k
    return bytes(out)


# ---------------------------------------------------------------- 文字 (5x7)
FONT = {
 '0': '01110 10001 10011 10101 11001 10001 01110', '1': '00100 01100 00100 00100 00100 00100 01110',
 '2': '01110 10001 00001 00110 01000 10000 11111', '3': '11110 00001 00001 01110 00001 00001 11110',
 '4': '00010 00110 01010 10010 11111 00010 00010', '5': '11111 10000 11110 00001 00001 10001 01110',
 '6': '00110 01000 10000 11110 10001 10001 01110', '7': '11111 00001 00010 00100 01000 01000 01000',
 '8': '01110 10001 10001 01110 10001 10001 01110', '9': '01110 10001 10001 01111 00001 00010 01100',
 'A': '01110 10001 10001 11111 10001 10001 10001', 'B': '11110 10001 10001 11110 10001 10001 11110',
 'C': '01110 10001 10000 10000 10000 10001 01110', 'D': '11100 10010 10001 10001 10001 10010 11100',
 'E': '11111 10000 10000 11110 10000 10000 11111', 'F': '11111 10000 10000 11110 10000 10000 10000',
 'G': '01110 10001 10000 10111 10001 10001 01111', 'H': '10001 10001 10001 11111 10001 10001 10001',
 'I': '01110 00100 00100 00100 00100 00100 01110', 'J': '00111 00010 00010 00010 00010 10010 01100',
 'K': '10001 10010 10100 11000 10100 10010 10001', 'L': '10000 10000 10000 10000 10000 10000 11111',
 'M': '10001 11011 10101 10101 10001 10001 10001', 'N': '10001 11001 10101 10011 10001 10001 10001',
 'O': '01110 10001 10001 10001 10001 10001 01110', 'P': '11110 10001 10001 11110 10000 10000 10000',
 'Q': '01110 10001 10001 10001 10101 10010 01101', 'R': '11110 10001 10001 11110 10100 10010 10001',
 'S': '01111 10000 10000 01110 00001 00001 11110', 'T': '11111 00100 00100 00100 00100 00100 00100',
 'U': '10001 10001 10001 10001 10001 10001 01110', 'V': '10001 10001 10001 10001 10001 01010 00100',
 'W': '10001 10001 10001 10101 10101 11011 10001', 'X': '10001 10001 01010 00100 01010 10001 10001',
 'Y': '10001 10001 01010 00100 00100 00100 00100', 'Z': '11111 00001 00010 00100 01000 10000 11111',
 ' ': '00000 00000 00000 00000 00000 00000 00000', '-': '00000 00000 00000 11111 00000 00000 00000',
 '.': '00000 00000 00000 00000 00000 01100 01100', '!': '00100 00100 00100 00100 00100 00000 00100',
 ':': '00000 01100 01100 00000 01100 01100 00000', '/': '00001 00001 00010 00100 01000 10000 10000',
 '+': '00000 00100 00100 11111 00100 00100 00000', "'": '00100 00100 01000 00000 00000 00000 00000',
 '?': '01110 10001 00001 00110 00100 00000 00100', ',': '00000 00000 00000 00000 01100 00100 01000',
 '(': '00010 00100 01000 01000 01000 00100 00010', ')': '01000 00100 00010 00010 00010 00100 01000',
 '*': '00000 10101 01110 11111 01110 10101 00000', '=': '00000 00000 11111 00000 11111 00000 00000',
 '<': '00010 00100 01000 10000 01000 00100 00010', '>': '01000 00100 00010 00001 00010 00100 01000',
}


def glyph(ch):
    """5x7 -> 8x8 の 0/1 配列 (横に 1px 太らせた 6 幅, 左 1px 余白)"""
    g = np.zeros((8, 8), dtype=np.uint8)
    rows = FONT.get(ch, FONT['?']).split()
    for y, r in enumerate(rows):
        for x, c in enumerate(r):
            if c == '1':
                g[y, x + 1] = 1; g[y, x + 2] = 1
    return g


def text_mask(s, scale=1):
    """文字列 -> (8*scale, 8*len*scale) の 0/1 マスク"""
    m = np.concatenate([glyph(c) for c in s], 1)
    return np.repeat(np.repeat(m, scale, 0), scale, 1)


def draw_text(img, x, y, s, color, shadow=None, scale=1):
    m = text_mask(s, scale).astype(bool)
    h, w = m.shape
    if shadow is not None:
        sub = img[y + scale:y + scale + h, x + scale:x + scale + w]
        mm = m[:sub.shape[0], :sub.shape[1]]
        sub[mm] = shadow
    sub = img[y:y + h, x:x + w]
    mm = m[:sub.shape[0], :sub.shape[1]]
    sub[mm] = color
