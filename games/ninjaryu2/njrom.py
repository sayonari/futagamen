"""忍者龍剣伝 1〜3 の ROM の中の表を読む（3本で同じ物を置く．build.py と試験で使う）．番地は NOTES.md の「ROM の中の表」．
  R = Rom("ninjaryu1", P, T)   P＝見出しを除いた PRG，T＝CHR の絵（gamelib.chr_tiles）
  R.columns(部屋)＝32×32 の番号の表（縦×横），R.blocks(部屋)＝その絵，R.items／R.foes(部屋)＝置いてある物と敵"""
import numpy as np
HEX = "666666 002a88 1412a7 3b00a4 5c007e 6e0040 670600 561d00 333500 0b4800 005200 004f08 00404d 000000 000000 000000 adadad 155fd9 4240ff 7527fe a01acc b71e7b b53120 994e00 6b6d00 388700 0c9300 008f32 007c8d 000000 000000 000000 fffeff 64b0ff 9290ff c676ff f36aff fe6ecc fe8170 ea9e22 bcbe00 88d800 5ce430 45e082 48cdde 4f4f4f 000000 000000 fffeff c0dfff d3d2ff e8c8ff fbc2ff fec4ea feccc5 f7d8a5 e4e594 cfef96 bdf4ab b3f3cc b5ebf2 b8b8b8 000000 000000".split()
RGB = np.array([[int(h[i:i + 2], 16) for i in (0, 2, 4)] for h in HEX], np.uint8)
NR = 48


