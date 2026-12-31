"""Sa・Ga2 の ROM の読み取り（番地はどれも逆アセンブルして確かめた物．NOTES.md）．numpy と標準の物だけで動く"""
import numpy as np


class Rom:
    def __init__(s, rom): s.r = rom
    def b(s, bank, a, n): p = (bank * 0x4000 + (a & 0x3FFF)) if a >= 0x4000 else a; return s.r[p:p + n]
    def w(s, bank, a): q = s.b(bank, a, 2); return q[0] | q[1] << 8
    # ---- 地図 ----
    def warp(s, i): q = s.b(7, 0x4000 + 4 * i, 4); return q[0] | q[1] << 8, q[2] & 63, q[3] & 63, q[3] >> 6
    def head(s, p):
        """場所の見出し（バンク 7）→ 並びの番地，絵の組，敵の組，仕掛けの表，人と宝箱"""
        q = s.b(7, p, 4); h = {"p": p, "map": q[0] | q[1] << 8, "set": q[2], "anim": q[3] & 15, "f": q[3]}; p += 4
        if q[3] & 0x40: e = s.b(7, p, 2); h["zone"], h["rate"] = e[0], e[1]; p += 2
        n = s.b(7, p, 1)[0]; p += 1; h["ev"] = [s.w(7, p + 2 * i) for i in range(n)]; p += 2 * n; h["spr"] = []
        for _ in range(6):
            v = s.b(7, p, 1)[0]; p += 1
            if v == 255: break
            h["spr"].append(v)
        h["ob"] = []
        while s.b(7, p, 1)[0] != 255 and len(h["ob"]) < 16: h["ob"].append(tuple(s.b(7, p, 6))); p += 6
        return h
    def grid(s, m, flags=None):
        """地図の並び（命令の列）を 64×64 に広げる．$2253 の処理の写し"""
        bank, p = (9, m) if m & 0x4000 else (8, m + 0x4000); G = np.zeros((64, 64), np.uint8); cx = cy = lx = ly = 0; rd = lambda k=1: s.b(bank, p, k)
        def put(x, y, v):
            if 0 <= (x & 255) < 64 and 0 <= (y & 255) < 64: G[y & 63, x & 63] = v
        for _ in range(4000):
            s.end = max(s.end, p + 2); a, c = rd(2); p += 2; op = a >> 4; x, y = c & 63, (a & 15) << 2 | c >> 6
            if op == 0: break
            if op == 1: put(((a & 15) << 8 | c) & 63, ((a & 15) << 8 | c) >> 6, rd()[0] & 63); p += 1; continue
            if op == 2: cx, cy = x, y; continue
            if op == 7: s.fill7(G, x, y); continue
            if op == 8:
                e, v = x, G[cy, cx]; 
                for dy in (1, -1):
                    yy = cy if dy == 1 else cy - 1
                    while 0 <= yy < 64 and G[yy, cx] == v:
                        for dx in (1, -1):
                            xx = cx if dx == 1 else cx - 1
                            while 0 <= xx < 64 and G[yy, xx] == v: G[yy, xx] = e; xx += dx
                        yy += dy
                continue
            if op == 10:      # 話の進み（$C2F6 からの 4 ビットずつ）で，ここから先を描くか決める
                s.rnd.append((m, a & 15, c)); v = flags[a & 15] if flags else 0
                if c >> 4 <= v <= c & 15: continue
                break
            if op > 10: s.bad.append((m, op)); break
            v = rd()[0]; p += 1; d = e = v
            if v & 0xC0: e = v & 63; d = rd()[0]; p += 1
            if op in (3, 4):
                x0, x1, y0, y1 = min(cx, x), max(cx, x), min(cy, y), max(cy, y)
                if op == 4:
                    for yy in range(y0, y1 + 1):
                        for xx in range(x0, x1 + 1): put(xx, yy, d if (xx - x0 + yy - y0) & 1 else e)
                else:
                    q = [e, d]; k = 0
                    for xx in range(x0, x1): put(xx, y0, q[k]); k ^= 1
                    for yy in range(y0, y1): put(x1, yy, q[k]); k ^= 1
                    for xx in range(x1, x0, -1): put(xx, y1, q[k]); k ^= 1
                    put(x0, y1, q[k])
                    for yy in range(y1, y0, -1): put(x0, yy, q[k]); k ^= 1
                    put(x0, y0, q[k])
            elif op == 5: s.circle(put, cx, cy, x, y, e)
            elif op in (6, 9):
                if op == 6: lx, ly = cx, cy
                x0, y0 = lx, ly; lx, ly = x, y; dx, dy = abs(x - x0), abs(y - y0); sx, sy = (1 if x >= x0 else -1), (1 if y >= y0 else -1); L, S = max(dx, dy), min(dx, dy); q = [e, d]; k = 0; er = L // 2 or 1
                while True:
                    put(x0, y0, q[k]); k ^= 1
                    if (x0, y0) == (x, y): break
                    er += S
                    if er > L: x0 += sx; y0 += sy; er -= L
                    elif dx >= dy: x0 += sx
                    else: y0 += sy
        return G
    rnd = []; bad = []; end = 0
    def maplen(s, m):
        """命令の列の長さ：話の進みのどの値でも描ける所まで"""
        s.end = 0
        for v in range(16): s.grid(m, [v] * 16)
        q = s.end
        for a, b in set((x[1], x[2]) for x in s.rnd if x[0] == m):
            for v in range(16): s.grid(m, [v if i == a else b >> 4 for i in range(16)])
        return s.end - (m if m & 0x4000 else m + 0x4000)
    def fill7(s, G, x, y):
        G[0::2, 0::2] = x; G[0::2, 1::2] = y; G[1::2, 0::2] = y; G[1::2, 1::2] = x
    def circle(s, put, cx, cy, x, y, e):
        dx, dy = x - cx, y - cy; r = abs(dx) + abs(dy)
        if not r: s.bad.append("円0"); return
        if r < 8:
            p = s.w(0, 0x2670 + 2 * (r - 1))
            while s.r[p] != 255: c, b = s.r[p], s.r[p + 1]; p += 2; put(cx + c, cy + b, e); put(cx + b, cy - c, e); put(cx - c, cy - b, e); put(cx - b, cy + c, e)
            return
        q = lambda v: v // r if v >= 0 else -(-v // r); X, Y = dx << 8, dy << 8
        for _ in range(r * 8 + 1): X += q(Y); Y -= q(X); put(cx + (X >> 8), cy + (Y >> 8), e)
    def heads(s):
        """行ける場所の見出しの番地 → 使う移動の番号"""
        o = {}
        for i in range(0x200): o.setdefault(s.warp(i)[0], []).append(i)
        return o
    def marks(s, G, n):
        """仕掛けのマス（階段・扉など）：値の下 5 ビットが 3〜3+n−1．左上から順に番号が付く（$2647）"""
        return [(i & 63, i >> 6) for i, v in enumerate(G.reshape(-1)) if 3 <= (v & 31) < 3 + n]
    def cells(s, st):
        """絵の組 → 16×16 のマス 32 個（色番号 0〜3）と，マスの性質 32 バイト"""
        out = np.zeros((32, 16, 16), np.uint8)
        for i, v in enumerate(s.b(7, 0x7800 + 32 * st, 32)):
            a = np.frombuffer(bytes(s.b(2, 0x4000 + 64 * v, 64)), np.uint8).reshape(4, 8, 2); k = np.unpackbits(a[:, :, 0, None], axis=2) | np.unpackbits(a[:, :, 1, None], axis=2) << 1
            out[i] = np.block([[k[0], k[1]], [k[2], k[3]]])
        return out, bytes(s.b(7, 0x7000 + 32 * st, 32))
    def paint(s, G, st):
        C, _ = s.cells(st); return C[G & 31].transpose(0, 2, 1, 3).reshape(1024, 1024)
