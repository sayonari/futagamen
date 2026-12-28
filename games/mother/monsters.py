"""敵の絵を ROM の表から組み立てる（撮影なし）．番地は PRG 内の位置（逆アセンブル $A22D〜，$A28A〜）．
  $2C000＋32×番号 … 敵の表．＋4 の上位 4 ビット＝並べ方の番号，ビット 2〜3＝色の組（0〜3），＋$1F＝CHR の 1KB バンク
  $2D60A          … 並べ方の表の番地（2 バイト×16）．並べ方＝たて，よこ，ずらし，そのあとタイル番号（バンクの中の 0〜63）
  $2CF98＋10×組   … 出てくる組の表．（敵の番号，位置）×4，＋9 の下位 4 ビット＝色の組の番号
  $0057A＋32×番号 … 色の組（背景 16 色＋スプライト 16 色）
ワニ・でんきスタンド・フライ・ハイエナとの戦闘画面と，並び・色が一致することを確かめた（verify_monsters.py）．
一部の敵に重ねて出るスプライト（＋6）は入れていない．"""
import numpy as np
from maps import NESRGB

TAB, LAYOUT, GROUPS, PALS, NG = 0x2C000, 0x2D60A, 0x2CF98, 0x57A, 165


def palettes(prg):
    """敵の番号 → 色の組の番号（その敵が最初に出てくる組のもの）"""
    out = {}
    for g in range(NG):
        r = prg[GROUPS + g * 10:GROUPS + g * 10 + 10]
        for k in range(4):
            if r[k * 2] != 0xFF: out.setdefault(r[k * 2], r[9] & 15)
    return out


def picture(prg, chr_, i, pals):
    r = prg[TAB + i * 32:TAB + i * 32 + 32]; k = r[4] >> 4; a = r[4] >> 2 & 3; o = 0x2C000 + (prg[LAYOUT + k * 2] | prg[LAYOUT + k * 2 + 1] << 8) - 0x8000
    h, w = prg[o], prg[o + 1]; t = prg[o + 3:o + 3 + h * w]; base = r[0x1F] * 1024; ix = np.zeros((h * 8, w * 8), np.uint8)
    for n, q in enumerate(t):
        b = np.frombuffer(chr_[base + q * 16:base + q * 16 + 16], np.uint8)
        ix[n // w * 8:n // w * 8 + 8, n % w * 8:n % w * 8 + 8] = np.unpackbits(b[:8, None], axis=1) | np.unpackbits(b[8:, None], axis=1) << 1
    p = PALS + pals.get(i, 0) * 32 + a * 4; rgb = np.array([(0, 0, 0)] + [NESRGB[prg[p + c] & 63] for c in (1, 2, 3)], np.uint8)[ix]
    # 地の黒は，外につながる所だけを透明にして，体の中の黒は残す
    pad = np.pad(ix == 0, 1, constant_values=True); out = np.zeros_like(pad); out[0] = out[-1] = True; out[:, 0] = out[:, -1] = True
    while True:
        g = out.copy(); g[1:] |= out[:-1]; g[:-1] |= out[1:]; g[:, 1:] |= out[:, :-1]; g[:, :-1] |= out[:, 1:]; g &= pad
        if (g == out).all(): break
        out = g
    im = np.dstack([rgb, np.where(out[1:-1, 1:-1], 0, 255).astype(np.uint8)]); im[im[..., 3] == 0] = 0
    ys, xs = np.nonzero(im[..., 3]); return im[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
