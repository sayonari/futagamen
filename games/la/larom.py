"""夢をみる島（白黒版と DX）の ROM から，部屋の並び・絵・色・表を取り出す部品．番地は バンク:番地 で NOTES.md に書いた．
   build.py が端末の中でも使うので，標準の部品と numpy だけで書く"""
import numpy as np

W, H = 160, 128
# 版ごとの番地（通し番号）
def at(b, a): return b * 0x4000 + (a - 0x4000 if a >= 0x4000 else a)
VER = {
    "BD8A1041": dict(dx=1, owts=at(0x20, 0x6E7B), ints=at(0x20, 0x6EBB), floor=at(0x20, 0x4589), walls=at(0x20, 0x45A9), items=at(0x20, 0x45CA), owmap=at(0x1A, 0x6B1D), inmap=at(8, 0x43B0), mini=at(2, 0x649A), lay=at(0x14, 0x4220), chest=at(0x14, 0x4560), tmpl=at(0x14, 0x4917)),
    "EA20B82A": dict(dx=0, owts=at(8, 0x4000), ints=at(8, 0x4040), floor=at(1, 0x7F64), walls=at(1, 0x7F84), items=at(1, 0x7FA4), owmap=at(8, 0x498C), inmap=at(8, 0x4D60), mini=at(2, 0x684B), lay=at(0x14, 0x4200), chest=at(0x14, 0x4500), tmpl=at(0x14, 0x5097)),
}
# [multi] 別の版の表の場所（この印の間は，基準の版の素材の版の計算に入らない＝足しても，使う人の端末で基準の版を作り直させない）
# V1.0：中身は同じで，この 3 つの表だけ場所が違う
VER["D974ABEA"] = {**VER["BD8A1041"], "owts": at(0x20, 0x6E73), "ints": at(0x20, 0x6EB3), "mini": at(2, 0x6479)}
VER["39A6684E"] = {**VER["EA20B82A"], "tmpl": at(0x14, 0x74B7)}
# [/multi]
ALT = {0x0E: 0x0E, 0x8C: 0x8C, 0x79: 0x79, 0x06: 0x06, 0x1B: 0x2B, 0x2B: 0x2B}      # 話が進むと変わる部屋 → 印の付く部屋


def tiles(b):
    a = np.frombuffer(bytes(b), np.uint8).reshape(-1, 8, 2)
    return np.unpackbits(a[:, :, 0, None], axis=2) | np.unpackbits(a[:, :, 1, None], axis=2) << 1


