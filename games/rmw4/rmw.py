"""ロックマンワールド 1〜5 の ROM から，面の部屋・置いてある物・ダメージの表を取り出す（build.py と recipe.py が使う）．
1・3・4・5 は同じ作りの仲間，2 だけ別の作り．中身の説明は NOTES.md"""
TAB = {1: (0x2F86, 8), 3: (0x3159, 11), 4: (0x337C, 27), 5: (0x3299, 30)}      # 面の表の位置と数
ITEM = {1: 8, 3: 2, 4: 2, 5: 2}                                                 # 「置いてある物」の番号


class Bank:
    def __init__(s, rom, bank): s.r, s.o = rom, bank * 0x4000 - 0x4000
    def b(s, a): return s.r[(a if a < 0x4000 else a + s.o) % len(s.r)]
    def w(s, a): return s.b(a) | s.b(a + 1) << 8


def head(v, rom, s):
    """面 s（1 から）→ (バンク, 再開地点の並び)．無ければ None"""
    t, n = TAB[v]
    if s > n: return None
    if v == 1: a = t + 4 * (s - 1); m = Bank(rom, rom[a + 2]); q = m.w(rom[a] | rom[a + 1] << 8)
    else:
        a = t + 6 * (s - 1)
        if rom[a] == 0xFF: return None
        m = Bank(rom, rom[a + 3]); q = rom[a + 4] | rom[a + 5] << 8
    hd = m.w(q); c, bl = m.w(hd), m.w(hd + 2)
    return m, [m.w(c + 2 * i) for i in range(max(0, min(12, (bl - c) // 2)))]


def room(v, m, p):
    d = {"p": p, "map": m.w(p + 3), "ox": m.w(p + 5) >> 4, "ex": [], "en": []}; q = p + 7
    for _ in range(2):
        a = m.b(q); q += 1
        if a: d["ex"].append((a >> 4, a & 15, m.b(q), m.b(q + 1), m.w(q + 2))); q += 4      # 長さ，段，列，向き，行き先
    while m.b(q) and len(d["en"]) < 80:
        if v >= 4 and m.b(q) >= 0xFE: q += 2; continue
        d["en"].append(tuple(m.b(q + k) for k in range(4))); q += 4
    d["w"], d["h"] = m.b(d["map"]), m.b(d["map"] + 1); return d


def good(d): return d["h"] in (8, 9) and 0 < d["w"] <= 120 and d["w"] % 10 < 2


def stage(v, rom, s):
    """面の部屋を，始めからの道のりの順に並べて返す：[{id, x, y, w, h, m（マスの番号）, it（物）, boss, go（次の部屋への向き）}]，マスの絵の表"""
    if v == 2: return stage2(rom, s)
    h = head(v, rom, s)
    if not h or not h[1]: return None
    m, cps = h; quad = m.w(cps[0] + 1); start = m.w(cps[0] + 12); rooms = {}; order = []; top = 0
    for root in [m.w(c + 12) for c in cps]:
        if root in rooms: continue
        d = room(v, m, root)
        if not good(d): continue
        d["y"] = top; rooms[root] = d; st = [root]
        while st:
            p = st.pop(0); d = rooms[p]; order.append(p)
            for ln, y, x, f, to in d["ex"]:
                if to in rooms: continue
                e = room(v, m, to)
                if not good(e): continue
                e["y"] = d["y"] + (0 if f & 1 else 8 if f & 2 else -8); e["from"] = p; rooms[to] = e; st.append(to)
        top = max(r["y"] for r in rooms.values()) + 10
    out = []
    for p in order:
        d = rooms[p]; n = d["w"] * 8; mp = bytes(m.b(d["map"] + 2 + i) for i in range(n)); it = []; f = rooms.get(d.get("from")); go = 0
        if f: go = 2 if d["y"] > f["y"] else 1 if d["y"] < f["y"] else 3
        for k, x, y, a in d["en"]:
            if k == ITEM[v] and x < d["w"]: it.append([x, y >> 4, a if v > 3 else y & 15])
        out.append({"id": p, "x": d["ox"], "y": d["y"], "w": d["w"], "m": mp, "it": it, "go": go, "boss": 1 if not d["ex"] and (d["w"] == 11 or v == 1 and s < 5) else 0, "en": sorted({e[0] for e in d["en"]})})
    # 絵の表：使っているマスの分だけ
    top = max(max(r["m"]) for r in out) + 1
    return out, bytes(m.b(quad + 1 + i) for i in range(top * 4))


def unpack2(rom, s):
    b = 0x14000; o = (rom[b + 2 * s] | rom[b + 2 * s + 1] << 8) + 0x10000; out = []
    while len(out) < 0xA00:
        a = rom[o]; o += 1
        if a & 0x80: out += [rom[o]] * (a & 0x7F); o += 1
        else: out.append(a)
    return out


def stage2(rom, s):
    """2 は，面全体が 250 列×8 段で，10 列ごとの画面のつながりを別の表に持つ"""
    m = unpack2(rom, s); link, up, dn = (rom[a + 25 * s:a + 25 * s + 25] for a in (0x14020, 0x14180, 0x14300)); runs = []; i = 0
    while i < 25:
        j = i
        while link[j] & 2 == 0 and link[j] & 1 and j < 24 or (j > i and link[j] == 3 and j < 24): j += 1
        runs.append((i, j)); i = j + 1
    of = {k: n for n, (a, b) in enumerate(runs) for k in range(a, b + 1)}; first = of[1]; pos = {first: (0, 0)}; st = [first]; order = []; go = {first: 0}
    while st:
        n = st.pop(0); order.append(n); a, b = runs[n]; X, Y = pos[n]
        for k in range(a, b + 1):
            for t, dy, g in ((dn, 8, 2), (up, -8, 1)):
                to = t[k]
                if to and to in of and of[to] not in pos and (up if t is dn else dn)[to] == k: q = of[to]; pos[q] = (X + (k - a) * 10 - (to - runs[q][0]) * 10, Y + dy); go[q] = g; st.append(q)
    out = []; top = 1
    for n in order:
        a, b = runs[n]; c0, w = a * 10, (b - a + 1) * 10; mp = bytes(m[y * 256 + c0 + x] & 63 for y in range(8) for x in range(w)); top = max(top, max(mp) + 1)
        it = [[c - c0, m[0x800 + c] & 7, m[0x900 + c]] for c in range(c0, c0 + w) if m[0x800 + c] and 1 <= m[0x900 + c] <= 6]; en = sorted({m[0x900 + c] for c in range(c0, c0 + w) if m[0x800 + c] or m[0x900 + c] >= 0x50})
        out.append({"id": c0, "x": pos[n][0], "y": pos[n][1], "w": w, "m": mp, "it": it, "go": go[n], "boss": 0, "en": en})
    return out, bytes(rom[0x17600 + 256 * s:0x17600 + 256 * s + top * 4])


def damage(v, rom, k):
    """敵の番号 k に，武器ごとに何倍効くか（ロックバスター＝1）．武器の番号の順．0＝効かない"""
    def lo(b): return 0 if b >= 0xFD else b & 15 if b & 0xF0 in (0xD0, 0xE0) else b & 31
    if v == 1:
        i = (k - 0x1E) >> 1
        if not 0 <= i < 10: return None
        p = rom[0x11AB + 2 * i] | rom[0x11AC + 2 * i] << 8; return [lo(b) for b in rom[p:p + 11]]
    if v == 2:
        r = rom[0xC006 + 16 * k:0xC016 + 16 * k]; return [r[0], 0, 0, 0] + list(r[1:9]) + [r[9]]
    if v == 3:
        if k >= 0x43: return None
        r = [lo(b) for b in rom[0x8000 + 0x3BB7 + 10 * k:][:10]]; return [r[0], 0, r[1], r[2], r[3], r[4], r[5], 0] + r[6:10]
    if v == 4:
        if k >= 0x50: return None
        r = [lo(b) for b in rom[0x1A * 0x4000 + 0x1D01 + 10 * k:][:10]]; return [r[0], 0, r[1], 0, r[2], r[3], r[4], r[5], 0] + r[6:10]
    if k >= 0x5C: return None
    r = [lo(b) for b in rom[0x1A * 0x4000 + 0x17E + 11 * k:][:11]]; return [r[0], 0] + r[1:7] + [0] + r[7:11]
