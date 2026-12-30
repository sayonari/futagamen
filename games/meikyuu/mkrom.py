"""迷宮組曲の ROM の読み方（表の場所と展開）．numpy だけで動く．
  PRG 32KB は $8000〜，CHR 32KB は 8KB × 4 の切り替え．部屋の升目・印・登場物の表は CHR 側（3 番の絵の表）に入っている．
  どの表も，実際のゲームの $8E0C〜$E561 の手順（NOTES.md に番地の表）をそのままなぞっている．"""
import zlib
import numpy as np

PAL = ('666666 002a88 1412a7 3b00a4 5c007e 6e0040 6c0700 561d00 333500 0b4800 005200 004f08 00404d 000000 000000 000000 '
       'adadad 155fd9 4240ff 7527fe a01acc b71e7b b53120 994e00 6b6d00 388700 0c9300 008f32 007c8d 000000 000000 000000 '
       'fffeff 64b0ff 9290ff c676ff f36aff fe6ecc fe8170 ea9e22 bcbe00 88d800 5ce430 45e082 48cdde 4f4f4f 000000 000000 '
       'fffeff c0dfff d3d2ff e8c8ff fbc2ff fec4ea feccc5 f7d8a5 e4e594 cfef96 bdf4ab b3f3cc b5ebf2 b8b8b8 000000 000000').split()
PAL = np.array([[int(s[i:i + 2], 16) for i in (0, 2, 4)] for s in PAL], np.uint8)
BLOCKS = (0, 1, 2, 3, 4, 5, 6, 7, None, 8, 9, 9, 10, 11)      # $B655：升目の型 1〜14 が入っている順番（9 番＝迷路だけは $E561 で組み立てる）


