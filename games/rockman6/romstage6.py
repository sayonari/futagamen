"""ロックマン6 の面の地図を ROM の表から読む（番地の意味は NOTES.md「面の地図の表」）．1つの面は横に最大 32 画面の帯で，上下のつながりは「出口の物」（種類 $80）の台本から分かる．
  S = Stages6(P, tables) ／ S.stage(番号) → rmmap.write が使う形"""
import numpy as np
HEX = "666666 002a88 1412a7 3b00a4 5c007e 6e0040 670600 561d00 333500 0b4800 005200 004f08 00404d 000000 000000 000000 adadad 155fd9 4240ff 7527fe a01acc b71e7b b53120 994e00 6b6d00 388700 0c9300 008f32 007c8d 000000 000000 000000 fffeff 64b0ff 9290ff c676ff f36aff fe6ecc fe8170 ea9e22 bcbe00 88d800 5ce430 45e082 48cdde 4f4f4f 000000 000000 fffeff c0dfff d3d2ff e8c8ff fbc2ff fec4ea feccc5 f7d8a5 e4e594 cfef96 bdf4ab b3f3cc b5ebf2 b8b8b8 000000 000000".split()
RGB = np.array([[int(h[i:i + 2], 16) for i in (0, 2, 4)] for h in HEX], np.uint8)
F, B3A, B39 = 0x7C000 - 0xC000, 0x74000 - 0x8000, 0x72000 - 0x8000
STEP = {1: (0, 1, 1), 2: (0, -1, 1), 3: (0, 1, -1), 4: (0, -1, -1), 5: (1, 0, 1), 6: (-1, 0, -1)}      # 出口の処理：(右へ, 下へ, 画面番号の増え方)
# ヤマト・トマホーク・ナイト・ケンタウロスの面はボスの部屋が2つある．文字板（BEAT）がもらえる部屋と，もらえない部屋（両方で倒して $692〜$695 のビット2 を見た）
REAL = {4: (29, 23), 5: (31, 23), 6: (26, 23), 7: (23, 26)}


def tiles(b):
    a = np.unpackbits(np.frombuffer(bytes(b), np.uint8).reshape(-1, 2, 8, 1), axis=3); return a[:, 0] | a[:, 1] << 1


class Stages6:
    def __init__(self, P, T):
        self.P, self.T = P, T; self.d = 0 if P[F + 0xDF25:F + 0xDF29] == bytes([0x32] * 4) else -4      # 米国版は固定バンクの表が 4 バイト手前
        assert P[F + 0xDF25 + self.d:F + 0xDF29 + self.d] == bytes([0x32] * 4), "面の表が想定の場所にない"
    def f(self, a, s): return self.P[F + a + self.d + s]
    def objects(self, s):
        """[画面, X, Y（出口なら台本の番号）, 種類]"""
        P = self.P; p = P[B3A + 0x80BF + s] | P[B3A + 0x80CF + s] << 8; n = P[B3A + 0x80DF + s]; o = B3A + p if p < 0xA000 else 0x76000 - 0xA000 + p
        a = [P[o + 1 + k * (n + 1):o + 1 + k * (n + 1) + n] for k in range(4)]; return [list(v) for v in zip(*a)]
    def exits(self, s):
        P, E = self.P, {}
        for a, x, y, t in self.objects(s):
            if t != 0x80: continue
            p = B39 + (P[B39 + 0x82EB + y] | P[B39 + 0x836B + y] << 8); q = P[p:p + 24]; i = 5 if q[0] & 0x80 else 3
            while i < 20 and 0 < q[i] < 7:
                r = q[i]; i += 3; to = a
                if 0x80 <= q[i] < 0xC0: to = q[i] & 0x7F; i += 1
                E.setdefault(a, []).append((r, to + STEP[r][2]))
        return E
    def stage(self, s):
        P, T = self.P, self.T; mb, ma, tb, ta, qa = (self.f(a, s) for a in (0xDF25, 0xDF45, 0xDF55, 0xDF65, 0xDF75))
        M = np.frombuffer(P[mb * 0x2000 + (ma - 0xA0) * 256:][:0x800], np.uint8).reshape(8, 256); t0 = tb * 0x2000 + (ta - 0x80) * 256; q0 = tb * 0x2000 + (qa - 0x80) * 256
        t4 = [np.frombuffer(P[t0 + k * 256:][:256], np.uint8) for k in range(4)]; A = np.frombuffer(P[t0 + 0x400:][:256], np.uint8); Q = np.frombuffer(P[q0:][:1024], np.uint8).reshape(256, 4)
        v = bytearray(0x2000); k = self.f(0xDF85, s); ppu, n, data = T.chr_set(P, k)
        if n == 0: b3 = P[T.B37 + k * 4 + 3]; o = ((b3 & 0x7E) >> 1) * 0x2000 + ((b3 & 1) << 12 | P[T.B37 + k * 4 + 2] << 4); data = P[o:o + 0x1000]      # 枚数 0 は 256 枚
        v[ppu:ppu + len(data)] = data; C = tiles(v[:0x1000]); pal = [0x0F] * 32; x, c = T.pal_set(P, self.f(0xDF95, s)); pal[x:x + len(c)] = c; pal = pal[:32]
        sheet = np.zeros((256, 256, 3), np.uint8)
        for t in range(256):
            q = [C[t4[k][t]] for k in range(4)]; w = np.vstack([np.hstack(q[:2]), np.hstack(q[2:])]); a = int(A[t]) & 3; sheet[t // 16 * 16:t // 16 * 16 + 16, t % 16 * 16:t % 16 * 16 + 16] = RGB[np.array([pal[0]] + pal[a * 4 + 1:a * 4 + 4])[w] & 63]
        w = Q[M]; z = np.zeros((16, 512), int); z[0::2, 0::2], z[0::2, 1::2], z[1::2, 0::2], z[1::2, 1::2] = w[..., 0], w[..., 1], w[..., 2], w[..., 3]; scr = [z[:15, k * 16:k * 16 + 16] for k in range(32)]
        used = [k for k in range(32) if len(np.unique(scr[k])) > 2]; E = self.exits(s); pos = {0: (0, 0)}
        for k in range(1, max(used) + 1):
            c = sorted([(abs(j - k), j, r) for j in E for r, t in E[j] if t == k and j in pos])
            if c: _, j, r = c[0]; pos[k] = (pos[j][0] + STEP[r][0], pos[j][1] + STEP[r][1])
            else: pos[k] = (pos[k - 1][0] + 1, pos[k - 1][1])
        ob = [o for o in self.objects(s) if o[3] != 0x80]; n = max(used) + 1
        return {"pos": [[pos[k][0], pos[k][1], 0] for k in range(n)], "scr": scr[:n], "tiles": sheet, "obj": ob, "end": REAL.get(s, (-1 if s >= 14 else max(range(n), key=lambda k: pos[k][0]) if s >= 8 else n - 1,))[0], "other": REAL.get(s, (0, None))[1], "exits": E}
