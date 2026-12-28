#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""グラフィック一式を作る: build/chr.bin, build/gfx.inc, build/gfxdata.s, build/preview_*.png"""
import sys, os, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gfxlib import *
import art_common as AC, art_stages as AS, art_pics as AP
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
B = os.path.join(ROOT, 'build'); os.makedirs(B, exist_ok=True)
SLOTS = os.path.join(ROOT, 'art', 'slots')
T = 255
chr_rom = ChrRom(64)
inc = []; data = []

# ---- バンク 0: HUD フォント ----
chr_rom.banks.append(bytearray(AC.build_font_bank())); chr_rom.kind.append('bg'); chr_rom.used.append(256)
FONT_BANK = 0
inc.append('FONT_BANK = %d' % FONT_BANK)
inc.append('HUD_EX = $%02X' % ((3 << 6) | FONT_BANK))
for k, name in enumerate(AC.ICON_ORDER): inc.append('IC_%s = $%02X' % (name.upper(), AC.ICON_BASE + k))

# ---- バンク 1: スプライト ----
tiles, ids = AC.sprite_sheet()
SPR_BANK = chr_rom.add_sprite_bank(tiles)
inc.append('SPR_BANK = %d' % SPR_BANK)
for name, i in ids.items(): inc.append('SPR_%s = $%02X' % (name, i * 2))
print('sprites: %d tiles' % len(tiles))

def bytes_line(bs):
    out = []
    bs = list(bs)
    for i in range(0, len(bs), 32):
        out.append('  .byte ' + ','.join('$%02X' % b for b in bs[i:i+32]))
    return '\n'.join(out)

MODES = {'x1': 1, 'x15': 2, 'x2': 3, 'x3': 4, 'x05': 5, 'x2w': 0x83, 'x15w': 0x82}
SPRPAL_COMMON = [[0x0F, 0x25, 0x30], [0x17, 0x27, 0x38], [0x0F, 0x13, 0x30]]

