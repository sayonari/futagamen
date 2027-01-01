"""ロックマン3・4・5 の面の地図を ROM の表から読む（3本で同じ物を置く．番地の意味は NOTES.md「面の地図の表」）．
  S = Stages("rockman3", P)      P＝見出し 16 バイトを除いた PRG，CHR-ROM の本は chr に CHR を渡す
  S.stage(番号) → {"ids": 画面の番号の並び, "pos": [[x, y], …]（面の中の置き場所．1 画面＝1）, "scr": [240 マスの番号, …], "tiles": 256×256 の RGB, "obj": [[画面, x, y, 種類], …], "rooms": …}"""
import numpy as np
HEX = "666666 002a88 1412a7 3b00a4 5c007e 6e0040 670600 561d00 333500 0b4800 005200 004f08 00404d 000000 000000 000000 adadad 155fd9 4240ff 7527fe a01acc b71e7b b53120 994e00 6b6d00 388700 0c9300 008f32 007c8d 000000 000000 000000 fffeff 64b0ff 9290ff c676ff f36aff fe6ecc fe8170 ea9e22 bcbe00 88d800 5ce430 45e082 48cdde 4f4f4f 000000 000000 fffeff c0dfff d3d2ff e8c8ff fbc2ff fec4ea feccc5 f7d8a5 e4e594 cfef96 bdf4ab b3f3cc b5ebf2 b8b8b8 000000 000000".split()
RGB = np.array([[int(h[i:i + 2], 16) for i in (0, 2, 4)] for h in HEX], np.uint8)
# 面のバンクの始まり，16×16 の絵4枚の表，色の組，32×32 の表，画面，画面の並び，部屋，背景の色，物の表（画面・X・Y・種類），面の数
G = {"rockman3": dict(bank=0x00, t=0xBB00, a=0xBF00, q=0xB700, s=0xAF00, o=0xAA00, r=0xAA40, p=0xAA82, e=(0xAB00, 0xAC00, 0xAD00, 0xAE00), n=18),
     "rockman4": dict(bank=0x20, t=0xA000, a=0xA400, q=0xA500, s=0xA900, o=0xB500, r=0xB530, p=0xB590, e=(0xB100, 0xB180, 0xB200, 0xB280), n=16),
     "rockman5": dict(bank=0x00, t=0xAD00, a=0xB100, q=0xB200, s=0xB600, o=0xA900, r=0xA950, p=0xA988, e=(0xAA00, 0xAA80, 0xAB00, 0xAB80), n=16)}


def tiles(b):
    a = np.unpackbits(np.frombuffer(bytes(b), np.uint8).reshape(-1, 2, 8, 1), axis=3); return a[:, 0] | a[:, 1] << 1


