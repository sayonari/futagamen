"""星のカービィ２の ROM から，部屋（地図・マスの絵・扉・置いてある物）と，面のつながりを取り出す．番地は NOTES.md"""
HUB = [11, 24, 40, 60, 91, 128, 177]


class Rom:
    def __init__(s, r): s.r = bytes(r)
    def at(s, a, b): return a if a < 0x4000 else (b & 0x1F) * 0x4000 + a - 0x4000
    def ptr(s, o): return s.at(s.r[o] | s.r[o + 1] << 8, s.r[o + 2])

    def dec(s, o):
        """縮めた形をひらく（0 そのまま，1 同じ値，2 2 バイトのくり返し，3 1 ずつ増える，4 前の所から写す，5 左右を裏返して写す，6 逆向きに写す）"""
        r = s.r; out = bytearray()
        while r[o] != 0xFF:
            c = r[o]; k = c >> 5
            if k == 7: k = c >> 2 & 7; n = ((c & 3) << 8 | r[o + 1]) + 1; o += 2
            else: n = (c & 31) + 1; o += 1
            if k == 0: out += r[o:o + n]; o += n
            elif k == 1: out += bytes([r[o]]) * n; o += 1
            elif k == 2: out += bytes([r[o], r[o + 1]]) * n; o += 2
            elif k == 3: out += bytes((r[o] + i) & 255 for i in range(n)); o += 1
            else:
                q = r[o] << 8 | r[o + 1]; o += 2
                for i in range(n):
                    b = out[q - i if k == 6 else q + i]; out.append(int("{:08b}".format(b)[::-1], 2) if k == 5 else b)
        return bytes(out)

    def room(s, i):
        r = s.r; o = s.ptr(8 * 0x4000 + 0x10BB + 3 * i); w, h = r[o], r[o + 1]; m = s.dec(o + 16); t = s.ptr(o + 6); n = r[t + 3]; q = s.dec(t + 4); g = s.ptr(t); W = w * 16
        full = bytes(m[((y >> 4) * w + (x >> 4)) * 256 + (y & 15) * 16 + (x & 15)] for y in range(h * 16) for x in range(W)); x0, y0, x1, y1 = r[o + 2:o + 6]; x1 += 10; y1 += 8
        d = dict(i=i, w=x1 - x0, h=y1 - y0, x=x0, y=y0, m=bytes(full[y * W + x] for y in range(y0, y1) for x in range(x0, x1)), set=(t, g), full=full, W=W)
        d["dr"] = []; p = s.ptr(o + 12)
        while r[p] != 0xFF:
            x, y = r[p], r[p + 1]; p += 2
            sc = []
            while r[p] >= 0x20: sc.append(r[p]); p += 1
            k = r[p]; p += 1; to = None
            if k != 1: to = [r[p], r[p + 1], r[p + 2]]; p += 3
            d["dr"].append(dict(x=x, y=y, sc=sc, k=k, to=to))
        p = s.ptr(o + 9)
        while r[p] != 0xFF: p += 1
        p += 1; c = []
        while r[p] != 0xFF: c.append(r[p]); p += 1
        p += 1; N = sum(c); d["it"] = []; k = 0
        for j, n in enumerate(c):
            for _ in range(n): d["it"].append((j % w * 256 + r[p + k], j // w * 256 + r[p + N + k], r[p + 2 * N + k])); k += 1
        return d

    def tiles(s, st):
        """マスの絵：256 枚の絵（足りない所は空）と，マスごとの 4 つの番号"""
        t, g = st; n = s.r[t + 3]; q = s.dec(t + 4); gn = s.r[g]; gx = s.dec(g + 1); T = bytearray(4096); b = 0x63 - gn
        for k in range(min(gn, len(gx) // 16)): T[((b + k) & 255) * 16:((b + k) & 255) * 16 + 16] = gx[k * 16:k * 16 + 16]
        # どの部屋でも使う共通の絵（$7C〜$7F は塗りつぶしと市松，$82〜$85 は星ブロック）
        T[0x7C0:0x7D0] = s.dec(192802)[400:416]; T[0x7D0:0x800] = b"\xff\0" * 8 + b"\0\xff" * 8 + b"\xff" * 16; T[0x820:0x860] = s.dec(193039)[32:96]
        return bytes(T), bytes(q[j * n + i] for i in range(n) for j in range(4))

    def stages(s):
        """広場の扉から部屋をたどり，面ごとの部屋の並びにする"""
        R = [s.room(i) for i in range(178)]; out = []
        for lv, h in enumerate(HUB):
            D = {d["sc"][0]: d["to"] for d in R[h]["dr"]}; out.append(dict(lv=lv, no=0, rooms=[h] + ([D[0x49][0]] if 0x49 in D else []), hub=1))
            for k in sorted(D):
                if k == 0x49: continue
                q = [D[k][0]]; v = []
                while q:
                    i = q.pop(0)
                    if i in v or i in HUB: continue
                    v.append(i); q += [d["to"][0] for d in R[i]["dr"] if d["to"]]
                out.append(dict(lv=lv, no=k - 0x3F, rooms=v))
        return R, out
