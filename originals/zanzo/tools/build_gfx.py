#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""グラフィック一式を生成: build/chr.bin, build/bankNN.bin, build/banks.s, build/scenes.inc, build/sprites.inc"""
import os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import gfxlib as G
import scene as SC
import sprites as SP

t0 = time.time()
os.makedirs('build/preview', exist_ok=True)
chr_ = G.Chr()
SC.hud_font(chr_)
sp = SP.build_sprites()
chr_.data[0:4096] = sp.sheets[0].chr(); chr_.data[4096:8192] = sp.sheets[1].chr()
# 1KB バンク 30 (タイル 1920-1983): 番号 1 のべた塗り．HUD のある画面で「走査線 0 の先頭タイル」を黒く出すために使う
for t in range(1920, 1984):
    chr_.data[t * 16:t * 16 + 16] = bytes([0xFF] * 8 + [0] * 8)
open('build/sprites.inc', 'w').write(sp.asm())
SPR_PALS = [(0x30, 0x2C, 0x02), (0x30, 0x27, 0x16), (0x30, 0x16, 0x06), (0x34, 0x24, 0x04)]
SP.sheet_preview(sp, SPR_PALS, 'build/preview/sprites.png')
print('sprites: %d + %d cells, %d frames' % (len(sp.sheets[0].cells), len(sp.sheets[1].cells), len(sp.frames)))

import stage_all
scenes, stages = stage_all.build(chr_)
banks = SC.Banks()
asm = SC.scenes_asm(scenes, stages, banks)
asm += 'spr_pal: .byte ' + ','.join('$%02X' % c for p in SPR_PALS for c in p) + '\n'
open('build/scenes.inc', 'w').write(asm)
open('build/banks.s', 'w').write(banks.write())
# 下画面の航路図に使う地形（列ごとの天井と床）と進む速さ
import json
json.dump([dict(speed=st[3], ceil=[int(v) for v in st[2].ceil], floor=[int(v) for v in st[2].floor]) for st in stages], open('build/terrain.json', 'w'))
open('build/chr.bin', 'wb').write(bytes(chr_.data))
print('chr static used per page:', [n - G.STATIC_BASE for n in chr_.static_next], 'anim:', chr_.anim_next - G.ANIM_BASE)
print('gfx done in %.1fs' % (time.time() - t0))
