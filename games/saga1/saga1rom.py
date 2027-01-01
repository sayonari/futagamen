"""魔界塔士Sa・Ga の ROM の読み取り（番地はどれも逆アセンブルして確かめた物．NOTES.md）．numpy と標準の物だけで動く"""
import numpy as np
CH = {0xF0: "゛", 0xF1: "゜", 0xF2: "ー", 0xF3: "！", 0xF4: "？", 0xF5: "ェ", 0xF6: "ォ", 0xFF: " "}
for i, c in enumerate("0123456789あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをんっゃゅょアイウエオカキクケコサシスセソタチツテトナニヌネノハヒフ‥ホマミムメモヤユヨラリルレロワ「ンァィッャュョ"): CH.setdefault(0x80 + i, c)
for i, c in enumerate("がぎぐげござじずぜぞだぢづでどばびぶべぼガギグゲゴザジズゼゾダヂヅデドバビブベボ"): CH[0x4E + i] = c
for i, c in enumerate("ぱぴぷぺぽパピプペポ"): CH[0x76 + i] = c


class Rom:
    def __init__(s, b): s.r = bytes(b)
    def b(s, bank, a, n): p = bank * 0x4000 + (a & 0x3FFF) if a >= 0x4000 else a; return s.r[p:p + n]
    def w(s, bank, a): q = s.b(bank, a, 2); return q[0] | q[1] << 8
    # ---- 場所 ----
    def room(s, i):
        p = s.w(2, 0x58D0 + 2 * i); q = s.b(2, p, 24); h = {"p": p, "scr": q[0] | q[1] << 8, "set": q[2], "col": q[3], "map": q[4] | q[5] << 8, "fl": q[6], "n": q[7]}; o = 8; f = q[6]
        if not f & 0x80: h["spr"] = q[8]; h["obj"] = q[9] | q[10] << 8; o = 11
        h["z"] = []
        for k in range(3): v = 0xFF if f & (0x40 >> k) else q[o]; o += 0 if f & (0x40 >> k) else 1; h["z"].append(v)
        h["len"] = o; return h
    def grid(s, m):
        """地図の並び（命令の列．バンク 3）を 62×64 に広げる．$153C の処理の写し"""
        G = np.full((64, 64), 0x1E, np.uint8); p = m; rd = lambda k=0: s.b(3, p + k, 1)[0]
        def put(o, v):
            if 0 <= o < 0x1000: G[o >> 6, o & 63] = v & 0xFF
        def area():      # 場所 12 ビット，縦 6 ビット，横 6 ビット
            a, b, c = rd(), rd(1), rd(2); return a << 4 | b >> 4, max(1, (b & 15) << 2 | c >> 6), max(1, c & 63)
        for _ in range(3000):
            a = rd(); op = a >> 6; t = a & 63; p += 1
            if op == 3: break
            if op == 0: put(rd() << 4 | rd(1) >> 4, t); p += 2; continue
            o, h, w = area(); p += 3
            if op == 2:
                for y in range(h):
                    for x in range(w): put(o + y * 64 + x, t + y * w + x)
                continue
            u = rd(); p += 1; k = u >> 6; q = (t, u & 63)
            if k < 2:
                for x in range(w): put(o + x, q[(1 + x) & 1]); put(o + (h - 1) * 64 + x, q[(h + x) & 1])
                for y in range(h): put(o + y * 64, q[(1 + y) & 1]); put(o + w - 1 + y * 64, q[(w + y) & 1])
            else:
                for y in range(h):
                    for x in range(w): put(o + y * 64 + x, q[(x + y) & 1])
            if k & 1:
                put(o, t + 1)
                if w == 1: put(o + (h - 1) * 64, t + 2); continue
                put(o + w - 1, t + 2)
                if h > 1: put(o + (h - 1) * 64 + w - 1, t + 4); put(o + (h - 1) * 64, t + 3)
        s.last = p; return G
    def cells(s, k):
        """絵の組 k → 16×16 のマス 32 個（色番号 0〜3）"""
        p = s.w(2, 0x4820 + 2 * k); q = s.b(2, p, 0x82); src = b"".join(s.b(1, 0x4000 + 0x400 * n, 0x400) for v in q[:2] for n in (v >> 4, v & 15)); a = np.frombuffer(b"".join(src[n * 16:n * 16 + 16] for n in q[2:]), np.uint8).reshape(-1, 8, 2)
        t = np.unpackbits(a[:, :, 0, None], axis=2) | np.unpackbits(a[:, :, 1, None], axis=2) << 1; return np.stack([np.block([[t[i * 4], t[i * 4 + 1]], [t[i * 4 + 2], t[i * 4 + 3]]]) for i in range(32)])
    def attr(s, k):
        """マスの性質 32 組：(種類など，値)"""
        q = s.b(2, 0x4840 + 64 * k, 64); return [(q[i * 2], q[i * 2 + 1]) for i in range(32)]
    def exit(s, i): return tuple(s.b(2, 0x52D0 + 3 * i, 3))      # 場所，縦，横
    def objs(s, h):
        """人や宝箱：[条件の番号, 少ない値, 多い値, 横, 縦, 種類, 値, 絵]．種類 "box" は宝箱（番号＝取った印）"""
        if "obj" not in h: return []
        p = h["obj"]; n = min(16, s.b(2, p, 1)[0]); p += 1; out = []
        while sum(1 for o in out if o[0] == "box" or o[2:4] == (0, 15)) < n and len(out) < 64:
            a = s.b(2, p, 8)
            if a[0] == 0xFF: out.append(("box", a[1], a[2] & 63, a[3] & 63, a[4], a[5], a[6])); p += 7
            elif a[0] == 0x81: break
            elif a[0] & 0x80:
                if out: o = list(out[-1]); k = 2 if o[0] == "box" else 4; o[k], o[k + 1] = a[1], a[2] & 63; out.append(tuple(o))
                p += 3
            else: out.append(("man", a[0], a[1] >> 4, a[1] & 15, a[2] & 63, a[3] & 63, a[4], a[5], a[6])); p += 7
        return out
    # ---- 名前と数 ----
    def txt(s, b): return "".join(CH.get(v, "<%02X>" % v) for v in b)
    def monnames(s): return [s.txt(s.b(5, 0x4000 + 8 * i, 8)).strip() for i in range(200)]
    def items(s): return [s.txt(s.b(5, 0x4640 + 8 * i, 7)).strip() for i in range(256)]
    def uses(s): return [s.b(5, 0x4647 + 8 * i, 1)[0] for i in range(256)]
    def mon(s, i): q = s.b(6, 0x6AE8 + 9 * i, 9); return {"f": q[0], "hp": s.w(6, 0x7254 + 2 * q[1]), "st": list(q[2:6]), "g": q[6], "sk": q[7] | q[8] << 8}
    def zone(s, z): q = s.b(6, 0x6400 + 8 * z, 8); return q[0], list(q[1:])
    def team(s, e):
        """敵の組 → [(敵, 少ない数, 多い数)]"""
        q = s.b(6, 0x6868 + 5 * (e & 127), 5); c = q[4 if e & 128 else 3]; k = s.b(6, 0x72C4 + 3 * (c & 31), 3); return [(q[i], k[i] >> 4, k[i] & 15) for i in range(3) if k[i]], c >> 7
    def meat(s, a, m):
        """魔物 a が m の肉を食べた時に変わる先（$0DF1 の処理の写し）．変わらなければ a"""
        k = lambda i: (lambda c: s.b(0, 0x0E6B + (c >> 4 & 7), 1)[0] + (c & 15))(s.b(2, 0x7900 + i, 1)[0])
        v = s.b(2, 0x6FD3 + 29 * k(a) + k(m), 1)[0]
        if v == 0xFF: return a
        p = max(s.b(2, 0x7438 + a, 1)[0] & 15, s.b(2, 0x7438 + m, 1)[0] & 15); return s.b(2, 0x72A8 + 16 * v + p, 1)[0]