class Rom:
    def __init__(s, b, crc):
        s.b = b; s.v = VER[crc]; s.dx = s.v["dx"]; g = 0x20 if s.dx else 0; s.g = g
        s.tmpl = s.templates()

    def w(s, o): return s.b[o] | s.b[o + 1] << 8
    def pal(s, o): return [s.w(o + i * 2) for i in range(32)]

    def templates(s):
        """屋内の壁の型 9 つ：(場所の列, 物の列)"""
        o = s.v["tmpl"]; out = []
        for _ in range(9):
            e = s.b.index(0xFF, o); n = e - o; out.append((list(s.b[o:e]), list(s.b[e + 1:e + 1 + n]))); o = e + 1 + n
        return out

    # ---- 地上 ----
    def ow_ptr(s, r): return at(9 if r < 0x80 else 0x1A, s.w(at(9, 0x4000) + r * 2))
    TREE = [0x25, 0x26, 0x27, 0x28]

    def ow(s, r, o=None, st=0):
        """地上の部屋 r の物の並び（8×10）と，動く絵の組，戸の行き先 [(種類, 地図, 部屋, x, y)]，戸の場所"""
        b = s.b; o = s.ow_ptr(r) if o is None else o; m = np.full(0x100, b[o + 1], np.uint8); anim = b[o]; o += 2; warp = []; door = []
        def put(e, t): 
            if 0 <= e < 0x80 and (e & 15) < 10: m[e] = t
        while b[o] != 0xFE:
            if b[o] & 0xFC == 0xE0: warp.append((b[o] & 3, b[o + 1], b[o + 2], b[o + 3], b[o + 4])); o += 5; continue
            n = 0
            if b[o] & 0x90 == 0x80: n = b[o]; o += 1
            e, t = b[o], b[o + 1]; o += 2
            if t >= 0xF5: s.macro(m, t, e, n, door, st); continue
            if t in (0xC4, 0xE1, 0xCB, 0xBA, 0x61, 0xC6, 0xC5, 0xE2, 0xE3): door.append(e)
            for k in range(n & 15 if n else 1): put(e + k * (16 if n & 0x40 else 1), t)
        return m.reshape(16, 16)[:8, :10].copy(), anim, warp, door

    MACRO = {0xF6: ((0, 1, 2, 3, 4, 16, 17, 18, 19, 20, 32, 33, 34, 35, 36), (0x55, 0x5A, 0x5A, 0x5A, 0x56, 0x57, 0x59, 0x59, 0x59, 0x58, 0x5B, 0xE2, 0x5B, 0xE2, 0x5B)),
             0xF7: ((0, 1, 2, 16, 17, 18, 32, 33, 34), (0x55, 0x5A, 0x56, 0x57, 0x59, 0x58, 0x5B, 0xE2, 0x5B)),
             0xF8: ((0, 1, 2, 16, 17, 18), (0xB6, 0xB7, 0x66, 0x67, 0xE3, 0x68)), 0xF9: ((0, 1, 2, 16, 17, 18), (0xA4, 0xA5, 0xA6, 0xA7, 0xE3, 0xA8)),
             0xFA: ((0, 1, 16, 17), (0xBB, 0xBC, 0xBD, 0xBE)), 0xFB: ((0, 1, 16, 17), (0xB6, 0xB7, 0xCD, 0xCE)),
             0xFC: ((0, 1, 2, 16, 17, 18, 31, 32, 33, 34, 35, 48, 49, 50), (0x2B, 0x2C, 0x2D, 0x37, 0xE8, 0x38, 0x0A, 0x33, 0x2F, 0x34, 0x0A, 0x0A, 0x0A, 0x0A)),
             0xFD: ((0, 1, 2, 16, 17, 18), (0x52, 0x52, 0x52, 0x5B, 0xE2, 0x5B))}

    def macro(s, m, t, e, n, door, st):
        if t != 0xF5:
            for d, i in zip(*s.MACRO[t]):
                q = e + d & 0xFF
                if i in (0xE1, 0xE2, 0xE3): door.append(q)
                if q < 0x80 and (q & 15) < 10: m[q] = i
            return
        # 木：重なりで絵が変わる．画面の外へはみ出す分は捨てる（作業用に 1 マスずらした面で組む）
        big = np.full((18, 18), 0xFF, np.int32); big[1:9, 1:11] = m.reshape(16, 16)[:8, :10]; y, x = e >> 4, e & 15; x = -1 if x == 15 else x; y = -1 if y == 15 else y
        for k in range(n & 15 if n else 1):
            Y, X = y + 1 + (k * 2 if n & 0x40 else 0), x + 1 + (0 if n & 0x40 else k * 2)
            if Y > 15 or X > 15: break
            q = big
            q[Y, X] = 0x25 if q[Y, X] < 0x10 else 0x29
            q[Y, X + 1] = 0x26 if q[Y, X + 1] < 0x10 else 0x2A
            q[Y + 1, X] = 0x82 if q[Y + 1, X] >= 0x8A else 0x27 if q[Y + 1, X] < 0x10 else 0x2A
            q[Y + 1, X + 1] = 0x83 if q[Y + 1, X + 1] >= 0x8A else 0x28 if q[Y + 1, X + 1] < 0x10 else 0x29
        m.reshape(16, 16)[:8, :10] = big[1:9, 1:11].astype(np.uint8)

    def overlay(s, r, alt=None):
        """DX で画面に描く並び（80 バイト）"""
        o = (at(0x26, 0x4000) + r * 80 if r < 0xCC else at(0x27, 0x4000) + (r - 0xCC) * 80) if alt is None else at(0x27, 0x5090) + alt * 80
        return np.frombuffer(s.b[o:o + 80], np.uint8).reshape(8, 10)

    def ow_set(s, r):
        r = 8 if r == 7 else r; return s.b[s.v["owts"] + ((r >> 2 & 0x38) | (r >> 1 & 7))]

    ANIM = {1: None, 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 7: 3, 8: 6, 9: 7, 10: 8, 11: 0, 12: 9, 13: 11, 14: 12, 15: 10, 16: 13}
    def anim(s, v, k):
        p = s.ANIM.get(k)
        if p is not None: v[0x6C:0x70] = tiles(s.b[at(0x0C + s.g, 0x6A00) + p * 256:][:64])

    def ow_tiles(s, ts, an):
        v = np.zeros((256, 8, 8), np.uint8); v[:0x20] = tiles(s.b[at(0x0F + s.g, 0x4000) + ts * 256:][:0x200]); v[0x20:0x80] = tiles(s.b[at(0x0C + s.g, 0x5200):][:0x600]); v[0x80:] = tiles(s.b[at(0x0C + s.g, 0x4800):][:0x800]); s.anim(v, an); return v

    def ow_pal(s, r): return s.pal(at(0x21, s.w(at(0x21, 0x42B1) + s.b[at(0x21, 0x42EF) + r] * 2)))
    def ow_attr(s, r): return at(s.b[at(0x1A, 0x6476) + r], s.w(at(0x1A, 0x5E76) + r * 2))

    def draw(s, m, v, tmap, attr, pal=None, tone=None):
        """並び → 絵（128, 160, 3）．DX は attr と pal，白黒は tone(物の番号, 4 色)"""
        out = np.zeros((16, 20), np.int32); at_ = np.zeros((16, 20), np.int32); mm = np.repeat(np.repeat(m, 2, 0), 2, 1).astype(np.int32); q = np.tile(np.array([[0, 1], [2, 3]]), m.shape)
        T = np.frombuffer(s.b[tmap:tmap + 1024], np.uint8); out = T[mm * 4 + q]
        A = np.frombuffer(s.b[attr:attr + 1024], np.uint8)[mm * 4 + q] if attr else np.zeros_like(out); px = v[out]
        px = np.where((A & 0x20)[..., None, None] > 0, px[..., ::-1], px); px = np.where((A & 0x40)[..., None, None] > 0, px[..., ::-1, :], px)
        c = px + ((A & 7) * 4)[..., None, None]; h, w = out.shape
        return c.transpose(0, 2, 1, 3).reshape(h * 8, w * 8), mm

    # ---- 屋内 ----
    def in_ptr(s, mp, r):
        if mp == 0xFF: return at(0x0A, s.w(at(0x0A, 0x7B77) + r * 2))
        b = 0x0B if 6 <= mp < 0x1A else 0x0A; return at(b, s.w(at(b, 0x4000) + r * 2))
    PAIR = {0xEC: (0x2D, 0x2E, 1), 0xED: (0x2F, 0x30, 1), 0xEE: (0x31, 0x32, 16), 0xEF: (0x33, 0x34, 16), 0xF0: (0x43, 0x44, 1), 0xF1: (0x8C, 8, 1), 0xF2: (9, 10, 16), 0xF3: (11, 12, 16),
            0xF4: (0x43, 0x44, 1), 0xF5: (0x8C, 8, 1), 0xF6: (9, 10, 16), 0xF7: (11, 12, 16), 0xF8: (0xA4, 0xA5, 1), 0xF9: (0xAF, 0xB0, 16), 0xFA: (0xB1, 0xB2, 1), 0xFB: (0x45, 0x46, 1), 0xFD: (0xC1, 0xC2, 1)}

    def room(s, mp, r):
        """屋内の部屋の物の並び（何も起きていない時の姿），動く絵の組，移り先，戸 [(種類, 場所)]"""
        b = s.b; o = s.in_ptr(mp, r); m = np.full(0x100, b[o + 1] & 15, np.uint8); anim = b[o]; k = b[o + 1] >> 4; warp = []; door = []
        if k < 9:
            for e, t in zip(*s.tmpl[k]): m[e] = t
        o += 2
        while b[o] != 0xFE:
            if b[o] & 0xFC == 0xE0: warp.append((b[o] & 3, b[o + 1], b[o + 2], b[o + 3], b[o + 4])); o += 5; continue
            n = 0
            if b[o] & 0x90 == 0x80: n = b[o]; o += 1
            e, t = b[o], b[o + 1]; o += 2
            if t >= 0xEC:
                door.append((t, e))
                if t == 0xFC:
                    for y in range(3):
                        for x in range(4): m[e + y * 16 + x & 255] = (0xB3, 0xB4, 0xB4, 0xB5, 0xB6, 0xB7, 0xB8, 0xB9, 0xBA, 0xBB, 0xBC, 0xBD)[y * 4 + x]
                elif t in s.PAIR: a, c, d = s.PAIR[t]; m[e] = a; m[e + d & 255] = c
                continue
            if t == 0xBF: door.append((t, e)); continue      # 隠れた階段
            for i in range(n & 15 if n else 1): m[e + i * (16 if n & 0x40 else 1) & 255] = t
        return m.reshape(16, 16)[:8, :10].copy(), anim, warp, door

    def in_ts(s, mp, r):
        """部屋の絵の組．$FF（変えない）の部屋は，間取りで近い部屋の物"""
        q = s.b[s.v["ints"] + r + (256 if 6 <= mp < 0x1A else 0)]
        if q != 0xFF or mp > 8: return q
        lay = list(s.b[s.v["lay"] + mp * 64:][:64]); i = lay.index(r); near = sorted((abs(i % 8 - k % 8) + abs(i // 8 - k // 8), k) for k in range(64) if lay[k])
        for _, k in near:
            q = s.b[s.v["ints"] + lay[k] + (256 if 6 <= mp < 0x1A else 0)]
            if q != 0xFF: return q
        return 0xFF

    def in_tiles(s, mp, r, an, m=None):
        b = s.b; v = np.zeros((256, 8, 8), np.uint8); D = at(0x0D + s.g, 0x4000); hi = lambda t, k: D + (b[t + k] - 0x40) * 256
        if mp == 0xFF: c = at(0x35, 0x6000); ts = None; f = c; wl = D + (b[at(0x20, 0x45C9)] - 0x40) * 256; it = c + 0x100
        else: ts = s.in_ts(mp, r); f = hi(s.v["floor"], mp); wl = hi(s.v["walls"], mp); it = at(0x12 + s.g, 0x4000) + (b[s.v["items"] + mp] - 0x40) * 256
        v[0x20:0x80] = tiles(b[D:D + 0x600]); v[0x10:0x20] = tiles(b[f:f + 0x100]); v[0x20:0x40] = tiles(b[wl:wl + 0x200])
        if ts is not None and ts != 0xFF: v[:0x10] = tiles(b[D + 0x1000 + ts * 256:][:0x100])
        if mp == 0xFF: q = at(0x20, 0x45EA) + r * 2; v[:0x10] = tiles(b[at(b[q + 1], b[q] * 256):][:0x100])
        if m is not None and np.isin(m, (0xDB, 0xDC)).any(): v[4:12] = tiles(b[at(0x0C + s.g, 0x6800):][:0x80])      # 上がり下がりする柱
        v[0x80:] = tiles(b[at(0x0C + s.g, 0x4800):][:0x800]); v[0xF0:] = tiles(b[it:it + 0x100]); s.anim(v, an); return v

    def in_pal(s, mp): return s.pal(at(0x21, 0x67D0) if mp == 0xFF else at(0x21, s.w(at(0x21, 0x43EF) + mp * 2)))
    def in_attr(s, mp):
        if mp == 0xFF: return at(0x23, 0x6000)
        return at(0x23, s.w(at(0x1A, 0x6076) + mp * 2))      # 迷宮（0〜8）だけ

    # ---- 人や物，宝箱 ----
    def ents(s, k, r):
        """k＝0 地上，1 屋内 A，2 屋内 B，3 色の迷宮 → [(縦, 横, 番号)]（16×16 のマス）"""
        o = at(0x16, s.w(at(0x16, 0x4000 + k * 0x200) + r * 2)); out = []
        while s.b[o] != 0xFF: out.append((s.b[o] >> 4, s.b[o] & 15, s.b[o + 1])); o += 2
        return out
    def chest(s, k, r): return s.b[s.v["chest"] + k * 256 + r]
    def grp(s, mp): return 3 if mp == 0xFF else 2 if 6 <= mp < 0x1A else 1
