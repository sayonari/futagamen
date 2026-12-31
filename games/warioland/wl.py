"""ワリオランドの ROM から，コースの地図（区切りごと），扉のつながり，物，宝の場所を取り出す（説明は NOTES.md）"""
C = 0xC * 0x4000 - 0x4000
WORLD = [0x80B, 0x80C, 0x810, 0x811, 0x812, 0x813, 0x814]


class Rom:
    def __init__(s, r): s.r = r
    def w(s, o): return s.r[o] | s.r[o + 1] << 8
    def rle(s, o, n):
        out = bytearray(); r = s.r
        while len(out) < n:
            a = r[o]; o += 1
            if a & 0x80: out += bytes([a & 0x7F]) * (r[o] + 1); o += 1
            else: out.append(a)
        return bytes(out[:n])
    def head(s, lv):
        p = C + s.w(C + 0x4560 + 2 * lv); h = s.r[p:p + 30]
        return {"g": (h[0], s.w(p + 1), s.w(p + 3), s.w(p + 5)), "mb": h[9], "mi": h[10], "q": s.w(p + 11), "y": h[13] << 8 | h[14], "x": h[15] << 8 | h[16], "bgp": h[27]}
    def blocks(s, lv):      # 256×32．縮めた物は 48 段で，上の 16 段は使われない
        h = s.head(lv); b = h["mb"] * 0x4000 - 0x4000; return h, s.rle(b + s.w(b + 0x4000 + 2 * h["mi"]), 0x3000)[0x1000:]
    def objs(s, lv):
        b = 7 * 0x4000 - 0x4000; o = b + s.w(b + 0x4199 + 2 * lv); out = bytearray()
        while len(out) < 0x1000: out.append(s.r[o]); out += bytes(s.r[o + 1]); o += 2
        return [v for a in out[:0x1000] for v in (a >> 4, a & 15)]
    def doors(s, lv):
        d = {}
        for i in range(32):
            p = C + s.w(C + 0x4F30 + 64 * lv + 2 * i); q = s.r[p:p + 24]
            if q[0] == 0xFF: continue
            d[i] = q[0] if q[0] >= 0x20 else {"y": (q[0] >> 4) << 8 | q[1], "x": (q[0] & 15) << 8 | q[2], "bgp": q[10], "g": (q[11], s.w(p + 12), s.w(p + 14), s.w(p + 16)), "q": s.w(p + 20), "f": s.w(p + 22)}
        return d
    def gfx(s, g):      # 背景の絵 128 枚（番号 0〜$7F）
        at = lambda b, p: b * 0x4000 + p - 0x4000; return bytes(s.r[at(0x11, g[2]):at(0x11, g[2]) + 0x200]) + bytes(s.r[at(g[0], g[1]):at(g[0], g[1]) + 0x600])
    def quads(s, q): p = 0xB * 0x4000 - 0x4000 + q; return bytes(s.r[p:p + 512])
    def number(s, lv): return int("%02X" % s.r[s.w(0x534 + 2 * lv) + 1])

    def course(s, lv):
        """{no, wo（世界）, cl（済みの印：番地とビット）, start, rg:[{x,y,w,h,set}], dr:[{x,y,to:[x,y]か None, k}], it:[[x,y,種類]], tr（宝の番号）}"""
        h, m = s.blocks(lv); ob = s.objs(lv); dr = s.doors(lv); own = [-1] * 8192; rg = []; sets = []
        def seed(x, y, g, q, bgp):
            c = x + min(31, y) * 256
            for dx in (0, 1, -1):
                for dy in (0, -1, 1, -2):
                    k = c + dx + dy * 256
                    if 0 <= k < 8192 and m[k] >= 0x28: c = k; break
                else: continue
                break
            if own[c] >= 0 or m[c] < 0x28: return own[c]
            i = len(rg); st = [c]; own[c] = i; x0, x1, y0, y1 = 256, 0, 32, 0
            while st:
                k = st.pop(); X, Y = k & 255, k >> 8; x0 = min(x0, X); x1 = max(x1, X); y0 = min(y0, Y); y1 = max(y1, Y)
                for n, ok in ((k - 1, X > 0), (k + 1, X < 255), (k - 256, Y > 0), (k + 256, Y < 31)):
                    if ok and own[n] < 0 and m[n] >= 0x28: own[n] = i; st.append(n)
            x0 = max(0, x0 - 1); x1 = min(255, x1 + 1); y0 = max(0, y0 - 1); y1 = min(31, y1 + 2)
            while y1 - y0 > 9 and len({m[y0 * 256 + X] for X in range(x0, x1 + 1) if own[y0 * 256 + X] == i} | {m[(y0 + 1) * 256 + X] for X in range(x0, x1 + 1) if own[(y0 + 1) * 256 + X] == i}) <= 1: y0 += 1
            while x1 - x0 > 9 and all(own[Y * 256 + x1] != i for Y in range(y0, y1 + 1)) and all(own[Y * 256 + x1 - 1] != i for Y in range(y0, y1 + 1)): x1 -= 1
            c1 = [k & 255 for k in range(8192) if own[k] == i and 0x28 <= m[k] < 0x60] + [x]      # 壁の上の空がとなりへ続いている所は，物も扉も無ければ切り落とす
            x0, x1 = max(x0, min(c1) - 3), min(x1, max(c1) + 3)
            t = (g, q); sets.append(t) if t not in sets else 0; rg.append({"x": x0, "y": y0, "w": x1 - x0 + 1, "h": y1 - y0 + 1, "s": sets.index(t), "b": bgp}); return i
        seed(h["x"] >> 4, h["y"] >> 4, h["g"], h["q"], h["bgp"]); at = {}
        for i, d in dr.items():      # 扉のマス（$48）は，画面 16×16 マスに 1 つ
            sx, sy = (i & 15) * 16, (i >> 4) * 16; at[i] = None
            for b in (0x48, 0x4B, 0x54, 0x2E):      # 扉になるマス 4 種類（どれも，そこで扉の表を引く）
                c = [(x, y) for y in range(sy, sy + 16) for x in range(sx, sx + 16) if m[y * 256 + x] == b]
                if c: at[i] = c[0]; break
        todo = sorted(dr); done = True
        while done:      # 始めの区切りから，扉をたどった順に
            done = False
            for i in todo:
                d = dr[i]
                if isinstance(d, int) or not at[i] or own[at[i][0] + at[i][1] * 256] < 0: continue
                todo.remove(i); seed(d["x"] >> 4, d["y"] >> 4, d["g"], d["q"], d["bgp"]); done = True; break
        out = []
        for i, d in sorted(dr.items()):
            if at[i] and own[at[i][0] + at[i][1] * 256] >= 0: out.append({"x": at[i][0], "y": at[i][1], "k": d if isinstance(d, int) else 0, "to": None if isinstance(d, int) else [d["x"] >> 4, d["y"] >> 4], "t": 1 if not isinstance(d, int) and d["q"] == 0x560A else 0})
        tr = 0
        for d in dr.values():
            if not isinstance(d, int) and d["q"] == 0x560A: p = 7 * 0x4000 - 0x4000 + d["f"]; b = s.r[p:p + 40]; tr = b[b.find(b"\xEA\x82\xA3") - 1]
        it = [[k & 255, k >> 8, v] for k, v in enumerate(ob) if v >= 7 and own[k] >= 0 or v == 10]
        for q in it:      # 箱は壁の扱いでないので区切りに入っている．念のため，どの区切りにも入らない物は除く
            q.append(own[q[0] + q[1] * 256])
        c = s.r[0x307 + lv]; return {"lv": lv, "no": s.number(lv), "wo": s.r[8 * 0x4000 - 0x4000 + 0x4CF7 + lv], "cl": [WORLD[c >> 4], c & 15] if c != 0xFF else None, "st": [h["x"] >> 4, h["y"] >> 4], "rg": rg, "sets": sets, "dr": out, "it": [q for q in it], "tr": tr, "m": m}
