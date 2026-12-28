#!/usr/bin/env python3
"""DPCM 打楽器を合成して build/dpcm.bin と build/dpcm_tab.asm を作る（すべて計算で生成）"""
import os, math, random
B = os.path.join(os.path.dirname(__file__), '..', 'build')
SR = 33144.0
random.seed(3)

def synth(kind):
    n = int(SR * {'kick': 0.11, 'snare': 0.13, 'tomh': 0.12, 'toml': 0.15}[kind])
    out, ph = [], 0.0
    for i in range(n):
        t = i / SR
        if kind == 'kick':
            f = 45 + 130 * math.exp(-t * 38); a = 44 * math.exp(-t * 16)
        elif kind == 'tomh':
            f = 140 + 110 * math.exp(-t * 20); a = 38 * math.exp(-t * 15)
        elif kind == 'toml':
            f = 80 + 80 * math.exp(-t * 16); a = 40 * math.exp(-t * 12)
        else:
            f = 185; a = 16 * math.exp(-t * 30)
        ph += 2 * math.pi * f / SR
        v = a * math.sin(ph)
        if kind == 'snare':
            v += random.uniform(-1, 1) * 42 * math.exp(-t * 22)
        out.append(64 + v)
    return out

def encode(sig):
    nbytes = ((len(sig) // 8 - 1) // 16) * 16 + 1
    lvl, bits = 64, []
    for i in range(nbytes * 8):
        tgt = sig[i] if i < len(sig) else 64
        if tgt > lvl and lvl <= 125:
            bits.append(1); lvl += 2
        else:
            bits.append(0)
            if lvl >= 2: lvl -= 2
    return bytes(sum(bits[i * 8 + j] << j for j in range(8)) for i in range(nbytes))

data = bytearray(); tab = []
for k in ('kick', 'snare', 'tomh', 'toml'):
    while len(data) % 64: data.append(0x55)
    e = encode(synth(k)); tab.append((len(data), len(e))); data += e
open(os.path.join(B, 'dpcm.bin'), 'wb').write(data)
# 2つ目のキット（punch: 短く硬い．fcm_dpcm で合成）はバンク14 の $D800 に置く
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fcm_dpcm
d2, t2 = fcm_dpcm.build('punch', base=0xD800)
open(os.path.join(B, 'dpcm2.bin'), 'wb').write(d2)
tab2 = [t2[k] for k in fcm_dpcm.ORDER]
# 3つ目のキット（band: タム3音程．クラッシュとゴーストはノイズ側を使うので入れない）はバンク30（プレイ本体）の $CC00 に置く
BAND = ('kick', 'snare', 'tom_h', 'tom_m', 'tom_l')
d3, t3 = fcm_dpcm.build('band', base=0xCC00, only=BAND)
assert len(d3) <= 0xC00, len(d3)
open(os.path.join(B, 'dpcm3.bin'), 'wb').write(d3)
tab2 += [t3[k] for k in BAND]
with open(os.path.join(B, 'dpcm_tab.asm'), 'w') as f:
    f.write('dmc_addr:\t.db ' + ','.join(['$%02X' % ((0xE000 + a - 0xC000) // 64) for a, l in tab] + ['$%02X' % a for a, l in tab2]) + '\n')
    f.write('dmc_len:\t.db ' + ','.join(['$%02X' % ((l - 1) // 16) for a, l in tab] + ['$%02X' % l for a, l in tab2]) + '\n')
with open(os.path.join(B, 'period.asm'), 'w') as f:
    per = [min(2047, int(round(1789773.0 / (16 * 55.0 * 2 ** (i / 12.0)))) - 1) for i in range(100)]
    for nm, vals in (('per_lo', [p & 255 for p in per]), ('per_hi', [p >> 8 for p in per])):
        f.write(nm + ':\n' + ''.join('\t.db ' + ','.join(str(v) for v in vals[i:i + 16]) + '\n' for i in range(0, 100, 16)))
print('dpcm: %d bytes + キット2 %d bytes + キット3 %d bytes' % (len(data), len(d2), len(d3)))
