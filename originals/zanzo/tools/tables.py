#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""数表を生成: build/tables.inc (sin, 狙い角, 弾速, OAM スロット, 4.4 固定小数の分解)"""
import math
L = ['; 自動生成 (tools/tables.py)']
def tb(name, vals):
    for i in range(0, len(vals), 16):
        L.append(('%s: ' % name if i == 0 else '    ') + '.byte ' + ','.join('$%02X' % (v & 255) for v in vals[i:i + 16]))
tb('sin64', [int(round(127 * math.sin(i * 2 * math.pi / 64))) for i in range(64)])
tb('sin256', [int(round(127 * math.sin(i * 2 * math.pi / 256))) for i in range(256)])
# 狙い角: idx = ady*16 + adx -> 0..16 (0 = x 軸, 16 = y 軸)
tb('aimtab', [int(round(math.atan2(i >> 4, i & 15) / (math.pi / 2) * 16)) if i else 0 for i in range(256)])
SPEEDS = [1.0, 1.4, 1.9, 2.5, 3.2]
vx = []; vy = []
for s in SPEEDS:
    vx += [int(round(16 * s * math.cos(a * 2 * math.pi / 64))) for a in range(64)]
    vy += [int(round(16 * s * math.sin(a * 2 * math.pi / 64))) for a in range(64)]
tb('velx', vx); tb('vely', vy)
tb('lo4', [(v << 4) & 255 for v in range(256)])
tb('hi4', [((v - 256 if v >= 128 else v) >> 4) & 255 for v in range(256)])
tb('slot4', [(i + 3) * 4 for i in range(61)])
tb('mul6', [i * 6 for i in range(40)])
tb('wavetab', [int(round(a * math.sin(i * 2 * math.pi / 64))) for a in (2, 4, 8, 14) for i in range(64)])
open('build/tables.inc', 'w').write('\n'.join(L) + '\n')