class Rom:
    def __init__(self, gid, P, T):
        self.g, self.P, self.T = int(gid[-1]), P, T; b = self.b
        if self.g == 1:
            NL = 22; self.ptr = [P[0x2C30 + r * 2] | P[0x2C31 + r * 2] << 8 for r in range(NR)]; self.first = b(0x2F2C, NL); self.name = ["%d-%d" % (v >> 4, v & 15) for v in b(0x2F6E, NL)]; self.set = b(0x2F00, NL); self.chr = [v >> 3 for v in b(0x2F16, NL)]
            self.pal = [b(0x2F42, NL), b(0x2F58, NL), b(0x3FE0, NL)]; self.sky = b(0x2C90, NR); assert self.name[:3] == ["1-1", "1-2", "2-1"] and self.ptr[0] == 0x8000, "面の表が想定の場所にない"
        else:
            o = 0x2700 if self.g == 2 else 0x3960; self.ptr = [P[o + r] | P[o + 48 + r] << 8 for r in range(NR)]; self.t = 0x8000 if self.g == 2 else 0xC000; assert self.ptr[0] == 0x8000 and self.ptr == sorted(self.ptr), "部屋の表が想定の場所にない"
        if self.g == 2: self.sig = P.find(bytes((0, 0x1E, 0x0A, 0x22, 0x30, 0x50, 0x2C, 0x40))); assert self.sig > 0, "背景の絵の表がない"      # 日本版 $1CBD3，米国版 $1D25A
        self.end = {1: 0xA4F0, 2: 0xA136, 3: 0xA366}[self.g]
    def b(self, o, n): return list(self.P[o:o + n])
    def level(self, r): return max(l for l in range(len(self.first)) if self.first[l] <= r)
    def row(self, k, r): return self.P[self.t + k * 48 + r]                 # 2・3：部屋ごとの表の k 番目
    def vertical(self, r): return self.g == 3 and self.row(5, r) & 0x80 > 0
    def size(self, r): q = sorted(set(self.ptr + [self.end])); return q[q.index(self.ptr[r]) + 1] - self.ptr[r]
    def columns(self, r):
        o = self.ptr[r] - 0x8000; n = self.size(r)
        if self.vertical(r): h = n // 8; return np.frombuffer(self.P[o:o + h * 8], np.uint8).reshape(h, 8)
        w = n // 6; w = 8 if self.g == 1 and r == 47 else w; return np.frombuffer(self.P[o:o + w * 6], np.uint8).reshape(w, 6).T
    def palette(self, r):
        P = self.P
        if self.g == 1:
            l = self.level(r); back = P[0x3200 + (self.sky[r] >> 4)]; o = []
            for k in (0, self.pal[0][l], self.pal[1][l], self.pal[2][l]): o += [back] + list(P[0x3000 + k * 3:0x3003 + k * 3])
            return o
        o = []
        for k in (0, self.row(0, r) & 0x7F, self.row(1, r) & 0x7F, self.row(2, r) & 0x7F): o += [0x0F] + [P[0x7F00 + k + i * 0x50] for i in range(3)]
        return o
    def tiles(self, r):
        if self.g == 1: k = self.chr[self.level(r)] * 256; return self.T[k:k + 256]
        P = self.P
        if self.g == 2: v = self.row(6, r); a, c = P[self.sig + (v & 7)], 0x20 + (v >> 3) * 2
        else: v = self.row(6, r); a, c = P[0xC5EE + (v & 3)], P[0xC5F3 + ((v & 0x7C) >> 2)]
        return np.concatenate([self.T[a * 64:a * 64 + 128], self.T[c * 64:c * 64 + 128]])
    def blocks(self, r):
        """その部屋の 32×32 の絵 256 枚（RGB）"""
        P = self.P; C = self.tiles(r); pal = self.palette(r); out = np.zeros((256, 32, 32, 3), np.uint8)
        if self.g == 1: v = self.set[self.level(r)]; t = v & 3; mt, bl, at = 0x4000 + (v & 0x1C) * 256, 0x6000 + t * 0x400, 0x7000 + t * 0x100
        else: v = self.row(5, r); t = v & 0x38; mt, bl, at = 0x4000 + (v & 7) * 0x400, 0x5C00 + (t >> 1) * 256, 0x7A00 + (t >> 3) * 256
        for b in range(256):
            if at + b >= len(P): break
            a = P[at + b]
            for i, m in enumerate(P[bl + b * 4:bl + b * 4 + 4]):
                x, y = (i >> 1, i & 1) if self.g == 1 else (i & 1, i >> 1); k = a >> ((y * 2 + x) * 2) & 3; q = P[mt + m * 4:mt + m * 4 + 4]; q = (q[0], q[2], q[1], q[3]) if self.g == 1 else q      # 1 は縦に並ぶ
                w = np.vstack([np.hstack([C[q[0]], C[q[1]]]), np.hstack([C[q[2]], C[q[3]]])]); out[b, y * 16:y * 16 + 16, x * 16:x * 16 + 16] = RGB[np.array([pal[0]] + pal[k * 4 + 1:k * 4 + 4])[w] & 63]
        return out
    def picture(self, r): c = self.columns(r); return self.blocks(r)[c].swapaxes(1, 2).reshape(c.shape[0] * 32, -1, 3)
    def items(self, r):
        """[X, Y（画面の中の高さ）, 種類]"""
        P = self.P
        if self.g == 1: u = lambda a: P[a + r * 2] | P[a + r * 2 + 1] << 8; n = P[0x2E10 + r]; a, c = u(0x8700), u(0x8760)
        else: k = {2: 0x26, 3: 0x13}[self.g]; w = lambda i: self.row(k + i * 2, r) | self.row(k + i * 2 + 1, r) << 8; o = (lambda v: v + (0 if self.g == 2 else 0x2000)); a, c = o(w(0)), o(w(1)); n = c - a
        return [[P[a + i], P[c + i] & 0xF0, P[c + i] & 15] for i in range(n)]
    def foes(self, r):
        """[出てくるときの画面の左端（縦の部屋では上端）の列, 画面の中の X, Y, 種類]"""
        P = self.P
        if self.g == 1: u = lambda a: P[a + r * 2] | P[a + r * 2 + 1] << 8; n = P[0x2E40 + r]; a, c, d = u(0x87C0), u(0x8820), u(0x8880)
        else: k = {2: 0x2A, 3: 0x17}[self.g]; w = lambda i: (self.row(k + i * 2, r) | self.row(k + i * 2 + 1, r) << 8) + (0 if self.g == 2 else 0x2000); a, c, d = w(0), w(1), w(2); n = c - a
        return [[P[a + i], (P[c + i] & 15) * 16, P[c + i] & 0xF0, P[d + i]] for i in range(n)]


