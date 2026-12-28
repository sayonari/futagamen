# -*- coding: utf-8 -*-
"""画面 (シーン) とマップの組み立て・資源のバンク詰め・asm 出力"""
import os
import numpy as np
from PIL import Image
import gfxlib as G

F_ANIM, F_WAVE, F_BOSS, F_WAVE2, F_NEAR = 1, 2, 4, 8, 16
HUD_BANK = 16
HUD_EX = 0xC0 | HUD_BANK
PV = 'build/preview'


def tiles_of(img):
    H, W, _ = img.shape
    return img.reshape(H // 8, 8, W // 8, 8, 3).transpose(0, 2, 1, 3, 4).reshape(-1, 8, 8, 3)


def opt_pals(imgs, bg, init, hud=True, log=None, maxtiles=3000):
    t = np.concatenate([tiles_of(i) for i in imgs], 0)
    if len(t) > maxtiles:
        t = t[np.random.RandomState(1).choice(len(t), maxtiles, replace=False)]
    im = t.transpose(1, 0, 2, 3).reshape(8, -1, 3)
    pals = [list(p) for p in init]
    if hud: pals[3][0] = 0x0F; pals[3][2] = 0x30
    # 結果を覚えておく (原画が同じなら再計算しない)
    import hashlib, json
    key = hashlib.md5(im.tobytes() + bytes([bg, int(hud)]) + bytes(c for p in pals for c in p)).hexdigest()
    cpath = 'build/palcache.json'
    cache = json.load(open(cpath)) if os.path.exists(cpath) else {}
    if key in cache:
        if log: print('  pal %-8s (cache) ' % log + ' '.join(','.join('%02X' % c for c in p) for p in cache[key]))
        return cache[key]
    fixed = {(3, 0), (3, 2)} if hud else set()
    errs = [G._tile_err(im, [bg] + p) for p in pals]
    best = float(np.minimum.reduce(errs).sum())
    for _ in range(2):
        for pi in range(4):
            for ci in range(3):
                if (pi, ci) in fixed: continue
                bc = pals[pi][ci]; be = best; berr = errs[pi]
                for c in G.USABLE:
                    if c == bg or c in pals[pi]: continue
                    trial = list(pals[pi]); trial[ci] = c
                    e = G._tile_err(im, [bg] + trial)
                    tt = float(np.minimum.reduce(errs[:pi] + [e] + errs[pi + 1:]).sum())
                    if tt < be - 1e-3: be, bc, berr = tt, c, e
                pals[pi][ci] = bc; errs[pi] = berr; best = be
    if log: print('  pal %-8s bg=%02X ' % (log, bg) + ' '.join(','.join('%02X' % c for c in p) for p in pals) + '  err/tile=%.0f' % (best / im.shape[1] * 8))
    cache[key] = pals
    json.dump(cache, open(cpath, 'w'))
    return pals


class Scene:
    def __init__(self, name, chr_, bg, pals, sp2, page=None):
        self.name = name; self.chr = chr_; self.bg = bg; self.pals = pals; self.sp2 = sp2
        self.set = chr_.new_set(page=page); self.page = self.set.page
        self.nt = np.zeros((30, 32), dtype=np.uint8); self.ex = np.zeros((30, 32), dtype=np.uint8)
        self.bands = []          # (line, ysrc, speed, flags)
        self.pv = np.zeros((240, 256, 3), dtype=np.uint8)
        blank = np.zeros((8, 8), dtype=np.uint8)
        n, e = G.cells(self.set, G.pix_to_tiles(blank), [[0]])
        self.blank = (int(n[0, 0]), int(e[0, 0]))
        self.nt[:] = self.blank[0]; self.ex[:] = self.blank[1]
        self.pv[:] = G.NESRGB[bg]

    def conv(self, img, dither=22.0, yofs=0, ban=()):
        pix, pal = G.convert(img, self.bg, self.pals, dither, yofs, ban)
        return pix, pal

    def put(self, row, col, img, dither=22.0, ban=()):
        """静止画を (row, col) から置く"""
        pix, pal = self.conv(img, dither, row * 8, ban)
        n, e = G.cells(self.set, G.pix_to_tiles(pix), pal)
        h, w = n.shape
        self.nt[row:row + h, col:col + w] = n; self.ex[row:row + h, col:col + w] = e
        self.pv[row * 8:(row + h) * 8, col * 8:(col + w) * 8] = G.preview(pix, pal, self.bg, self.pals)

    def put_anim(self, row, frames, dither=22.0):
        """4 コマのアニメ帯 (幅 256)．パレットは 1 コマ目で決め，全コマ共通にする"""
        pix0, pal = self.conv(frames[0], dither, row * 8)
        pixs = [pix0]
        for f in frames[1:]:
            H, W, _ = f.shape
            by = G.BAYER[(np.arange(H)[:, None] + row * 8) % 4, np.arange(W)[None, :] % 4] * dither
            palpix = np.repeat(np.repeat(pal, 8, 0), 8, 1)
            out = np.zeros((H, W), dtype=np.uint8)
            for pi, p in enumerate(self.pals):
                cols = G.NESRGB[[self.bg] + list(p)]
                d = (((f + by[..., None])[:, :, None, :] - cols[None, None]) ** 2 * G.W3).sum(-1).argmin(-1)
                out[palpix == pi] = d[palpix == pi]
            pixs.append(out)
        tl = [G.pix_to_tiles(p) for p in pixs]
        h = len(tl[0]); w = len(tl[0][0])
        for y in range(h):
            for x in range(w):
                i = self.chr.anim_tile([tl[k][y][x] for k in range(4)])
                self.nt[row + y, x] = i & 255; self.ex[row + y, x] = (int(pal[y, x]) << 6) | (i >> 8)
        self.pv[row * 8:(row + h) * 8] = G.preview(pix0, pal, self.bg, self.pals)

    def hud(self, stage_no):
        rows = [' ' * 32,
                '  SC 0000000   PW 1    SHIP 3   ',
                '  ZANZO \x01\x01\x01\x01\x01\x01\x01\x01 READY   ST %d   ' % stage_no]
        for r, s in enumerate(rows):
            s = (s + ' ' * 32)[:32]
            for c, ch in enumerate(s):
                self.nt[r, c] = ord(ch); self.ex[r, c] = HUD_EX
        self.pv[0:24] = 0
        self.has_hud = True

    def text(self, row, col, s):
        for i, ch in enumerate(s):
            self.nt[row, col + i] = ord(ch); self.ex[row, col + i] = HUD_EX

    def textarea(self, row, col=8, n=16, s=''):
        """あとから文字を書き込めるマス (透明背景の文字, ページ0 専用)"""
        assert self.page == 0
        fixed = bool(s)                      # 文字を焼き込む場合は，空白のマスは絵を残す
        s = (s + ' ' * n)[:n]
        for i, ch in enumerate(s):
            if fixed and ch == ' ': continue
            self.nt[row, col + i] = ord(ch); self.ex[row, col + i] = 0xC0 | (HUD_BANK + 1)

    def band(self, row, speed, flags=0):
        self.bands.append((row * 8, row * 8, speed, flags))

    def fix_line0(self):
        """走査線 0 の先頭 3 タイルは，MMC5 が描画中と認識する前に読まれるため拡張属性が効かず，
        ネームテーブルの番号そのまま (下位 8 ビット) で通常の CHR バンクから引かれる．そこにスプライトの絵が見えないよう，
        行 0 の左 3 マスは「下位バイトが $FF の番号」(スプライト側の $FF 番は空) へ同じ絵を置き直して参照する"""
        page = 0 if getattr(self, 'has_hud', False) else self.page
        for c in range(3):
            idx = ((int(self.ex[0, c]) & 0x3F) << 8) | int(self.nt[0, c])
            o = (page * G.PAGE_TILES + idx) * 16
            b = bytes(self.chr.data[o:o + 16])
            i = self.chr.line0_tile(page, b)
            self.nt[0, c] = i & 255; self.ex[0, c] = (int(self.ex[0, c]) & 0xC0) | (i >> 8)

    def paldata(self):
        return bytes([self.bg] + [c for p in self.pals for c in p] + list(self.sp2))

    def save_preview(self):
        os.makedirs(PV, exist_ok=True)
        Image.fromarray(self.pv).resize((512, 480), Image.NEAREST).save('%s/%s.png' % (PV, self.name))


class StageMap:
    """ストリームする近景．top (T 行, 天井) と bottom (Bn 行, 床) の帯．"""
    def __init__(self, scene, top_img, bot_img, ceil, floor, dither=22.0):
        self.T = 0 if top_img is None else top_img.shape[0] // 8
        self.Bn = 0 if bot_img is None else bot_img.shape[0] // 8
        ref = bot_img if bot_img is not None else top_img
        self.ncols = ref.shape[1] // 8
        parts = []
        pvs = []
        for img, row in ((top_img, 3), (bot_img, 30 - self.Bn)):
            if img is None: continue
            pix, pal = scene.conv(img, dither, row * 8)
            n, e = G.cells(scene.set, G.pix_to_tiles(pix), pal)
            parts.append((n, e)); pvs.append(G.preview(pix, pal, scene.bg, scene.pals))
        self.parts = parts
        self.ceil = ceil; self.floor = floor       # 列ごとの画面 y (px)
        self.colsize = 2 * (self.T + self.Bn) + 2
        os.makedirs(PV, exist_ok=True)
        for i, p in enumerate(pvs):
            Image.fromarray(p).save('%s/%s_map%d.png' % (PV, scene.name, i))
        # 初期画面: NT 列 c に マップ列 c (列 0 だけは列 32)
        rows = ([3] if self.T else []) + ([30 - self.Bn] if self.Bn else [])
        for k, ((n, e), row) in enumerate(zip(parts, rows)):
            h = n.shape[0]
            scene.nt[row:row + h, :] = n[:, 0:32]; scene.ex[row:row + h, :] = e[:, 0:32]
            scene.nt[row:row + h, 0] = n[:, 32]; scene.ex[row:row + h, 0] = e[:, 32]
            scene.pv[row * 8:(row + h) * 8] = pvs[k][:, 0:256]

    def col(self, c):
        b = bytearray()
        for n, e in self.parts:
            b += bytes(n[:, c]) + bytes(e[:, c])
        b += bytes([int(self.ceil[c]), int(self.floor[c])])
        assert len(b) == self.colsize
        return bytes(b)


class Banks:
    """8KB データバンク ($8000-$9FFF) への詰め込み"""
    N = 11                      # バンク 11, 12 は曲データ

    def __init__(self):
        self.b = [bytearray() for _ in range(self.N)]
        self.fresh = 0

    def add(self, data):
        for i in range(self.N):
            if len(self.b[i]) + len(data) <= 0x2000:
                a = 0x8000 + len(self.b[i]); self.b[i] += data
                return i, a
        raise RuntimeError('data banks full')

    def add_map(self, m):
        """列単位のデータ．バンク先頭から置き，列がバンク末尾をまたがないよう次バンクへ続ける"""
        i = max(k for k in range(self.N) if len(self.b[k]) or k == 0)
        if len(self.b[i]): i += 1
        start = i
        for c in range(m.ncols):
            d = m.col(c)
            if len(self.b[i]) + len(d) > 0x2000:
                self.b[i] += b'\xFF' * (0x2000 - len(self.b[i])); i += 1
            self.b[i] += d
        return start, 0x8000

    def write(self):
        L = []
        for i in range(self.N):
            open('build/bank%02d.bin' % i, 'wb').write(bytes(self.b[i]))
            if len(self.b[i]):
                L.append('.segment "DATA%02d"\n.incbin "build/bank%02d.bin"' % (i, i))
        used = ' '.join('%d:%d' % (i, len(self.b[i])) for i in range(self.N) if len(self.b[i]))
        print('  data banks used:', used)
        return '\n'.join(L) + '\n'


def scenes_asm(scenes, stages, banks):
    """scenes: [Scene]，stages: [(scene_idx, arena_idx, StageMap, speed)]"""
    L = ['; 自動生成 (tools/build_gfx.py)']
    recs = []
    for i, s in enumerate(scenes):
        L.append('SC_%s = %d' % (s.name.upper(), i))
        s.fix_line0()
        nt = G.rle(s.nt.tobytes()); ex = G.rle(s.ex.tobytes())
        bk, a = banks.add(nt + ex)
        recs.append((s, bk, a, a + len(nt)))

    def tbl(name, vals, fmt='$%02X'):
        L.append('%s: .byte ' % name + ','.join(fmt % v for v in vals))
    tbl('sc_page', [r[0].page for r in recs])
    tbl('sc_l0', [30 if getattr(r[0], 'has_hud', False) else 31 for r in recs])      # 走査線 0 の先頭タイル用の通常 BG バンク (30 = 黒べた, 31 = 透明)
    tbl('sc_bank', [r[1] | 0x80 for r in recs])
    tbl('sc_nt_lo', [r[2] & 255 for r in recs]); tbl('sc_nt_hi', [r[2] >> 8 for r in recs])
    tbl('sc_ex_lo', [r[3] & 255 for r in recs]); tbl('sc_ex_hi', [r[3] >> 8 for r in recs])
    L.append('sc_pal_lo: .lobytes ' + ','.join('scpal_%d' % i for i in range(len(recs))))
    L.append('sc_pal_hi: .hibytes ' + ','.join('scpal_%d' % i for i in range(len(recs))))
    L.append('sc_band_lo: .lobytes ' + ','.join('scband_%d' % i for i in range(len(recs))))
    L.append('sc_band_hi: .hibytes ' + ','.join('scband_%d' % i for i in range(len(recs))))
    for i, (s, _, _, _) in enumerate(recs):
        L.append('scpal_%d: .byte ' % i + ','.join('$%02X' % b for b in s.paldata()))
        bd = [len(s.bands)]
        for line, ysrc, spd, fl in s.bands:
            v = int(round(spd * 256)) & 0xFFFF
            bd += [line, ysrc, v & 255, v >> 8, fl]
        L.append('scband_%d: .byte ' % i + ','.join('$%02X' % b for b in bd))
    L.append('NUM_STAGES = %d' % len(stages))
    mrec = []
    for (si, ai, m, spd) in stages:
        bk, a = banks.add_map(m)
        mrec.append((bk, a))
    tbl('stg_scene', [s[0] for s in stages], '%d'); tbl('stg_arena', [s[1] for s in stages], '%d')
    tbl('stg_map_bank', [m[0] | 0x80 for m in mrec])
    tbl('stg_cols_lo', [s[2].ncols & 255 for s in stages]); tbl('stg_cols_hi', [s[2].ncols >> 8 for s in stages])
    tbl('stg_top', [s[2].T for s in stages], '%d'); tbl('stg_bot', [s[2].Bn for s in stages], '%d')
    tbl('stg_colsize', [s[2].colsize for s in stages], '%d')
    tbl('stg_spd_lo', [int(round(s[3] * 256)) & 255 for s in stages]); tbl('stg_spd_hi', [int(round(s[3] * 256)) >> 8 for s in stages])
    return '\n'.join(L) + '\n'


def hud_font(chr_):
    """ページ0 バンク16 (タイル 4096+code): 背景=番号1(黒), 文字=番号3(白)"""
    for code in range(256):
        a = np.ones((8, 8), dtype=np.uint8)
        if code == 0: a[:] = 0
        elif code == 1: a[1:7, 0:7] = 3; a[2:6, 1:6] = 1                    # ゲージ 空
        elif code == 2: a[1:7, 0:7] = 3; a[2:4, 1:6] = 2                    # ゲージ 満
        elif code == 3: a[1:7, 0:7] = 2; a[2:6, 1:6] = 3                    # ゲージ 点滅用
        elif code == 4: a[:] = 3                                            # 塗りつぶし 白
        elif code == 5: a[:] = 2
        elif 32 <= code < 96:
            g = G.glyph(chr(code)); a[g > 0] = 3
        t = G.pix_to_tiles(a)[0][0]
        chr_.put(0, G.STATIC_BASE + code, t)
        # バンク17: 背景が透明 (番号0) の文字．ボスの舞台やタイトルで絵の上に重ねる
        b = np.zeros((8, 8), dtype=np.uint8)
        if 32 <= code < 96:
            g = G.glyph(chr(code)); b[g > 0] = 3
        chr_.put(0, G.STATIC_BASE + 256 + code, G.pix_to_tiles(b)[0][0])
    chr_.static_next[0] = G.STATIC_BASE + 512
