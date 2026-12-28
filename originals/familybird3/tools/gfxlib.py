#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""FamilyBird3 グラフィック変換ライブラリ

原画は「NES の色番号 (0-63) を画素値にした 2 次元配列」で扱う (numpy uint8)．
  - ChrRom      : 4KB バンク単位の CHR-ROM 詰め込み (各バンクのタイル 0 は必ず空白)
  - find_palettes: 画像から「背景色 1 + 3色 x 4 組」のパレットを自動で探す
  - convert_bg  : 8x8 タイルごとに最適なパレットを選び，MMC5 ExGrafix 用の
                  ネームテーブル値 (タイル番号) と拡張属性 (パレット2bit+4KBバンク6bit) にする
  - rgb_to_nes  : 任意の PNG (RGB) を NES 色番号の配列へ減色する (差し替え枠用)
"""
import numpy as np
from PIL import Image

# NES 2C02 パレット (一般的な近似値)
_PAL_HEX = """
626262 001FB2 2404C8 5200B2 730076 800024 730B00 522800 244400 005700 005C00 005324 003C76 000000 000000 000000
ABABAB 0D57FF 4B30FF 8A13FF BC08D6 D21269 C72E00 9D5400 607B00 209800 00A300 009942 007DB4 000000 000000 000000
FFFFFF 53AEFF 9085FF D365FF FF57FF FF5DCF FF7757 FA9E00 BDC700 7AE700 43F611 26EF7E 2CD5F6 4E4E4E 000000 000000
FFFFFF B6E1FF CED1FF E9C3FF FFBCFF FFBDF4 FFC6C3 FFD59A E9E681 CEF481 B6FB9A A9FAC3 A9F0F4 B8B8B8 000000 000000
"""
NESPAL = np.array([[int(h[i:i+2], 16) for i in (0, 2, 4)] for h in _PAL_HEX.split()], dtype=np.int32)
# 使ってよい色 (黒は $0F に統一，$0D は使用禁止，$20 と $30 は同じ白なので $30 に統一)
USABLE = [c for c in range(64) if (c & 15) < 13 and c not in (0x0D, 0x20)] + [0x0F, 0x2D, 0x3D]

def _dist_matrix():
    # 知覚に少し寄せた重み付き RGB 距離
    w = np.array([0.30, 0.59, 0.11])
    d = NESPAL[:, None, :] - NESPAL[None, :, :]
    return (d * d * w).sum(axis=2)
DIST = _dist_matrix()

def to_rgb(arr):
    """NES 色番号配列 -> RGB PIL 画像 (プレビュー用)"""
    return Image.fromarray(NESPAL[arr].astype(np.uint8), 'RGB')

def rgb_to_nes(img, dither=True, colors=None):
    """RGB 画像を NES 色番号配列へ．colors を与えるとその色だけを使う．"""
    cols = np.array(colors if colors is not None else USABLE)
    a = np.asarray(img.convert('RGB'), dtype=np.float64).copy()
    h, w, _ = a.shape
    out = np.zeros((h, w), dtype=np.uint8)
    pal = NESPAL[cols].astype(np.float64)
    wgt = np.array([0.30, 0.59, 0.11])
    bayer = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16.0 - 0.5
    for y in range(h):
        row = a[y]
        if dither:
            row = row + (bayer[y & 3][np.arange(w) & 3] * 40.0)[:, None]
        d = ((row[:, None, :] - pal[None, :, :]) ** 2 * wgt).sum(axis=2)
        out[y] = cols[d.argmin(axis=1)]
    return out

def reduce_colors(arr, n):
    """使う色を多い順に n 色まで減らす (残りは最も近い色へ寄せる)"""
    cnt = np.bincount(arr.ravel(), minlength=64)
    keep = list(np.argsort(-cnt)[:n])
    keep = [c for c in keep if cnt[c] > 0]
    lut = np.arange(64, dtype=np.uint8)
    for c in range(64):
        if cnt[c] and c not in keep:
            lut[c] = keep[int(np.argmin(DIST[c][keep]))]
    return lut[arr]

# ---------------------------------------------------------------- CHR-ROM
class ChrRom:
    """4KB バンク (256 タイル) 単位の CHR-ROM．BG 用バンクはタイル 0 を空白に固定する．"""
    def __init__(self, nbanks=64):
        self.nbanks = nbanks
        self.banks = []          # bytearray(4096)
        self.used = []           # 使用タイル数
        self.kind = []           # 'bg' / 'spr'
        self.lookup = {}         # (group, tile bytes) -> (bank, idx)
        self.cur = {}            # group -> 現在詰めている bank

    def _new_bank(self, kind):
        if len(self.banks) >= self.nbanks:
            raise RuntimeError('CHR-ROM が足りません')
        self.banks.append(bytearray(4096)); self.kind.append(kind)
        self.used.append(1 if kind == 'bg' else 0)
        return len(self.banks) - 1

    def add_bg_tile(self, tile, group='bg'):
        """16 バイトのタイルを登録して (bank, idx) を返す．同じ絵は使い回す．"""
        tile = bytes(tile)
        if tile == bytes(16):
            b = self.cur.get(group)
            if b is None:
                b = self.cur[group] = self._new_bank('bg')
            return (b, 0)
        key = tile
        if key in self.lookup:
            return self.lookup[key]
        b = self.cur.get(group)
        if b is None or self.used[b] >= 256:
            b = self.cur[group] = self._new_bank('bg')
        i = self.used[b]; self.used[b] += 1
        self.banks[b][i*16:i*16+16] = tile
        self.lookup[key] = (b, i)
        return (b, i)

    def add_sprite_bank(self, tiles):
        """スプライト用に 4KB バンクを 1 つ確保し，タイル列 (最大256) を先頭から置く．bank 番号を返す"""
        b = self._new_bank('spr')
        for i, t in enumerate(tiles):
            self.banks[b][i*16:i*16+16] = bytes(t)
        self.used[b] = len(tiles)
        return b

    def tobytes(self):
        out = bytearray()
        for b in self.banks: out += b
        out += bytes(4096) * (self.nbanks - len(self.banks))
        return bytes(out)

def tile_bytes(px):
    """8x8 の 0-3 配列 -> NES 2bpp 16 バイト"""
    out = bytearray(16)
    for y in range(8):
        lo = hi = 0
        for x in range(8):
            v = int(px[y][x])
            lo = (lo << 1) | (v & 1); hi = (hi << 1) | (v >> 1)
        out[y] = lo; out[8+y] = hi
    return bytes(out)

# ---------------------------------------------------------------- パレット探索
def _tile_hist(arr):
    h, w = arr.shape
    th, tw = h // 8, w // 8
    t = arr[:th*8, :tw*8].reshape(th, 8, tw, 8).transpose(0, 2, 1, 3).reshape(th*tw, 64)
    H = np.zeros((th*tw, 64), dtype=np.int32)
    for c in range(64):
        H[:, c] = (t == c).sum(axis=1)
    return H

def _pal_err(H, pal, bg):
    """各タイルを パレット pal(3色)+bg で描いたときの誤差"""
    cols = [bg] + list(pal)
    dmin = DIST[:, cols].min(axis=1)          # 各色 -> そのパレットでの最小誤差
    return H @ dmin

def _best_triple(Hs_tiles, used, bg):
    """タイル群に対して誤差が最小になる 3 色の組を総当たりで選ぶ (候補が多いときは使用量の多い 16 色に絞る)"""
    import itertools
    tot = Hs_tiles.sum(axis=0)
    cand = [c for c in sorted(used, key=lambda c: -tot[c]) if tot[c] > 0][:16]
    if len(cand) <= 3:
        cand = (cand + [c for c in used if c not in cand] + used)[:3]
        return [int(c) for c in cand]
    Dc = DIST[:, cand]                       # (64, ncand)
    dbg = DIST[:, bg]
    best = None
    for tri in itertools.combinations(range(len(cand)), 3):
        dmin = np.minimum(dbg, Dc[:, tri].min(axis=1))
        e = float((Hs_tiles @ dmin).sum())
        if best is None or e < best[0]: best = (e, tri)
    return [int(cand[i]) for i in best[1]]

def find_palettes(arr, bg=None, fixed=(), nfree=None, iters=12, seed=1, tries=6):
    """画像 arr に対して 背景色 bg と 4 組のパレットを探す．
    fixed: 先に決めてあるパレット (3色のリスト) の列．残りを自動で決める．
    戻り値 (bg, [pal0, pal1, pal2, pal3])"""
    H = _tile_hist(arr)
    if bg is None:
        bg = int(np.bincount(arr.ravel(), minlength=64).argmax())
    fixed = [list(p) for p in fixed]
    nfree = 4 - len(fixed) if nfree is None else nfree
    used = [c for c in range(64) if H[:, c].sum() > 0 and c != bg]
    rng = np.random.RandomState(seed)
    best = None
    for tr in range(tries):
        pals = [list(rng.choice(used, 3, replace=len(used) < 3)) for _ in range(nfree)]
        for it in range(iters):
            allp = fixed + pals
            E = np.stack([_pal_err(H, p, bg) for p in allp], axis=1)
            asg = E.argmin(axis=1)
            for k in range(nfree):
                idx = np.where(asg == len(fixed) + k)[0]
                if len(idx) == 0:
                    # 使われていないパレットは誤差の大きいタイルの色で作り直す
                    worst = int(E.min(axis=1).argmax())
                    cs = [c for c in np.argsort(-H[worst]) if c != bg and H[worst, c] > 0][:3]
                    while len(cs) < 3: cs.append(used[rng.randint(len(used))])
                    pals[k] = [int(c) for c in cs]
                    continue
                pals[k] = _best_triple(H[idx], used, bg)
        allp = fixed + pals
        E = np.stack([_pal_err(H, p, bg) for p in allp], axis=1)
        tot = float(E.min(axis=1).sum())
        if best is None or tot < best[0]:
            best = (tot, [list(map(int, p)) for p in allp])
    return bg, best[1], best[0]

def convert_bg(arr, bg, pals, chr_rom, group='bg'):
    """arr (H,W: 8の倍数) を ExGrafix 用に変換．
    戻り値 (nt, ex, err): nt[r][c]=タイル番号, ex[r][c]=パレット<<6 | 4KBバンク"""
    h, w = arr.shape
    th, tw = h // 8, w // 8
    nt = np.zeros((th, tw), dtype=np.uint8); ex = np.zeros((th, tw), dtype=np.uint8)
    luts = []
    for p in pals:
        cols = [bg] + list(p)
        luts.append((DIST[:, cols].argmin(axis=1).astype(np.uint8), DIST[:, cols].min(axis=1)))
    toterr = 0.0
    for r in range(th):
        for c in range(tw):
            t = arr[r*8:r*8+8, c*8:c*8+8]
            best = None
            for k, (lut, dm) in enumerate(luts):
                e = float(dm[t].sum())
                if best is None or e < best[0] - 1e-9:
                    best = (e, k)
            e, k = best
            toterr += e
            px = luts[k][0][t]
            b, i = chr_rom.add_bg_tile(tile_bytes(px), group)
            if not px.any():
                k = 0
            nt[r, c] = i; ex[r, c] = (k << 6) | b
    return nt, ex, toterr

def render_bg(nt, ex, chr_rom, bg, pals):
    """変換結果を NES 色番号配列へ戻す (確認用プレビュー)"""
    th, tw = nt.shape
    out = np.zeros((th*8, tw*8), dtype=np.uint8)
    for r in range(th):
        for c in range(tw):
            b = int(ex[r, c]) & 63; k = int(ex[r, c]) >> 6; ti = int(nt[r, c])
            d = chr_rom.banks[b][ti*16:ti*16+16]
            cols = [bg] + list(pals[k])
            for y in range(8):
                for x in range(8):
                    v = ((d[y] >> (7-x)) & 1) | (((d[8+y] >> (7-x)) & 1) << 1)
                    out[r*8+y, c*8+x] = cols[v]
    return out

# ---------------------------------------------------------------- スプライト
def ascii_sprite(rows, key='.123'):
    """文字で描いた絵 -> 0-3 の配列．key の並びが色番号 0,1,2,3"""
    h = len(rows); w = max(len(r) for r in rows)
    a = np.zeros((h, w), dtype=np.uint8)
    for y, r in enumerate(rows):
        for x, ch in enumerate(r):
            a[y, x] = key.index(ch) if ch in key else 0
    return a

def sprite_tiles_8x16(a):
    """幅8の倍数・高さ16 の 0-3 配列を 8x16 スプライト用タイル列 (上,下,上,下...) にする"""
    h, w = a.shape
    assert h == 16 and w % 8 == 0, (h, w)
    out = []
    for c in range(w // 8):
        out.append(tile_bytes(a[0:8, c*8:c*8+8]))
        out.append(tile_bytes(a[8:16, c*8:c*8+8]))
    return out
