#!/usr/bin/env python3
"""DPCM 打楽器の合成（すべて計算で作る．録音・既存音源は使わない）．

キットごとに kick / snare / tom_h / tom_l の4サンプル．レートは $F（33144Hz）で再生する前提．
encode() は 1bit デルタ（±2）で追従させる．サンプルは 64 に戻して終える（次の音やノイズの音量を乱さないため）．
"""
import math, random

SR = 33144.0
# 雑音の種（Python の版や環境が変わっても同じ ROM になるよう，数を書いておく）
SEED = {
    'std': dict(kick=16132, snare=31553, tom_h=7720, tom_l=62400),
    'punch': dict(kick=18781, snare=34202, tom_h=10369, tom_l=13202),
    'soft': dict(kick=42191, snare=57612, tom_h=33779, tom_l=36612),
    'band': dict(kick=60387, snare=10272, tom_h=51975, tom_m=49799, tom_l=41119, crash=35434, snare_g=47748),
    'latin': dict(kick=63704, snare=65436, tom_h=41603, tom_l=44436),
}


def _synth(kind, kit):
    P = {
        # 長さ秒, 開始Hz, 終端Hz, 周波数の落ち方, 振幅, 振幅の減衰, ノイズ振幅, ノイズ減衰, クリック
        'std':   dict(kick=(0.11, 175, 45, 38, 44, 16, 0, 0, 0), snare=(0.13, 185, 185, 0, 16, 30, 42, 22, 0), tom_h=(0.12, 250, 140, 20, 38, 15, 0, 0, 0), tom_l=(0.15, 160, 80, 16, 40, 12, 0, 0, 0)),
        'punch': dict(kick=(0.085, 260, 50, 60, 50, 22, 6, 90, 1), snare=(0.10, 230, 200, 30, 22, 40, 46, 30, 1), tom_h=(0.10, 300, 170, 26, 42, 20, 4, 60, 1), tom_l=(0.12, 200, 95, 22, 44, 16, 4, 60, 1)),
        'soft':  dict(kick=(0.14, 120, 42, 24, 40, 12, 0, 0, 0), snare=(0.16, 170, 170, 0, 8, 26, 30, 14, 0), tom_h=(0.14, 210, 150, 12, 32, 12, 0, 0, 0), tom_l=(0.17, 140, 90, 10, 34, 10, 0, 0, 0)),
        # band: 手数の多いドラム用．タム3音程とクラッシュつき（2026-12-27 追加）
        'band':  dict(kick=(0.075, 240, 52, 65, 52, 24, 6, 90, 1), snare=(0.095, 240, 200, 30, 20, 42, 48, 32, 1), tom_h=(0.085, 330, 210, 24, 44, 22, 4, 60, 1),
                      tom_m=(0.095, 250, 150, 22, 44, 20, 4, 60, 1), tom_l=(0.11, 185, 100, 20, 46, 17, 4, 60, 1), crash=(0.30, 600, 600, 0, 0, 1, 50, 9, 1),
                      snare_g=(0.05, 230, 200, 30, 7, 50, 16, 45, 0)),
        'latin': dict(kick=(0.10, 150, 55, 30, 44, 18, 0, 0, 0), snare=(0.07, 520, 480, 20, 34, 45, 10, 70, 1), tom_h=(0.11, 330, 300, 8, 40, 20, 3, 80, 1), tom_l=(0.14, 230, 205, 8, 42, 16, 3, 80, 1)),
    }[kit].get(kind)
    if P is None:
        return None
    rnd = random.Random(SEED[kit][kind])
    dur, f0, f1, fk, amp, ak, namp, nk, click = P
    n = int(SR * dur)
    out, ph = [], 0.0
    for i in range(n):
        t = i / SR
        f = f1 + (f0 - f1) * math.exp(-t * fk)
        ph += 2 * math.pi * f / SR
        v = amp * math.exp(-t * ak) * math.sin(ph)
        if namp:
            v += rnd.uniform(-1, 1) * namp * math.exp(-t * nk)
        if click and i < 24:
            v += 18 * (1 - i / 24.0)
        fade = min(1.0, (n - i) / (SR * 0.01))
        out.append(64 + v * fade)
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
            if lvl >= 2:
                lvl -= 2
    return bytes(sum(bits[i * 8 + j] << j for j in range(8)) for i in range(nbytes * 8 // 8))


KITS = ('std', 'punch', 'soft', 'latin', 'band')
ORDER = ('kick', 'snare', 'tom_h', 'tom_l')
ORDER_ALL = ('kick', 'snare', 'tom_h', 'tom_m', 'tom_l', 'crash', 'snare_g')      # キットに定義のあるものだけ入る
DMC_CLASS = {'kick': 'K', 'snare': 'S', 'tom_h': 'T', 'tom_m': 'T', 'tom_l': 'T', 'crash': 'C', 'snare_g': 'S'}


def build(kit='std', base=0xC000):
    """戻り値: (bytes, {名前: ($4012 の値, $4013 の値)})．base = データを置く CPU アドレス（64 の倍数）"""
    data = bytearray()
    tab = {}
    for k in ORDER_ALL:
        sig = _synth(k, kit)
        if sig is None:
            continue
        while len(data) % 64:
            data.append(0x55)
        e = encode(sig)
        tab[k] = ((base - 0xC000 + len(data)) // 64, (len(e) - 1) // 16)
        data += e
    return bytes(data), tab


if __name__ == '__main__':
    for k in KITS:
        d, t = build(k)
        print(k, len(d), 'bytes', {n: (v[1] * 16 + 1) for n, v in t.items()})