class Stages:
    def __init__(self, gid, P, chr=None): self.gid, self.P, self.c, self.g = gid, P, chr, G[gid]
    def bank(self, s): o = (self.g["bank"] + s) * 0x2000; return np.frombuffer(self.P[o:o + 0x2000], np.uint8)
    def tbank(self, s):
        """マスの絵と画面の中身が入っているバンク（終わりの方の面は，前の面と同じ物を使う）"""
        t = {"rockman3": 0x3C8B9, "rockman5": 0x3D4C2}.get(self.gid); return self.P[t + s] if t else s
    def bgchr(self, s, b):
        if self.gid == "rockman4":                    # CHR-RAM：面の番号の「絵の組」（バンク $28 の $B800／$B870）
            P, o = self.P, 0x28 * 0x2000 - 0xA000; p = P[o + 0xB800 + s] | P[o + 0xB870 + s] << 8; q = o + p + (8 if P[o + p] < 0x80 else 1); v = bytearray(0x2000)
            while P[q] < 0x80:
                a = P[q] * 0x2000 + (P[q + 2] - 0x80) * 256; n = P[q + 1] * 256; v[P[q + 3] * 256:P[q + 3] * 256 + n] = P[a:a + n]; q += 4
            return tiles(v[:0x1000])
        k = 0xAA80 if self.gid == "rockman3" else 0xA980; return np.concatenate([tiles(self.c[int(b[k - 0xA000 + i]) * 1024:][:2048]) for i in (0, 1)])
    def stage(self, s):
        g, b = self.g, self.bank(s); at = lambda a, n: b[a - 0xA000:a - 0xA000 + n]; C = self.bgchr(s, b); b2 = self.bank(self.tbank(s)); at2 = lambda a, n: b2[a - 0xA000:a - 0xA000 + n]; T = [at2(g["t"] + k * 256, 256) for k in range(4)]; A = at2(g["a"], 256)
        def sheet(pal):
            o = np.zeros((256, 256, 3), np.uint8)
            for t in range(256):
                q = [C[T[k][t]] for k in range(4)]; v = np.vstack([np.hstack(q[:2]), np.hstack(q[2:])]); a = int(A[t]) & 3; o[t // 16 * 16:t // 16 * 16 + 16, t % 16 * 16:t % 16 * 16 + 16] = RGB[np.array([pal[0]] + list(pal[a * 4 + 1:a * 4 + 4]))[v] & 63]
            return o
        # 部屋：上位3ビット＝前の部屋からの向き（$80 上，$40 下，ほか 右），下位5ビット＝続く画面の数−1．0 は枝道の切れ目（画面は無い）．切れ目の先は「つなぎの表」[画面, 向き, 行き先] で置く
        L, q = [], {"rockman4": 0xB540, "rockman5": 0xA9E0}.get(self.gid)
        while q and at(q, 1)[0] < 0x80 and len(L) < 12: v = [int(c) for c in at(q, 4)]; L.append((v[0], v[1], v[3] if self.gid == "rockman4" else v[2])); q += 4
        rooms, pos, x, y, cut, side = [], [], 0, 0, False, []; R = [int(v) for v in at(g["r"], {"rockman3": 32, "rockman4": 16, "rockman5": 24}[self.gid])]
        ids = [int(v) for v in at(g["o"], 80 if self.gid == "rockman5" else 48 if self.gid == "rockman4" else 32)]; big = 15 if self.gid == "rockman4" else 31      # 4 の $10 はボスの部屋の印
        for k, f in enumerate(R):
            if f == 0xFF or f == 0 and (not pos or not any(l[2] == len(pos) for l in L)): break      # つなぎの無い 0 で終わり
            if f == 0: rooms.append(0); cut = True; continue
            n = (f & big) + 1; i = len(pos)
            if len(pos) + n > len(ids): break
            if pos:
                a = [l for l in L if l[2] == i and l[0] < i]
                if a: x, y = pos[a[0][0]][:2]; x, y = (x, y - 1) if a[0][1] & 0x80 else (x, y + 1) if a[0][1] & 0x40 else (x + 1, y)
                elif cut: side.append(i); x, y = x + 2, y
                else: x, y = (x, y - 1) if f & 0x80 else (x, y + 1) if f & 0x40 else (x + 1, y)
            cut = False
            for j in range(n):                       # 同じ画面が続くところ（波乗りの海など）は 2 枚ぶんに縮める
                if j and not (i + j > 1 and ids[i + j] == ids[i + j - 1] == ids[i + j - 2]): x += 1
                pos.append([x, y, k])
            rooms.append(f)
        ids = ids[:len(pos)]; Q = at2(g["q"], 1024).reshape(256, 4); scr = []
        for v in ids:
            m = at2(g["s"] + v * 64, 64)
            if len(m) < 64: scr.append(None); continue
            w = Q[m.reshape(8, 8)]; z = np.zeros((16, 16), int); z[0::2, 0::2], z[0::2, 1::2], z[1::2, 0::2], z[1::2, 1::2] = w[..., 0], w[..., 1], w[..., 2], w[..., 3]; scr.append(z[:15])
        obj = []
        if g["e"]:
            E = [at(a, 256 if self.gid == "rockman3" else 128) for a in g["e"]]
            for j in range(len(E[0])):
                if E[0][j] >= 0x80 or (j and E[0][j] < E[0][j - 1]): break
                obj.append([int(e[j]) for e in E])
        end = len(pos) - 1                          # ボスの部屋：3 はボスの物のある画面，4 は $10 の印のある最後の部屋，5 は最後の画面
        if self.gid == "rockman3": end = max([o[0] for o in obj if 0x47 <= o[3] <= 0x4E] or [end]) if s != 15 else -1
        if self.gid == "rockman4": end = max([i for i, p in enumerate(pos) if rooms[p[2]] & 0x10 and (0 not in rooms[:p[2]] or s != 0)] or [end])
        return {"end": end, "ids": ids, "pos": pos, "scr": scr, "tiles": sheet(at(g["p"], 16)), "sheet": sheet, "obj": obj, "rooms": rooms, "at": at, "links": L, "side": side}
    def picture(self, s, z=1):
        S = self.stage(s); x0, y0 = min(p[0] for p in S["pos"]), min(p[1] for p in S["pos"]); W, H = max(p[0] for p in S["pos"]) - x0 + 1, max(p[1] for p in S["pos"]) - y0 + 1; im = np.full((H * 240, W * 256, 3), (90, 30, 90), np.uint8); T = S["tiles"].reshape(16, 16, 16, 16, 3).swapaxes(1, 2).reshape(256, 16, 16, 3)
        for (x, y, _), m in zip(S["pos"], S["scr"]):
            if m is not None: im[(y - y0) * 240:(y - y0) * 240 + 240, (x - x0) * 256:(x - x0) * 256 + 256] = T[m].swapaxes(1, 2).reshape(240, 256, 3)
        return im
