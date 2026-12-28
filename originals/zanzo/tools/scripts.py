#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""敵の出現台本: 絶対時刻 (2 フレーム単位) で書いて build/scripts.inc を作る．
(時刻, 種類, y, 引数) ．種類に D を付けるとアイテムを落とす"""
DRONE, DART, ORB, TURRET, TURRETV, WASP, SHELL, HEAVY, MINE = range(1, 10)
D = 0x80


def wave(t, typ, y, n, gap=10, dy=0, pstep=8, drop_last=False):
    return [(t + i * gap, typ | (D if drop_last and i == n - 1 else 0), y + dy * i, (i * pstep) & 127) for i in range(n)]


def S1():
    e = []
    e += wave(60, DRONE, 80, 4, drop_last=True)
    e += wave(150, DRONE, 150, 4)
    e += wave(240, DART, 70, 3, 9, 40)
    e += [(320, ORB, 100, 20)]                              # 狙い撃ち: 残像でおびき寄せる練習
    e += wave(400, DRONE, 60, 5, drop_last=True) + wave(420, DRONE, 160, 3)
    e += [(500, TURRET, 0, 0), (520, TURRET, 0, 0)]
    e += [(560, SHELL, 110, 0)]                             # 盾持ち: 背中から撃つ
    e += wave(660, WASP, 100, 4, 14)
    e += [(760, ORB, 70, 10), (770, ORB, 150, 30)]
    e += wave(860, DART, 60, 4, 8, 30)
    e += [(930, TURRET, 0, 0), (950, SHELL, 80, 0), (960, SHELL, 140, 0)]
    e += wave(1060, DRONE, 100, 5, drop_last=True)
    e += [(1160, HEAVY | D, 110, 0)]
    e += wave(1290, WASP, 90, 3, 14)
    return e


def S2():
    e = []
    e += wave(60, WASP, 130, 4, 14, drop_last=True)
    e += [(160, TURRET, 0, 0), (180, TURRETV, 0, 0), (220, TURRET, 0, 0)]
    e += wave(260, DRONE, 110, 4) + wave(300, DRONE, 150, 4)
    e += [(380, MINE, 100, 0), (400, MINE, 150, 0), (420, MINE, 125, 0)]
    e += [(470, TURRETV, 0, 0), (490, TURRET, 0, 0), (500, ORB | D, 130, 20)]
    e += [(600, SHELL, 110, 0), (620, SHELL, 150, 0)]
    e += wave(700, DART, 95, 4, 8, 22)
    e += [(780, TURRET, 0, 0), (800, TURRETV, 0, 0), (820, TURRET, 0, 0), (840, TURRETV, 0, 0)]
    e += wave(900, WASP, 130, 5, 12, drop_last=True)
    e += [(1000, MINE, 100, 0), (1010, MINE, 160, 0), (1040, ORB, 110, 0), (1050, ORB, 150, 40)]
    e += [(1150, HEAVY | D, 130, 0)]
    e += wave(1300, DRONE, 120, 5) + [(1330, TURRET, 0, 0), (1360, TURRETV, 0, 0)]
    e += [(1440, SHELL, 100, 0), (1450, SHELL, 130, 0), (1460, SHELL, 160, 0)]
    e += wave(1540, DART, 100, 4, 8, 20)
    return e


def S3():
    e = []
    e += wave(50, DART, 50, 5, 8, 24, drop_last=True)
    e += [(130, TURRET, 0, 0), (150, TURRET, 0, 0), (170, TURRET, 0, 0)]
    e += wave(200, DRONE, 70, 5) + wave(230, DRONE, 130, 5)
    e += [(320, ORB, 60, 10), (330, ORB, 110, 30), (340, ORB, 150, 0)]
    e += [(430, HEAVY | D, 90, 0)]
    e += wave(520, WASP, 90, 5, 10)
    e += [(560, TURRET, 0, 0), (590, TURRET, 0, 0), (620, SHELL, 70, 0), (630, SHELL, 130, 0)]
    e += wave(720, DART, 45, 6, 7, 20)
    e += [(800, MINE, 60, 0), (810, MINE, 100, 0), (820, MINE, 140, 0)]
    e += wave(880, DRONE, 100, 6, drop_last=True)
    e += [(960, HEAVY, 70, 0), (1000, HEAVY | D, 140, 0)]
    e += [(1100, TURRET, 0, 0), (1120, TURRET, 0, 0)] + wave(1140, WASP, 80, 4, 12)
    e += wave(1230, DART, 50, 5, 8, 24)
    return e


def S4():
    e = []
    e += [(60, MINE, 80, 0), (80, MINE, 130, 0), (100, MINE, 105, 0), (120, MINE | D, 90, 0)]
    e += wave(180, WASP, 110, 5, 12)
    e += [(260, TURRET, 0, 0), (290, ORB, 80, 20), (300, ORB, 130, 0)]
    e += [(380, SHELL, 90, 0), (390, SHELL, 120, 0), (430, TURRETV, 0, 0)]
    e += wave(480, DRONE, 80, 6, drop_last=True) + wave(500, DRONE, 140, 4)
    e += [(600, MINE, 75, 0), (610, MINE, 145, 0), (630, HEAVY | D, 110, 0)]
    e += wave(760, DART, 75, 4, 8, 22)
    e += [(820, TURRET, 0, 0), (850, TURRET, 0, 0), (870, TURRETV, 0, 0)]
    e += wave(920, WASP, 105, 6, 10, drop_last=True)
    e += [(1010, ORB, 75, 0), (1020, ORB, 110, 20), (1030, ORB, 145, 40)]
    e += [(1130, SHELL, 80, 0), (1140, SHELL, 110, 0), (1150, SHELL, 140, 0)]
    e += [(1250, MINE, 90, 0), (1260, MINE, 130, 0), (1300, HEAVY, 110, 0)]
    e += wave(1420, DRONE, 100, 6) + wave(1500, DART, 80, 4, 8, 20)
    return e


def S5():
    e = []
    e += wave(50, DART, 75, 5, 7, 20, drop_last=True)
    e += wave(120, DRONE, 80, 6) + wave(140, DRONE, 150, 6)
    e += [(230, ORB, 80, 0), (240, ORB, 120, 20), (250, ORB, 160, 40)]
    e += [(320, TURRET, 0, 0), (340, TURRETV, 0, 0), (350, SHELL, 100, 0), (360, SHELL, 140, 0)]
    e += [(430, HEAVY | D, 90, 0), (470, HEAVY, 150, 0)]
    e += wave(560, WASP, 110, 6, 9)
    e += [(620, MINE, 80, 0), (630, MINE, 120, 0), (640, MINE, 160, 0), (650, MINE, 100, 0)]
    e += wave(700, DART, 70, 6, 6, 18, drop_last=True)
    e += [(770, TURRET, 0, 0), (790, TURRET, 0, 0), (800, TURRETV, 0, 0), (820, ORB, 90, 0), (830, ORB, 150, 30)]
    e += [(920, SHELL, 80, 0), (930, SHELL, 110, 0), (940, SHELL, 140, 0), (950, SHELL, 165, 0)]
    e += wave(1040, DRONE, 90, 6) + wave(1060, WASP, 130, 4, 10)
    e += [(1150, HEAVY | D, 120, 0)] + wave(1200, DART, 80, 5, 7, 18)
    e += [(1300, ORB, 80, 0), (1310, ORB, 160, 0), (1330, MINE, 120, 0)]
    return e


import json
L = ['; 自動生成 (tools/scripts.py): 出現台本．待ち(2 フレーム単位), 種類, y, 引数']
stages = [S1(), S2(), S3(), S4(), S5()]
L.append('script_lo: .lobytes ' + ','.join('script%d' % (i + 1) for i in range(5)))
L.append('script_hi: .hibytes ' + ','.join('script%d' % (i + 1) for i in range(5)))
for i, ev in enumerate(stages):
    ev = sorted(ev, key=lambda x: x[0]); t = 0
    L.append('script%d:' % (i + 1))
    for (tt, typ, y, p) in ev:
        w = tt - t
        while w > 250:
            L.append('  .byte 250, 0, 0, 0'); w -= 250       # 種類 0 = 何も出さない待ち
        L.append('  .byte %d, $%02X, %d, %d' % (w, typ, y, p)); t = tt
    L.append('  .byte 255, 0, 0, 0')
    print('  script%d: %d 体, 最後の出現 %.0f 秒' % (i + 1, len(ev), t * 2 / 60.0))
json.dump([sorted(e, key=lambda x: x[0]) for e in stages], open('build/spawns.json', 'w'))
open('build/scripts.inc', 'w').write('\n'.join(L) + '\n')