CH = {0x3C: "○", 0x3D: "×", 0x2F: "・"}
def _ch(a, t):
    for i, c in enumerate(t):
        if c != "\0": CH[a + i] = c
_ch(0x80, "0123456789あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをんっゃゅょアイウエオカキクケコサシスセソタチツテトナニヌネノハヒフ‥ホマミムメモヤユヨラリルレロワ「ンァィッャュョ")
_ch(0xF0, "゛゜ー！？ェォ"); CH[0xFF] = " "; _ch(0x4E, "がぎぐげござじずぜぞだぢづでどばびぶべぼガギグゲゴザジズゼゾダヂヅデドバビブベボ"); _ch(0x76, "ぱぴぷぺぽパピプペポ")
def txt(b): return "".join(CH.get(v, "<%02X>" % v) for v in b)
def _names(s, a, n, w=8): return [txt(s.b(15, a + w * i, w)).strip() for i in range(n)]
Rom.items = lambda s: _names(s, 0x6640, 256)
Rom.monnames = lambda s: _names(s, 0x6EC0, 256)
def _mon(s, i): q = s.b(13, 0x6F80 + 10 * i, 10); a = q[8] | q[9] << 8; n = q[0] & 15; return {"f": q[0] >> 4, "k": q[1], "hp": q[2] | q[3] << 8, "st": list(q[4:8]), "sk": list(s.b(13, a, n + 1))}
Rom.mon = _mon
def _zone(s, z):
    """敵の組：8 とおり（出やすさは $0D:6560）．組＝(敵, 少ない数, 多い数) の並び"""
    o = []
    for e in s.b(13, 0x6570 + 8 * z, 8):
        q = s.b(13, 0x6C70 + 5 * (e & 127), 5); c = q[4 if e & 128 else 3]; k = s.b(13, 0x6EF0 + 3 * (c & 31), 3); o.append([(q[i], k[i] >> 4, k[i] & 15) for i in range(3)])
    return o
Rom.zone = _zone
def _meat(s, a, m):
    """魔物 a が魔物 m の肉を食べた時に変わる先（$0C:4E83 の処理の写し）．a と同じなら何も起きない"""
    k = s.b(12, 0x7800 + a, 1)[0]; q = s.b(12, 0x7800 + m, 1)[0]; mc = q >> 4; mc += mc > 5
    c = (k >> 4) + mc; c += 12 if c < 6 else 0; c -= 12 if c > 17 else 0; c -= 6
    u = min(2, max(0, (k & 15) + (q & 15) - 1)); lv = max(s.b(12, 0x7D50 + a, 1)[0] & 15, s.b(12, 0x7D50 + m, 1)[0] & 15)
    return s.b(12, 0x7900 + (c * 3 + u) * 16 + lv, 1)[0]
Rom.meat = _meat