# ---- ステージ ----
data.append('.segment "B03"')
stages = AS.stage_defs()
boss_tabs = []
for si, st in enumerate(stages):
    bg = st['bg']
    obst = AS.obst_tiles(st['obst'])                    # 8 x 128
    top = st['top']; bot = st['bot']
    ntop = 0 if top is None else top.shape[0] // 8
    nbot = bot.shape[0] // 8
    main_top, main_bot = 3 + ntop, 30 - nbot
    # パレット探索用に全部を 1 枚に並べる
    parts = [np.concatenate([obst, obst], axis=1)]
    if st['sky'] is not None:
        skyimg = np.repeat(np.array(st['sky'], dtype=np.uint8)[:, None], 256, axis=1)
        parts.append(skyimg[: (len(st['sky']) // 8) * 8])
    if top is not None: parts.append(top)
    parts.append(bot)
    boss = st.get('boss')
    if boss is not None: parts.append(np.concatenate([boss, np.full((80, 160), T, dtype=np.uint8)], axis=1))
    sheet = np.concatenate(parts, axis=0)
    sheet = np.where(sheet == T, bg, sheet).astype(np.uint8)
    _, pals, err = find_palettes(sheet, bg=bg, fixed=[], nfree=3, tries=10)
    pals = pals + [st['hud']]
    grp = 'stage%d' % si
    def conv(img):
        img = np.where(img == T, bg, img).astype(np.uint8)
        return convert_bg(img, bg, pals, chr_rom, grp)
    o_nt, o_ex, e1 = conv(obst)
    sky_nt = np.zeros(32, dtype=np.uint8); sky_ex = np.zeros(32, dtype=np.uint8)
    e2 = 0
    if st['sky'] is not None:
        col = np.repeat(np.array(st['sky'], dtype=np.uint8)[:, None], 8, axis=1)
        n = col.shape[0] // 8
        s_nt, s_ex, e2 = conv(col[:n*8])
        for r in range(n):
            if main_top + r < 32: sky_nt[main_top + r] = s_nt[r, 0]; sky_ex[main_top + r] = s_ex[r, 0]
    rowtype = np.zeros(32, dtype=np.uint8)
    fix_nt = np.zeros((8, 32), dtype=np.uint8); fix_ex = np.zeros((8, 32), dtype=np.uint8)
    k = 0; e3 = 0
    for (img, r0) in ((top, 3), (bot, 30 - nbot)):
        if img is None: continue
        f_nt, f_ex, e = conv(img); e3 += e
        for r in range(img.shape[0] // 8):
            rowtype[r0 + r] = k + 1; fix_nt[k] = f_nt[r]; fix_ex[k] = f_ex[r]; k += 1
    assert k <= 8
    print('stage %d %-8s pal=%s err=%.0f/%.0f/%.0f bank=%s' % (si + 1, st['name'], [['%02X' % c for c in p] for p in pals], e1, e2, e3, chr_rom.cur.get(grp)))
    bgpal = []
    for p in pals: bgpal += [bg] + p
    sprpal = []
    for p in SPRPAL_COMMON + [st['sprpal3']]: sprpal += [bg] + p
    bands = []
    bl = list(st['bands'])
    if bl[0][0] != 3: bl.insert(0, (3, 'x1'))
    for (row, mode) in bl: bands += [row * 8, MODES[mode]]
    bands += [0] * (14 - len(bands))
    data.append('stg%d_gfx:' % si)
    for blk in (bgpal, sprpal, sky_nt, sky_ex, o_nt[0], o_ex[0], rowtype, [main_top, main_bot], bands, fix_nt.ravel(), fix_ex.ravel()):
        data.append(bytes_line(blk))
    if boss is not None:
        b_nt, b_ex, eb = conv(boss)
        nboss = len(boss_tabs) + 1; boss_tabs.append(si)
        data.append('boss%d_gfx:' % nboss)
        data.append(bytes_line(b_nt.ravel())); data.append(bytes_line(b_ex.ravel()))
        to_rgb(render_bg(b_nt, b_ex, chr_rom, bg, pals)).resize((384, 320), Image.NEAREST).save(os.path.join(B, 'preview_boss%d.png' % nboss))
        print('  boss%d err=%.0f' % (nboss, eb))
    # プレビュー
    prev = np.full((240, 256), bg, dtype=np.uint8)
    for r in range(3, 30):
        if rowtype[r]:
            prev[r*8:r*8+8] = render_bg(fix_nt[rowtype[r]-1][None, :], fix_ex[rowtype[r]-1][None, :], chr_rom, bg, pals)
        elif sky_nt[r]:
            prev[r*8:r*8+8] = render_bg(np.full((1, 32), sky_nt[r]), np.full((1, 32), sky_ex[r]), chr_rom, bg, pals)
    blk = render_bg(o_nt, o_ex, chr_rom, bg, pals)
    def tl(i): return blk[:, i*8:i*8+8]
    for (c0, rt, rb) in ((6, 3, 12), (14, 3, 9), (22, 3, 14)):
        for r in range(main_top, main_bot):
            for c in range(4):
                e = 0 if c == 0 else (3 if c == 3 else 1 + (c0 + c) % 2)
                if r < rt + 3:
                    t = tl(8 + e) if r == rt + 2 else (tl(4 + (r & 1)) if c == 0 else tl(6 + (r & 1)) if c == 3 else tl((r & 1) * 2 + ((c0 + c) & 1)))
                elif r >= rb + 3:
                    t = tl(12 + e) if r == rb + 3 else (tl(4 + (r & 1)) if c == 0 else tl(6 + (r & 1)) if c == 3 else tl((r & 1) * 2 + ((c0 + c) & 1)))
                else: continue
                prev[r*8:r*8+8, (c0+c)*8:(c0+c)*8+8] = t
    to_rgb(prev).resize((512, 480), Image.NEAREST).save(os.path.join(B, 'preview_stage%d.png' % (si + 1)))
inc.append('NUM_STAGES = %d' % len(stages))
data.append('boss_gfx_lo: .byte ' + ','.join('<boss%d_gfx' % (i + 1) for i in range(len(boss_tabs))))
data.append('boss_gfx_hi: .byte ' + ','.join('>boss%d_gfx' % (i + 1) for i in range(len(boss_tabs))))
data.append('stg_gfx_lo: .byte ' + ','.join('<stg%d_gfx' % i for i in range(len(stages))))
data.append('stg_gfx_hi: .byte ' + ','.join('>stg%d_gfx' % i for i in range(len(stages))))

# ---- 一枚絵 ----
PIC_BG = {'title': 0x30}    # タイトルは PUSH START を空白タイルと交互に書くので，雲の白を背景色にする
J, E = AP.pictures(), AP.pictures(True)
# 日本語と英語の題名は，それぞれのバンクの先頭（同じ番地）に置く：PUSH START の点滅がこの番地を読む
layout = [(4, J[:4], ''), (5, J[4:], ''), (5, E[4:], '_en'), (9, E[:4], '_en')]
tab = {}; last = None
for bank, pics, sfx in layout:
    if bank != last: data.append('.segment "B%02d"' % bank); used = 0; last = bank
    for name, img in pics:
        img, replaced = AP.load_slot(name + sfx, img, SLOTS)
        bg, pals, err = find_palettes(img, bg=PIC_BG.get(name), tries=8)
        nt, ex, e = convert_bg(img, bg, pals, chr_rom, 'pic_' + name + sfx)
        to_rgb(render_bg(nt, ex, chr_rom, bg, pals)).resize((512, 480), Image.NEAREST).save(os.path.join(B, 'preview_pic_%s.png' % (name + sfx)))
        pal = []
        for p in pals: pal += [bg] + p
        used += 16 + 960 + 960; assert used <= 8192
        data.append('pic_%s:' % (name + sfx))
        data.append(bytes_line(pal)); data.append(bytes_line(nt.ravel())); data.append(bytes_line(ex.ravel()))
        tab[name + sfx] = bank
        print('pic %-10s%s err=%.0f bg=%02X' % (name + sfx, ' (差し替え)' if replaced else '', e, bg))
order = [n for n, _ in J] + [n + '_en' for n, _ in E]
data.append('.segment "FIXC"')
data.append('pic_bank: .byte ' + ','.join(str(tab[n]) for n in order))
data.append('pic_lo: .byte ' + ','.join('<pic_%s' % n for n in order))
data.append('pic_hi: .byte ' + ','.join('>pic_%s' % n for n in order))
for i, (n, _) in enumerate(J): inc.append('PIC_%s = %d' % (n.upper(), i))
inc.append('NUM_PICS = %d' % len(J))

open(os.path.join(B, 'chr.bin'), 'wb').write(chr_rom.tobytes())
open(os.path.join(B, 'gfx.inc'), 'w').write('\n'.join(inc) + '\n')
open(os.path.join(B, 'gfxdata.s'), 'w').write('\n'.join(data) + '\n')
print('CHR banks used: %d / %d' % (len(chr_rom.banks), chr_rom.nbanks))
