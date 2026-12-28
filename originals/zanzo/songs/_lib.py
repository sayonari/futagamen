# -*- coding: utf-8 -*-
"""曲ファイル共通の部品（形式は tools/fcm/compiler.py）"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'tools'))
from fcm import band


def J(bars):
    """小節ごとの文字列の並び → MML（小節線つき）"""
    return ' | '.join(bars) + ' '


def rep(a, n, last=None):
    return a * (n - 1) + (last or a)


def sec(CH, name, bars, p1=None, p2=None, inner=('cut', 'cut', (11, 10)), bass='eight', drums=None, tr=0, beats=4, binst='tri', bpm=None):
    """セクション 1 つ．内声 2 声 (m1, m2) とベース (三角波) は和音名から自動で配置する（band.inner / band.bass）"""
    pat, inst, vol = inner
    m1, m2 = band.inner(CH[name], pat, inst, vol, q=5 if inst == 'cut' else 8, beats=beats)
    d = dict(bars=bars, m1=m1, m2=m2, tri=band.bass(CH[name], bass, binst, beats=beats), transpose=tr, **(drums or {}))
    if beats != 4:
        d['beats'] = beats; d['steps'] = beats * 4
    if p1: d['p1'] = p1
    if p2: d['p2'] = p2
    if bpm: d['bpm'] = bpm
    return d