class Rom:
    def __init__(self, rom):
        self.prg = rom[16:16 + 0x8000]; self.chr = rom[16 + 0x8000:16 + 0x10000]
        self.us = zlib.crc32(rom[16:]) == 0x586A3277          # 米国版：表の中身は同じで，場所だけがずれている

    def at(self, a):
        """日本版の番地 → この ROM の番地"""
        return a if not self.us else a - 126 if a < 0xAC00 else a - 141 if a < 0xB500 else a + 6

    def b(self, a, n=None):
        return self.raw(self.at(a), n)

    def raw(self, a, n=None):
        """ROM に書いてある番地（表から読んだ飛び先）で，そのまま読む"""
        return self.prg[a - 0x8000] if n is None else self.prg[a - 0x8000:a - 0x8000 + n]

    def w(self, a):
        return self.b(a) | self.b(a + 1) << 8

    def v(self, bank, a, n=1):
        """絵の表（PPU 側 $0000〜$1FFF）を読む"""
        return self.chr[bank * 0x2000 + a:bank * 0x2000 + a + n]

    # ---- 部屋 ----
    def kind(self, room):
        return self.b(0xDEA0 + room)

    def room_map(self, room):
        """部屋の升目 30×32（0〜31）．下 4 ビットの並びと，5 ビット目の印を重ねる"""
        k = self.kind(room)
        if k == 9: raw = self.maze()
        else:
            raw = bytearray(self.v(3, self.b(0xB654 + k) * 0x1E0, 480))
            if room == 13:           # 13 番の部屋だけ，並べ替えて置かれる（$B729）
                s = bytes(raw); raw[0:0x60] = s[0:0x60]; raw[0x100:0x1A0] = s[0x60:0x100]; raw[0x60:0x100] = s[0x100:0x1A0]; raw[0x1A0:0x1E0] = s[0x1A0:0x1E0]
        a = np.frombuffer(bytes(raw), np.uint8).reshape(30, 16)
        m = np.zeros((30, 32), np.uint8); m[:, ::2] = a >> 4; m[:, 1::2] = a & 15
        bits = self.rle(self.w(0xE53F + k * 2))
        return m | np.unpackbits(np.frombuffer(bytes(bits), np.uint8).reshape(30, 4), axis=1) << 4

    def rle(self, a):
        out = bytearray()
        while len(out) < 0x78:
            c = self.v(3, a)[0]; a += 1; out += bytes(c >> 4)
            n = c & 15; out += self.v(3, a, n); a += n
        return out[:0x78]

    def maze(self):
        out = bytearray(); y = 0
        while True:
            c = self.b(0xE625 + y); y += 1
            if c == 0xFF: break
            if c & 0x80: out.append(self.b(0xE617 + (c & 15))); continue
            p = self.w(0xE5BF + c * 2)
            while self.raw(p): out.append(self.raw(p)); p += 1
        out += bytes(480 - len(out)); return out[:480]

    def tiles(self, sheet):
        """絵の表の半分（256 枚）を 0〜3 の配列に"""
        a = np.frombuffer(self.chr[sheet * 0x1000:sheet * 0x1000 + 0x1000], np.uint8).reshape(256, 16)
        return np.unpackbits(a[:, :8, None], axis=2) | np.unpackbits(a[:, 8:, None], axis=2) << 1

    def metas(self, room):
        """部屋の 16×16 の絵 32 個（RGB）と，当たりの番号（左上のタイル番号）"""
        k = self.kind(room); pt = self.w(0xE98C + k * 2); pc = self.w(0xE9A8 + k * 2)
        pal = []
        for i in range(16):
            if i & 3 == 0: pal.append(0x0F)
            else: pal.append(self.b(0xE8DA + k * 6 * 2 + len([1 for j in range(i) if j & 3])))
        if room >= 0x15:
            c = self.b(0xB797 + room - 0x15)
            for i in (5, 6, 7): pal[i] = pal[i] & 0xF0 | c
        T = self.tiles(3 if room < 8 else 5); out = []
        for i in range(37):
            t = self.raw(pt + i) * 4 + 0xE6C6; c = self.raw(pc + (i >> 2)) >> (i & 3) * 2 & 3; q = PAL[[pal[0]] + pal[c * 4 + 1:c * 4 + 4]]
            a, b, d, e = self.b(t, 4)
            out.append(np.vstack([np.hstack([q[T[a]], q[T[b]]]), np.hstack([q[T[d]], q[T[e]]])]))
        return out, pal

    def outside(self):
        """城の外：30×32 の升目（6 ビット）と 16×16 の絵 64 個"""
        d = self.v(2, 0x1800, 0x1E0 + 0xF0)
        a = np.frombuffer(d[:0x1E0], np.uint8).reshape(30, 16); m = np.zeros((30, 32), np.uint8); m[:, ::2] = a >> 4; m[:, 1::2] = a & 15
        for i, bit in ((0x1E0, 16), (0x1E0 + 0x78, 32)): m |= np.unpackbits(np.frombuffer(d[i:i + 0x78], np.uint8).reshape(30, 4), axis=1) * np.uint8(bit)
        return m

    def outside_metas(self, sky=0):
        pal = [0x0F] * 16; x = (sky & 0xFE) * 3
        for i in range(8):
            if i & 3: pal[i] = self.b(0xBBEB + x); x += 1
        x = sky * 6 + 18
        for i in range(8, 16):
            if i & 3: pal[i] = self.b(0xBBEB + x); x += 1
        T = self.tiles(1); out = []
        for i in range(64):
            c = self.b(0xED0C + (i >> 2)) >> (i & 3) * 2 & 3; q = PAL[[pal[0]] + pal[c * 4 + 1:c * 4 + 4]]; a, b, d, e = self.b(0xEBEC + i * 4, 4)
            out.append(np.vstack([np.hstack([q[T[a]], q[T[b]]]), np.hstack([q[T[d]], q[T[e]]])]))
        return out

    # ---- 扉 ----
    @staticmethod
    def end(a, b):
        return {"room": (b >> 5) << 2 | a >> 6, "x": a & 31, "y": b & 31, "f": a >> 5 & 1}

    def outer_doors(self):
        """城の外の扉：[x, y, 店か, 行き先]（$DEDD〜）"""
        out = []; a = 0xDEDD
        while self.b(a) != 0xFF: q = self.b(a, 4); out.append((q[0] & 31, q[1], q[0] >> 5 & 1, self.end(q[2], q[3]))); a += 4
        return out

    def exits(self):
        """部屋の出口：[表, こちら, 行き先]（$DF49，$DF91，$E00D）"""
        out = []
        for lo, hi in ((0xDF49, 0xDF91), (0xDF91, 0xE00D), (0xE00D, 0xE08D)):
            for a in range(lo, hi, 4): q = self.b(a, 4); out.append((lo, self.end(q[0], q[1]), self.end(q[2], q[3])))
        return out

    # ---- 動く物の絵 ----
    def sprite(self, i, sheet, pal):
        """16×16 の絵（番号 i．$E123 の 4 枚組，$E303 の配色と裏返し）を RGBA で．pal は 3 色×4 組"""
        T = self.tiles(sheet); q = self.b(0xE123 + i * 4, 4); at = self.b(0xE303 + i); c = pal[at & 3]; out = np.zeros((16, 16, 4), np.uint8)
        for k in range(4):
            f = self.b(0xE2CB + (at & 0x3C) + k); m = T[q[k]]
            if f & 0x40: m = m[:, ::-1]
            if f & 0x80: m = m[::-1]
            y, x = k // 2 * 8, k % 2 * 8
            for v in (1, 2, 3): out[y:y + 8, x:x + 8][m == v] = tuple(PAL[c[v - 1]]) + (255,)
        return out

    def frame(self, i, sheet, c):
        """縦長の絵（16×24．番号 i．$A3B4 の描き方）"""
        T = self.tiles(sheet); out = np.zeros((24, 16, 4), np.uint8); f = self.b(0xA551 + i)
        for k in range(6):
            o = self.b(0xA407 + k); m = T[self.b(0xA455 + i * 6 + o)]; a = self.b(0xA413 + f + o)
            if a & 0x40: m = m[:, ::-1]
            if a & 0x80: m = m[::-1]
            y, x = k // 2 * 8, k % 2 * 8
            for v in (1, 2, 3): out[y:y + 8, x:x + 8][m == v] = tuple(PAL[c[v - 1]]) + (255,)
        return out

    def boss(self, pose, c):
        """水晶玉の番人（$CBB2 の組み立て．上下 2 枚と羽）"""
        out = np.zeros((48, 32, 4), np.uint8); x, y = 0, 0; p = self.b(0xCC04 + pose * 4, 4); n = 2 if pose < 6 else 3
        for k in range(n):
            f = self.frame(p[k], 0, c); out[y:y + 24, x:x + 16][f[:, :, 3] > 0] = f[f[:, :, 3] > 0]
            if k == 0: y += 24
            else: x, y = 16, 24
        if pose < 6:             # 羽（$CB0E〜：縦長の絵 $11 と，下に 2 枚）
            T = self.tiles(0); f = self.frame(0x11, 0, c); f = np.vstack([f, np.zeros((24, 16, 4), np.uint8)])
            for k, t in enumerate((0xED, 0xFD)):
                for v in (1, 2, 3): f[24 + k * 8:32 + k * 8, 8:16][T[t] == v] = tuple(PAL[c[v - 1]]) + (255,)
            q = out[:, 16:]; q[f[:, :, 3] > 0] = f[f[:, :, 3] > 0]
        return out

    def block(self, sheet, tiles, w, c):
        """タイルの並びを 1 枚に（-1 は空き）"""
        T = self.tiles(sheet); h = len(tiles) // w; out = np.zeros((h * 8, w * 8, 4), np.uint8)
        for k, t in enumerate(tiles):
            if t < 0: continue
            for v in (1, 2, 3): out[k // w * 8:k // w * 8 + 8, k % w * 8:k % w * 8 + 8][T[t] == v] = tuple(PAL[c[v - 1]]) + (255,)
        return out
