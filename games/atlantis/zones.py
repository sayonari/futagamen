"""100 のゾーンの地形を ROM から組み立てる（ゲームの列の描き方 $869A〜 と色の選び方 $8DFB〜 を読んで，同じ順に写した）．
  $F780＋2×ゾーン → 32 個のかたまりの番号（1 つ＝横 8 列，1 列＝16 ドット．全部で 256 列．左右はつながっている）
  $EA50＋16×かたまり → 列ごとに 2 バイト（上半分，下半分）．$DE50＋8×それ＝マスの番号 8 つ，$E650＋2×それ＝マスの色番号（2 ビットずつ）
  $F3C0＋4×マス → 絵の番号（左上，右上，左下，右下）．色は $9078・$9079・$9140・$9141＋2×ゾーン → $9276＋4×"""
import numpy as np
PAL = "666666002a881412a73b00a45c007e6e0040670600561d003335000b4800005200004f0800404d000000000000000000adadad155fd94240ff7527fea01accb71e7bb53120994e006b6d003887000c9300008f32007c8d000000000000000000fffeff64b0ff9290ffc676fff36afffe6eccfe8170ea9e22bcbe0088d8005ce43045e08248cdde4f4f4f000000000000fffeffc0dfffd3d2ffe8c8fffbc2fffec4eafeccc5f7d8a5e4e594cfef96bdf4abb3f3ccb5ebf2b8b8b8000000000000"
RGB = np.array([[int(PAL[i * 6 + j:i * 6 + j + 2], 16) for j in (0, 2, 4)] for i in range(64)], np.uint8)


def column(prg, zone, col):
    """その列の 16 マスの [(絵の番号 4 つ, 色番号)]"""
    B = lambda a: prg[a - 0x8000]; ptr = B(0xF780 + zone * 2) | B(0xF781 + zone * 2) << 8; c = 0xEA50 + B(ptr + (col >> 3 & 31)) * 16 + (col & 7) * 2; out = []
    for h in (0, 1):
        s = B(c + h)
        for r in range(8): b = 0xF3C0 + B(0xDE50 + s * 8 + r) * 4; out.append(([B(b + k) for k in range(4)], B(0xE650 + s * 2 + (r >> 2)) >> (6 - (r & 3) * 2) & 3))
    return out


def palette(prg, zone):
    B = lambda a: prg[a - 0x8000]; x = zone * 2; P = [B(a + x) * 4 for a in (0x9078, 0x9079, 0x9140, 0x9141)]; bg = B(0x9276 + P[0]); return [[bg] + [B(0x9276 + p + k) for k in (1, 2, 3)] for p in P]


def bank(prg, zone): return prg[0xFE7D - 0x8000 + zone] >> 4 & 3      # 背景の絵の組（CHR の 4KB ずつ）


def render(prg, tiles, zone, rows=15):
    """(色番号の絵 rows×16×4096, 16 色の表)．tiles＝CHR の絵を全部並べた物"""
    P = palette(prg, zone); T = tiles[bank(prg, zone) * 256:]; im = np.zeros((rows * 16, 4096), np.uint8); seen = {}; pal = np.array([RGB[v & 63] for q in P for v in [P[0][0]] + q[1:]], np.uint8)
    for col in range(256):
        for r, (t, a) in enumerate(column(prg, zone, col)[:rows]):
            k = (*t, a)
            if k not in seen: q = np.vstack([np.hstack([T[t[0]], T[t[1]]]), np.hstack([T[t[2]], T[t[3]]])]); seen[k] = np.where(q > 0, q + a * 4, 0)
            im[r * 16:r * 16 + 16, col * 16:col * 16 + 16] = seen[k]
    return im, pal
