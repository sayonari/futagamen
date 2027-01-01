"""メトロイドII の ROM から，面・扉・敵と品・絵を取り出す部品（標準の部品と numpy だけ）．番地は バンク:番地"""
import numpy as np
def at(b, a): return b * 0x4000 + (a & 0x3FFF)
def tiles(b):
    a = np.frombuffer(bytes(b), np.uint8).reshape(-1, 8, 2); return np.unpackbits(a[:, :, 0, None], axis=2) | np.unpackbits(a[:, :, 1, None], axis=2) << 1
R, L, U, D = 1, 2, 4, 8; OPP = {R: L, L: R, U: D, D: U}; STEP = {R: (1, 0), L: (-1, 0), U: (0, -1), D: (0, 1)}


class Rom:
    def __init__(s, b): s.b = b
    def w(s, o): return s.b[o] | s.b[o + 1] << 8
    # ---- 面：バンク 9〜F，16×16 の画面，1 画面 256×256 ドット ----
    def screen(s, bk, p): return np.frombuffer(s.b[at(bk, s.w(at(bk, 0x4000) + p * 2)):][:256], np.uint8).reshape(16, 16)
    def used(s, bk, p): return s.w(at(bk, 0x4000) + p * 2)
    def scroll(s, bk, p): return s.b[at(bk, 0x4200) + p] & 15
    def door(s, bk, p): return s.w(at(bk, 0x4300) + p * 2) & 0x7FF
    def script(s, i):
        """扉の命令の列 → [(名前, 値…)]"""
        o = at(5, s.w(at(5, 0x42E5) + i * 2)); out = []
        for _ in range(40):
            c = s.b[o]; h, l = c >> 4, c & 15; A = s.b[o + 1:o + 9]
            if c == 0xFF: break
            if h == 0: out.append(("copy", l, A[0], A[1] | A[2] << 8, A[3] | A[4] << 8, A[5] | A[6] << 8)); o += 8
            elif h == 1: out.append(("table", l)); o += 1
            elif h == 2: out.append(("coll", l)); o += 1
            elif h == 3: out.append(("solid", l)); o += 1
            elif h == 4: out.append(("warp", l, A[0])); o += 2
            elif h == 6: out.append(("damage", A[0], A[1])); o += 3
            elif h == 8: out.append(("queen", l) + tuple(A[i] | A[i + 1] << 8 for i in (0, 2, 4, 6))); o += 9
            elif h == 9: out.append(("less", A[0], A[1] | A[2] << 8)); o += 4
            elif h == 11: out.append(("load", l, A[0], A[1] | A[2] << 8)); o += 4
            elif h in (12, 13): out.append(("song" if h == 12 else "item", l)); o += 1
            elif h in (5, 7, 10): out.append(({5: "escape", 7: "exitq", 10: "fade"}[h],)); o += 1
            else: break
        return out
    def things(s, bk, p):
        """画面にいる敵や品 [(番号, 種類, 横, 縦)]"""
        o = at(3, s.w(at(3, 0x42E0) + ((bk - 9) * 256 + p) * 2)); out = []
        while s.b[o] != 0xFF and len(out) < 40: out.append(tuple(s.b[o:o + 4])); o += 4
        return out
    def solid(s, k): return s.b[at(8, 0x7EFA) + k * 4]
    def table(s, k): return at(8, s.w(at(8, 0x7F1A) + k * 2))
    def sprite(s, i, gfx):
        """敵の絵（色番号 0＝透明）．gfx＝敵の絵の束の番地（バンク, 番地）"""
        v = np.zeros((256, 8, 8), np.uint8); v[0xB0:0xF0] = tiles(s.b[at(*gfx):][:0x400]); v[0xF0:] = tiles(s.b[at(7, 0x7A90):][:0x100]); o = at(1, s.w(at(1, 0x5AB1) + i * 2)); im = np.zeros((72, 72), np.uint8)
        for _ in range(40):
            if s.b[o] == 0xFF: break
            y, x, t, f = s.b[o:o + 4]; o += 4; y = (y + 128) % 256 - 92; x = (x + 128) % 256 - 92; q = v[t]; q = q[:, ::-1] if f & 0x20 else q; q = q[::-1] if f & 0x40 else q
            if 0 <= y <= 64 and 0 <= x <= 64: d = im[y:y + 8, x:x + 8]; d[q > 0] = q[q > 0]
        ys, xs = np.where(im > 0); return im[ys.min():ys.max() + 1, xs.min():xs.max() + 1] if len(ys) else im[:8, :8]
