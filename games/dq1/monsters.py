"""敵 40 体の絵を ROM の表から組み立てる（撮影なし）．番地はヘッダを除いた ROM の位置．
  $00D8  … 敵の番号 → 絵の並びの表の位置（2 バイト×40．上位ビット＝左右を裏返す）
  $EAE2〜 … 絵の並び：3 バイトずつ（タイル番号／上下反転・左右反転・Y 6 ビット／X 6 ビット・色番号 2 ビット），$00 で終わり
  $EE7D〜 … 敵ごとのスプライトの色（3 色×4 組＝12 バイト）
  $9000〜 … スプライトのタイル 256 枚
スライムベスとの戦闘中の OAM と，並び・位置・色が一致することを確かめた（verify_monsters.py）．"""
import numpy as np

PTR, LIST, PAL, TILES = 0xD8, 0xEAE2, 0xEE7D, 0x9000
RGB = ('666666 002a88 1412a7 3b00a4 5c007e 6e0040 6c0700 561d00 333500 0b4800 005200 004f08 00404d 000000 000000 000000 '
       'adadad 155fd9 4240ff 7527fe a01acc b71e7b b53120 994e00 6b6d00 388700 0c9300 008f32 007c8d 000000 000000 000000 '
       'fffeff 64b0ff 9290ff c676ff f36aff fe6ecc fe8170 ea9e22 bcbe00 88d800 5ce430 45e082 48cdde 4f4f4f 000000 000000 '
       'fffeff c0dfff d3d2ff e8c8ff fbc2ff fec4ea feccc5 f7d8a5 e4e594 cfef96 bdf4ab b3f3cc b5ebf2 b8b8b8 000000 000000').split()
RGB = [tuple(int(s[i:i + 2], 16) for i in (0, 2, 4)) for s in RGB]


def sprites(d, i):
    """(x, y, タイル, 左右反転, 上下反転, 色番号) の並び（手前のものが先）"""
    p = d[PTR + 2 * i] | d[PTR + 2 * i + 1] << 8; mirror = p >> 15; o = LIST + (p & 0x7FFF); out = []
    while d[o]:
        t, a, b = d[o:o + 3]; o += 3; x, h = b >> 2, a >> 6 & 1
        if mirror: x, h = 56 - x, h ^ 1
        out.append((x, a & 63, t, h, a >> 7, b & 3))
    return out


def picture(d, i):
    im = np.zeros((72, 72, 4), np.uint8)
    for x, y, t, h, v, c in reversed(sprites(d, i)):
        b = np.frombuffer(d[TILES + t * 16:TILES + t * 16 + 16], np.uint8)
        m = np.unpackbits(b[:8, None], axis=1) | np.unpackbits(b[8:, None], axis=1) << 1
        if h: m = m[:, ::-1]
        if v: m = m[::-1]
        for k in (1, 2, 3): im[y:y + 8, x + 0:x + 8][m == k] = RGB[d[PAL + 12 * i + 3 * c + k - 1] & 63] + (255,)
    ys, xs = np.nonzero(im[..., 3]); return im[ys.min():ys.max() + 1, xs.min():xs.max() + 1]


def tiles(d, cells, pal):
    """(x, y, タイル, 左右反転) を並べた 16×16 の絵（主人公など）"""
    im = np.zeros((16, 16, 4), np.uint8)
    for x, y, t, h in cells:
        b = np.frombuffer(d[TILES + t * 16:TILES + t * 16 + 16], np.uint8); m = np.unpackbits(b[:8, None], axis=1) | np.unpackbits(b[8:, None], axis=1) << 1
        if h: m = m[:, ::-1]
        for k in (1, 2, 3): im[y:y + 8, x:x + 8][m == k] = RGB[pal[k - 1]] + (255,)
    return im
