"""ワイワイワールドの部屋・つながり・品を ROM から読む（番地の説明は NOTES.md「部屋の表」）．数だけを返し，絵は返さない"""
ROOMS = (14, 10, 8, 12, 10, 10)
JAIL = ((13, 0, 80, 204), (9, 0, 112, 204), None, (11, 0, 176, 172), (3, 0, 176, 124), (8, 0, 80, 204))          # 仲間の いる 牢（部屋，画面，横，縦）．地獄だけは ボスを たおすと 出てくる
BOSS = {2: 7, 3: 7, 4: 8, 5: 9}                                                                                 # ボスの 部屋（$D41E の表）
START = ((0, 80, 204), (0, 80, 188), (0, 64, 188), (0, 80, 204), (0, 80, 188), (0, 80, 188))
ITEM = {3: "armor2", 4: "armor4", 5: "full", 6: "armor1", 7: "ammo", 8: "key", 17: "armor8", 2: "heal"}          # 品の 種類（$CA47 の 分かれ道）．9〜16 は 仲間ごとの 武器


class Rom:
    def __init__(self, prg): self.p = prg
    def b(self, bank, a): return self.p[bank * 0x2000 + (a & 0x1FFF)]
    def w(self, bank, a): return self.b(bank, a) | self.b(bank, a + 1) << 8
    def last(self, s, r): return self.b(15, self.w(15, 0xEC80 + 2 * s) + r)

    def links(self, s, r):
        """その部屋の 出入り口 [画面, 横, 縦, 種類, 行き先の部屋, 画面, 横, 縦]"""
        t = self.w(9, self.w(9, 0xB2BD + 2 * s) + 2 * r); out = []
        for p in range(self.last(s, r) + 1):
            q = self.w(9, t + 2 * p)
            for k in range(self.b(9, q)):
                a, ty, d, e = (self.b(9, q + 1 + 4 * k + j) for j in range(4)); out.append([p, a & 0xF0, (a & 15) * 16 + 12, ty, d & 15, d >> 4, e & 0xF0, (e & 15) * 16 + 12])
        for l in out:           # 同じ部屋の中の 階段は，行き先の 画面番号が 0 のままの 所がある．相手の 階段を さがして 直す
            if l[3] < 4 and l[4] == r: m = [o for o in out if o[1:3] == l[6:8] and o[4] == r and o[6:8] == l[1:3]]; l[5] = min(m, key=lambda o: abs(o[0] - l[0]))[0] if m else l[5]
        return out

    def items(self, s, r):
        """その部屋の 品 [画面, 横, 縦, 種類, 取った印の番号]（わな・足場は のぞく）"""
        q = self.w(11, self.w(11, 0xAB43 + 2 * s) + 2 * r); out = []
        while self.b(11, q) != 0xFF:
            a, b, c, d = (self.b(11, q + j) for j in range(4)); q += 4
            if b & 3 == 2 and d >= 0x10 and d >> 3 != 18: k = d >> 3; out.append([a >> 4, (a & 15) * 16, b & 0xF0, ITEM.get(k) or "w%d" % (k - 9), c])
        return out

    def solid(self, s, r):
        """16 ドットごとの 地形 [12 行][横]．0＝空いている，12＝かべ・床，13＝こわせる 白い ブロック（ゲームの当たりの決め方 $CF03〜 と同じ：4 枚の絵の番号の最大が $C0 以上）"""
        K = ((8, 9), (8, 9), (6, 7), (8, 9), (6, 7), (6, 7))[s]; rows = [[] for _ in range(12)]; kind = [self.b(14, 0xCF54 + 4 * s + k) for k in range(4)]
        rd = lambda a: self.b(K[a >> 13 & 1], a) if a < 0xC000 else self.b(14 + (a >> 13 & 1), a)
        rw = lambda a: rd(a) | rd(a + 1) << 8
        L = rw(rw(0xED38 + 2 * s) + 2 * r); mt = rw(rw(0xCF7E + 2 * s))
        for p in range(self.last(s, r) + 1):
            q = rw(rw(0xCF70 + 2 * s) + 2 * rd(L + p)); o = []
            while len(o) < 48:
                b = rd(q); q += 1
                if b < 0xC0: o.append(b)
                elif b < 0xF0: o += [rd(q)] * (b - 0xC0); q += 1
                else: o += o[(b & 15) * 8:(b & 15) * 8 + 8]
            for y in range(12):
                for x in range(16):
                    m = mt + o[y // 2 * 8 + x // 2] * 16 + y % 2 * 8 + x % 2 * 2; t = max(rd(m), rd(m + 1), rd(m + 4), rd(m + 5))
                    rows[y].append(kind[(t >> 4) - 12] >> 4 if t >= 0xC0 else 12 if s == 2 and r == 7 and 0x10 <= t < 0x80 else 0)
        return rows