def assets(gid, P, T, sprites, out):
    """下画面の素材を作る：tiles.png（使っている 32×32 の絵だけを集めた物），art.png・art.js（人物・物の絵と，window.NJ＝全部屋の地図・物・敵の表）
    sprites＝sprites.json（絵の名前 → 部品の [dx, dy, CHR の番号, 向きと色]．絵そのものは ROM から描く）"""
    import json, os
    from PIL import Image
    R = Rom(gid, P, T); ids = {}; pic = []; rooms = []; top = 50 if R.g == 3 else 48
    for r in range(NR):
        B = R.blocks(r); c = R.columns(r); m = []; H, W = c.shape[0] * 32, c.shape[1] * 32
        for row in c:
            s = ""
            for b in row:
                k = B[b].tobytes()
                if k not in ids: ids[k] = len(pic); pic.append(B[b])
                s += chr(256 + ids[k])
            m.append(s)
        v = R.vertical(r); it = []; fo = []
        for a, b, t in R.items(r):
            x, y = (b, a * 16) if v else (a * 16, b - top)
            if v and a == 255 or not v and a == 255 or t > 12: continue      # 物の無い部屋の埋め草
            it.append([min(x, W - 8), max(8, min(y, H - 8)), t])
        for a, x, y, t in R.foes(r):
            X, Y = (x, a * 16 + y - top) if v else (a * 16 + x, y + 8 - top)
            fo.append([min(X, W - 8), max(8, min(Y, H)), t])
        rooms.append({"m": m, "v": 1 if v else 0, "it": it, "fo": fo})
    n = -(-len(pic) // 32); A = np.zeros((n * 32, 1024, 3), np.uint8)
    for i, p in enumerate(pic): A[i // 32 * 32:i // 32 * 32 + 32, i % 32 * 32:i % 32 * 32 + 32] = p
    Image.fromarray(A).quantize(128, dither=0).save(os.path.join(out, "tiles.png"), optimize=True)
    spr = {}
    for name, q in sprites.items():
        x0, y0 = min(p[0] for p in q["p"]), min(p[1] for p in q["p"]); w, h = max(p[0] for p in q["p"]) + 8 - x0, max(p[1] for p in q["p"]) + 16 - y0; im = np.zeros((h, w, 4), np.uint8)
        for dx, dy, t, a in q["p"][::-1]:                                    # 先の番号ほど手前
            c = np.vstack([T[t], T[t + 1]]); c = c[:, ::-1] if a & 64 else c; c = c[::-1] if a & 128 else c; o = im[dy - y0:dy - y0 + 16, dx - x0:dx - x0 + 8]; on = c > 0
            o[on] = np.hstack([RGB[np.array(q["c"])[(a & 3) * 4 + c[on]] & 63], np.full((int(on.sum()), 1), 255, np.uint8)])
        ys, xs = np.nonzero(im[..., 3]); spr[name] = (im[ys.min():ys.max() + 1, xs.min():xs.max() + 1], int(-x0 - xs.min()), int(-y0 - ys.min()))
    x = y = row = 0; pos = {}
    for k, (q, ox, oy) in sorted(spr.items(), key=lambda k: -k[1][0].shape[0]):
        h, w = q.shape[:2]
        if x + w > 320: x, y, row = 0, y + row + 1, 0
        pos[k] = [x, y, w, h, ox, oy]; x += w + 1; row = max(row, h)
    S = np.zeros((y + row + 1, 320, 4), np.uint8)
    for k, (x, y, w, h, _, _) in pos.items(): S[y:y + h, x:x + w] = spr[k][0]
    Image.fromarray(S).save(os.path.join(out, "art.png"), optimize=True)
    with open(os.path.join(out, "art.js"), "w", encoding="utf-8") as f: f.write("window.ART=" + json.dumps(pos, separators=(",", ":")) + ";window.NJ=" + json.dumps({"rooms": rooms}, ensure_ascii=False, separators=(",", ":")) + ";\n")
