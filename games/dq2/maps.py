"""ドラゴンクエストII の地図を ROM から組み立てる（build.py と確認用スクリプトが使う）．
調べた形式（NOTES.md にも書いた）：
  マップ見出し   PRG $8000（バンク 2 の先頭）に 8 バイトずつ 109 個：外側の地形，幅−1，高さ−1，データ番地，別表の番地，パレットの位置
  世界地図       バンク 3 の $9CC0 に行ごとの番地表（256 本）．1 バイト＝上位 3 ビットが 0 なら「下位 5 ビットの地形が 1 マス」，
                 それ以外は「上位 3 ビットの地形が（下位 5 ビット＋1）マス」．海（4）は岸の絵に置き換わる（となりの陸の向きで決まる）
  町・城・ほこら 1 マス 1 バイトの下位 5 ビット（マップ番号 $02〜$2A）
  洞窟・塔       同じ並びの上位 3 ビット．1 個が 2×2 マスぶん（マップ番号 $2B〜）
  16×16 の絵     バンク 2 の $83B3／$8453／$851B／$85E3（世界／町／洞窟／塔）に 5 バイトずつ：8×8 の絵 4 枚の番号と，色の組（下位 2 ビット）
  8×8 の絵       バンク 0 に圧縮なしで置かれ，マップの種類ごとに $8147 の表に従って絵の番号 $90〜 に読み込まれる
                 （洞窟・塔は $81A7 の表のビットで追加の絵を重ねる）
  色             バンク 3 の $BBBC ＋（見出しの 8 バイト目）から 13 バイト
"""
import numpy as np

HDR, NMAP = 0x8000, 0x6D
TILEDEF = (0x83B3, 0x8453, 0x851B, 0x85E3)
CHRSETS, CHRMASK = 0x0147, 0x01A7     # 8×8 の絵の置き場所の表（6 バイトずつ：元の番地，終わりの番地，置き先）と，洞窟・塔ごとの追加の絵の指定
ROWPTR = 0x9CC0
PAL = 0xBBBC
NPCPTR = 0xBA55                       # 人物の表の番地表（バンク 2．マップ番号×2）
WARP_A, WARP_B = 0xB79A, 0xBC31       # 出入口の表（バンク 2 とバンク 3．同じ順番で対になっている）

# NES の色番号 → 画面の色．エミュレータ（Mesen）の標準の色．ROM のデータではない．
# この表のうち地図で使う 16 色は，実際の画面と見比べて一致を確かめた（verify_map.py learn）
_PAL = ("666666 002A88 1412A7 3B00A4 5C007E 6E0040 6C0600 561D00 333500 0B4800 005200 004F08 00404D 000000 000000 000000 "
        "ADADAD 155FD9 4240FF 7527FE A01ACC B71E7B B53120 994E00 6B6D00 388700 0C9300 008F32 007C8D 000000 000000 000000 "
        "FFFEFF 64B0FF 9290FF C676FF F36AFF FE6ECC FE8170 EA9E22 BCBE00 88D800 5CE430 45E082 48CDDE 4F4F4F 000000 000000 "
        "FFFEFF C0DFFF D3D2FF E8C8FF FBC2FF FEC4EA FECCC5 F7D8A5 E4E594 CFEF96 BDF4AB B3F3CC B5EBF2 B8B8B8 000000 000000").split()
NESRGB = {i: (int(c[0:2], 16), int(c[2:4], 16), int(c[4:6], 16)) for i, c in enumerate(_PAL)}


def prg(rom):
    return rom[16:] if rom[:4] == b"NES\x1a" else rom


def bank(rom, n):
    p = prg(rom)
    return p[n * 0x4000:(n + 1) * 0x4000]


def header(rom, m):
    b = bank(rom, 2)
    return b[m * 8:m * 8 + 8]


def kind(m):
    """0 世界地図，1 町・城・ほこら，2 洞窟，3 塔"""
    return 0 if m == 1 else 1 if m < 0x2B else 2 if m < 0x44 else 3       # マップ 0 は町あつかい（ゲームの $E20B と同じ分け方）


def world_raw(rom):
    b = bank(rom, 3); out = np.zeros((256, 256), np.uint8)
    for y in range(256):
        p = (b[ROWPTR - 0x8000 + 2 * y] | b[ROWPTR - 0x8000 + 2 * y + 1] << 8) - 0x8000; x = 0
        while x < 256:
            v = b[p]; p += 1
            if v & 0xE0: t, n = v >> 5, (v & 31) + 1
            else: t, n = v & 31, 1
            out[y, x:x + n] = t; x += n
    return out


