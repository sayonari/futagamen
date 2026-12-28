"""MOTHER の地図を ROM から組み立てる（build.py と確認用スクリプトが使う）．
調べた形式（逆アセンブル $D1FD〜，$D3A4〜，$D617〜，$D67D〜．NOTES.md にも書いた）：
  世界は 256×256 区画（1 区画＝64×64 画素＝16 画素のタイル 4×4）の 1 枚の地図．町の建物の中や洞窟も同じ地図の別の場所にある．
  区画 (cx, cy) の値   PRG の 8KB バンク b＝(cy>>5)*2 の (cy&31)*256＋cx．下位 6 ビット＝区画の絵の番号，ビット 6＝2 つめの絵のセットを使う，
                      ビット 7＝電池側 $7400＋(値&63) の値に差し替え（進行で変わる地形．2画面目からは読めないので元の値のまま描く）
  区域の表            バンク b+1 の $1800＋((cy>>2)&7)*256＋(cx&$FC) に 4 バイト（4×4 区画ごと）：
                      ＋0 下位 6 ビット＝区域の番号（色の組の番号を兼ねる），＋1＝人物の絵，＋2＝1 つめの絵のセット，＋3＝2 つめの絵のセット
  絵のセット N         8×8 の絵＝CHR の 1KB バンク N（64 枚）．定義は PRG バンク (N>>1)|1 の中：
                      区画の絵  $0000＋(N&3)*$400＋番号*16 … 16 画素タイルの番号 16 個（4×4）
                      色の組    $1000＋(N&3)*$400＋番号*16 … 上位 2 ビット
                      16 画素タイル $1000＋(N&3)*$200＋番号*4 … 8×8 の絵 4 枚（下位 6 ビット）
  色                  PRG バンク 20 の $1000＋区域の番号*16 に 16 バイト
"""
import numpy as np

_PAL = ("666666 002A88 1412A7 3B00A4 5C007E 6E0040 6C0600 561D00 333500 0B4800 005200 004F08 00404D 000000 000000 000000 "
        "ADADAD 155FD9 4240FF 7527FE A01ACC B71E7B B53120 994E00 6B6D00 388700 0C9300 008F32 007C8D 000000 000000 000000 "
        "FFFEFF 64B0FF 9290FF C676FF F36AFF FE6ECC FE8170 EA9E22 BCBE00 88D800 5CE430 45E082 48CDDE 4F4F4F 000000 000000 "
        "FFFEFF C0DFFF D3D2FF E8C8FF FBC2FF FEC4EA FECCC5 F7D8A5 E4E594 CFEF96 BDF4AB B3F3CC B5EBF2 B8B8B8 000000 000000").split()
NESRGB = np.array([(int(c[0:2], 16), int(c[2:4], 16), int(c[4:6], 16)) for c in _PAL], np.uint8)   # Mesen の標準の色（ROM のデータではない）
PALBANK, PALOFF = 20, 0x1000


class World:
    def __init__(self, rom):
        self.prg = np.frombuffer(rom[16:16 + rom[4] * 0x4000], np.uint8)
        chr_ = np.frombuffer(rom[16 + rom[4] * 0x4000:], np.uint8).reshape(-1, 16)
        lo = np.unpackbits(chr_[:, :8, None], axis=2); hi = np.unpackbits(chr_[:, 8:, None], axis=2)
        self.chr = (lo | (hi << 1)).astype(np.uint8)          # (枚数, 8, 8)
        self._tile = {}; self._chunk = {}

    def cell(self, cx, cy):
        return int(self.prg[((cy >> 5) * 2) * 0x2000 + (cy & 31) * 256 + cx])

    def sector(self, cx, cy):
        o = ((cy >> 5) * 2 + 1) * 0x2000 + 0x1800 + ((cy >> 2) & 7) * 256 + (cx & 0xFC)
        return [int(v) for v in self.prg[o:o + 4]]

    def palette(self, area):
        o = PALBANK * 0x2000 + PALOFF + area * 16
        return NESRGB[self.prg[o:o + 16] & 0x3F].reshape(4, 4, 3)

    def tile16(self, n, t):
        """絵のセット n の 16 画素タイル t → (16,16) の 0〜3"""
        k = (n, t)
        if k not in self._tile:
            o = ((n >> 1) | 1) * 0x2000 + 0x1000 + (n & 3) * 0x200 + t * 4
            d = self.prg[o:o + 4] & 0x3F
            im = np.zeros((16, 16), np.uint8)
            for i in range(4):
                im[(i >> 1) * 8:(i >> 1) * 8 + 8, (i & 1) * 8:(i & 1) * 8 + 8] = self.chr[n * 64 + int(d[i])]
            self._tile[k] = im
        return self._tile[k]

    def chunk(self, n, c, area):
        """絵のセット n の区画の絵 c を，区域 area の色で (64,64,3) に"""
        k = (n, c, area)
        if k not in self._chunk:
            base = ((n >> 1) | 1) * 0x2000 + (n & 3) * 0x400 + c * 16
            pal = self.palette(area); im = np.zeros((64, 64, 3), np.uint8)
            for i in range(16):
                t = int(self.prg[base + i]) & 0x7F; a = int(self.prg[base + 0x1000 + i]) >> 6
                im[(i >> 2) * 16:(i >> 2) * 16 + 16, (i & 3) * 16:(i & 3) * 16 + 16] = pal[a][self.tile16(n, t)]
            self._chunk[k] = im
        return self._chunk[k]

    def cell_img(self, cx, cy, area=None):
        """区画 1 つの絵．area を渡すと，その区域でない区画は None（ゲームは別の絵で埋める）"""
        s = self.sector(cx, cy); a = s[0] & 0x3F
        if area is not None and a != area: return None
        v = self.cell(cx, cy)
        n = (s[3] if v & 0x40 else s[2]) & 0x3F
        return self.chunk(n, v & 0x3F, a)

    def render(self, x0, y0, w, h, area=None):
        out = np.zeros((h * 64, w * 64, 3), np.uint8)
        for j in range(h):
            for i in range(w):
                cx, cy = x0 + i, y0 + j
                if 0 <= cx < 256 and 0 <= cy < 256:
                    im = self.cell_img(cx, cy, area)
                    if im is not None: out[j * 64:j * 64 + 64, i * 64:i * 64 + 64] = im
        return out