def world(rom):
    """岸の絵まで決めた世界地図（256×256）．ゲームの $DDFD〜 と同じ手順"""
    f = bank(rom, 7); T = world_raw(rom); out = T.copy()
    tab = f[0x1EA0:0x1EB0]; ddx = f[0x1EB0:0x1EB8]; ddy = f[0x1EB8:0x1EC0]; var = f[0x1EC0:0x1EC8]
    nx = (0, 1, 0, -1); ny = (-1, 0, 1, 0)
    s8 = lambda v: v - 256 if v > 127 else v

    def at(x, y):
        return int(T[y, x]) if 0 <= x < 256 and 0 <= y < 256 else 4
    for y, x in zip(*np.nonzero(T == 4)):
        m = 0
        for k in range(4):
            if at(x + nx[k], y + ny[k]) not in (4, 9, 13): m |= 1 << k
        v = tab[m]
        if v >= 0x80: continue
        if v >= 0x15: out[y, x] = v; continue
        if at(x + s8(ddx[v]), y + s8(ddy[v])) == 4: out[y, x] = var[v]
    return out


def submap(rom, m):
    """町・洞窟・塔のマップを，16×16 の絵の番号の 2 次元配列で返す．データが無ければ None"""
    h = header(rom, m); p = h[3] | h[4] << 8
    if p < 0x8000 or m == 1: return None
    b = bank(rom, 2); w, hh = h[1] + 1, h[2] + 1
    d = np.frombuffer(b[p - 0x8000:p - 0x8000 + w * hh], np.uint8).reshape(hh, w)
    if kind(m) == 1: return d & 0x1F
    big = (d & 0xE0) >> 3
    out = np.zeros((hh * 2, w * 2), np.uint8)
    for sy in range(2):
        for sx in range(2): out[sy::2, sx::2] = big | sy << 1 | sx
    return out


def patterns(rom, m):
    """マップ m を読み込んだときの背景用の 8×8 の絵 256 枚（ゲームの $8015〜 と同じ手順で組む）"""
    p = prg(rom); v = bytearray(0x1000)

    def load(n, rep=1):
        e = p[CHRSETS + n * 6:CHRSETS + n * 6 + 6]
        src, end, dst = (e[0] | e[1] << 8) - 0x8000, (e[2] | e[3] << 8) - 0x8000, e[4] | e[5] << 8
        for _ in range(rep):
            if dst < 0x1000: v[dst:dst + end - src + 1] = p[src:end + 1][:0x1000 - dst]
            dst += 0x10
    k = kind(m); load(k)
    if k >= 2:
        mask = p[CHRMASK + m - 0x2B]
        for i, n in enumerate(range(7, 14)):
            if mask & (0x80 >> i): load(n, 16 if n in (10, 11) else 2 if n == 12 else 1)
    a = np.frombuffer(bytes(v), np.uint8).reshape(256, 16)
    lo = np.unpackbits(a[:, :8, None], axis=2); hi = np.unpackbits(a[:, 8:, None], axis=2)
    return (lo | hi << 1).astype(np.uint8)


def palette(rom, off):
    """13 バイト → 4 組×4 色の NES 色番号"""
    b = bank(rom, 3); d = b[PAL - 0x8000 + off:PAL - 0x8000 + off + 13]
    return [[d[0]] + list(d[1 + 3 * k:4 + 3 * k]) for k in range(4)]


def tiles(rom, m, n=None):
    """マップ m で使う 16×16 の絵を色つきで全部作る → (枚数,16,16,3)"""
    k = kind(m); b = bank(rom, 2); pt = patterns(rom, m); pal = palette(rom, 0 if m == 1 else header(rom, m)[7])
    if n is None: n = 36 if k == 0 else 32
    out = np.zeros((n, 16, 16, 3), np.uint8)
    for t in range(n):
        d = b[TILEDEF[k] - 0x8000 + t * 5:TILEDEF[k] - 0x8000 + t * 5 + 5]
        idx = np.zeros((16, 16), np.uint8)
        idx[:8, :8], idx[:8, 8:], idx[8:, :8], idx[8:, 8:] = pt[d[0]], pt[d[1]], pt[d[2]], pt[d[3]]
        cols = np.array([NESRGB.get(c & 0x3F, (255, 0, 255)) for c in pal[d[4] & 3]], np.uint8)
        out[t] = cols[idx]
    return out


def render(T, tl):
    return tl[T].transpose(0, 2, 1, 3, 4).reshape(T.shape[0] * 16, T.shape[1] * 16, 3)


def render_map(rom, m):
    T = world(rom) if m == 1 else submap(rom, m)
    if T is None: return None
    return render(T, tiles(rom, m))


def warps(rom):
    """出入口の表：[(マップ, x, y), (マップ, x, y), 印, 印] の組（片方に立つともう片方へ出る）．
    バンク 2 の表は人物の表の番地表（$BA55）の手前まで 233 組．世界地図の入口は先頭の 42 組（印つき）"""
    a, b = bank(rom, 2), bank(rom, 3); out = []
    for i in range((NPCPTR - WARP_A) // 3):
        s = a[WARP_A - 0x8000 + i * 3:WARP_A - 0x8000 + i * 3 + 3]; d = b[WARP_B - 0x8000 + i * 3:WARP_B - 0x8000 + i * 3 + 3]
        out.append(((s[0] & 0x7F, s[1], s[2]), (d[0] & 0x7F, d[1], d[2]), s[0] >> 7, d[0] >> 7))
    return out
