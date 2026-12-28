"""素材を全部組み立てる：CHR，画面，表，台本，文 → build/art.chr，build/data.inc，build/gen.inc"""
import os, sys
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(R, "tools"))
from gfx import *
import house as H, scenes as SC, bosses as BO, pics as PC, actor as AC, foes as FO, font as FT, acts as AT
CHRP = []; C = {}
def page(b, kb):
    b = b.ljust(kb * 1024, b"\0"); assert len(b) == kb * 1024, len(b)
    if kb == 2:
        for i in range(0, len(CHRP) - 1, 2):
            if CHRP[i] == b[:1024] and CHRP[i + 1] == b[1024:]: return i
        if len(CHRP) % 2: CHRP.append(None)
    elif kb == 1:
        for i, p in enumerate(CHRP):
            if p == b: return i
        for i, p in enumerate(CHRP):
            if p is None: CHRP[i] = b; return i
    n = len(CHRP); CHRP.extend(b[i:i + 1024] for i in range(0, len(b), 1024)); return n
SOL = [np.full(64, i, np.uint8) for i in range(4)]
CUR = [t for t in tiles_of(np.array([[{K: 1, 0x16: 2, 0x37: 3}[int(v)] for v in r] for r in H.curtain()[:8]], np.uint8))]
C["T_CUR"] = 250


def packset(frames, fixed, name, lim=None):
    """frames[k][i] = k コマ目の i 番の絵．R0（動かない）と R1（コマごと）に分ける"""
    n = len(frames[0]); kf = len(frames); key = [tuple(f[i].tobytes() for f in frames) for i in range(n)]
    r0 = list(SOL) + list(fixed); ix = {t.tobytes(): i for i, t in reversed(list(enumerate(r0))) if i < 4 or 1}; dyn = []; dix = {}; st = []; six = {}; cnt = {}
    for i, k in enumerate(key):
        cnt[k] = cnt.get(k, 0) + 1
        if len(set(k)) == 1:
            if k[0] not in ix and k[0] not in six: six[k[0]] = len(st); st.append(frames[0][i])
        elif k not in dix: dix[k] = len(dyn); dyn.append([f[i] for f in frames])
    if len(dyn) > 122:
        L = [np.concatenate(d) for d in dyn]; to, lost = reduce(L, [cnt[k] for k in dix], 122, 0); print("  ! %s 動く絵 %d→122 失 %d" % (name, len(dyn), lost)); keep = sorted(set(to)); re = {o: j for j, o in enumerate(keep)}; dix = {k: re[to[v]] for k, v in dix.items()}; dyn = [dyn[o] for o in keep]
    cap = 128 - len(r0) + 122 - len(dyn); m = {}
    n0 = len(st)
    if n0 > cap:
        to, lost = reduce(st, [cnt[(t.tobytes(),) * kf] for t in st], cap, 0); keep = sorted(set(to)); re = {o: j for j, o in enumerate(keep)}; six = {k: re[to[v]] for k, v in six.items()}; st = [st[o] for o in keep]; print("  ! %s 絵 %d→%d 失った重み %d" % (name, n0, cap, lost))
    a = 128 - len(r0); pos = {}
    for j in range(len(st)): pos[j] = len(r0) + j if j < a else 128 + (j - a)
    d0 = 128 + max(0, len(st) - a); R0 = r0 + st[:a]; tail = st[a:]; R1 = [tail + [d[k] for d in dyn] for k in range(kf)]; assert all(len(x) <= 122 for x in R1), (name, len(R1[0]))
    R1 = [x + [SOL[0]] * (122 - len(x)) + CUR for x in R1]
    out = [ix[k[0]] if len(set(k)) == 1 and k[0] in ix else pos[six[k[0]]] if len(set(k)) == 1 else d0 + dix[k] for k in key]
    print("  %-8s 動かない %3d 動く %3d／空き %d" % (name, n0, len(dyn), cap - n0)); return out, page(b"".join(map(enc, R0)), 2), [page(b"".join(map(enc, x)), 2) for x in R1]


def pad(a, u): return np.vstack([a, np.full((8, 256), u, np.uint8)])
def attrs(at1, at2):
    """遠見 7 段＋前場 3 段 → 4 行目から 23 行目の色の組 40 バイト（2 行=1 段．4-17 行＝遠見，18-23 行＝前場）"""
    g = np.vstack([at1[:7], at2[:3]]); o = []
    for r in range(5):
        for c in range(8): o.append(int(g[r * 2, c * 2] | g[r * 2, c * 2 + 1] << 2 | g[r * 2 + 1, c * 2] << 4 | g[r * 2 + 1, c * 2 + 1] << 6))
    return o


# ---- せりの絵（2=木 3=面） ----
def lifttiles(style=0):
    A = Art(48, 32, 2); A.a[:] = 2
    A.a[:, 0] = A.a[:, 47] = 1; A.a[0:8] = 3; A.a[0] = 1; A.a[7] = 1; A.a[6, 1:47] = 2; A.a[3, 2:46:4] = 2; A.a[0:8, 0] = 1; A.a[0:8, 47] = 1
    A.shima(A.R(1, 8, 46, 24), 1, 8); A.a[8:, 0] = 1; A.a[8:, 47] = 1; A.a[8:24:8, 1:47] = A.a[8:24:8, 1:47]
    A.a[20:22, 1:47] = 1; A.a[19, 1:47] = 3; A.a[8, 1:47] = 1
    A.a[24:] = A.a[8:16]
    return A.a
LA = lifttiles()
def lmr(a): return [a[:, 0:8].reshape(-1), a[:, 16:24].reshape(-1), a[:, 40:48].reshape(-1)]
LFIX = []; C["TL_CAP"] = 4; LFIX += lmr(LA[0:8]); C["TL_LOW"] = 7
for s in (2, 4, 6): LFIX += lmr(LA[8 - s:16 - s])
C["TL_BODY0"] = 16; LFIX += lmr(LA[8:16]); C["TL_BODY1"] = 19; LFIX += lmr(LA[16:24])


# ---- 組 ----
SETS = []; NTD = []           # (名前, 命令) と 画面の並び
def zoneset(name, zs, pals):
    """zs=[表の前場, 裏の前場]（48x256 の色番号．コマ 2 つなら [[a,b],…]）→ 並び，表，せりの表"""
    kf = max(len(z) for z in zs); Q = []; AT_ = []
    for z in zs:
        fr = []
        for k in range(kf):
            force = np.full((3, 16), 255, np.uint8)
            for x in SC.LIFT: force[:, x // 16:(x + 47) // 16 + 1] = 3
            q, at = quant(z[k % len(z)], pals, name if k == 0 else "", force, True); fr.append(q); AT_.append(at) if k == 0 else None
        Q.append(fr)
    # 境目の絵
    mix = []; lift = int(name[-1]) in SC.HASLIFT
    for fr in Q:
        q = fr[0]; m = []
        for r in range(6):
            b = q[r * 8:r * 8 + 8, 32:40]
            for x in SC.LIFT if lift else (): assert (q[r * 8:r * 8 + 8, x:x + 48] == np.tile(b, (1, 6))).all(), (name, "せりの後ろがくり返しでない", r)
            for s in (2, 4, 6):
                if not lift: m += [SOL[0]] * 3; continue
                for t in lmr(LA[0:8]): t = t.reshape(8, 8); n = b.copy(); n[s:] = t[:8 - s]; m.append(n.reshape(-1))
        mix.append(m)
    frames = [sum([list(tiles_of(fr[k])) for fr in Q], []) + sum(mix, []) for k in range(kf)]
    # 境目の 3 枚は続き番号でなければならない → 固定の枠へ
    trip = []; tix = []
    for m in mix:
        for i in range(0, len(m), 3):
            key = b"".join(t.tobytes() for t in m[i:i + 3])
            for j in range(0, len(trip), 3):
                if b"".join(t.tobytes() for t in trip[j:j + 3]) == key: tix.append(j); break
            else: tix.append(len(trip)); trip += m[i:i + 3]
    fr2 = [f[:192 * len(Q)] for f in frames]
    if len(trip) + 22 > 120: raise SystemExit("%s：せりの境目が多すぎる %d" % (name, len(trip)))
    out, r0, r1 = packset(fr2, LFIX + trip, name)
    nt = [np.array(out[i * 192:(i + 1) * 192]).reshape(6, 32) for i in range(len(Q))]; lt = []
    for i in range(max(2, len(Q))):
        j = min(i, len(Q) - 1); lt += [int(nt[j][r, 4]) for r in range(6)] + [22 + tix[j * 18 + k] for k in range(18)]
    return nt, AT_, r0, r1, lt
def farset(name, arts, pals):
    """arts=[面][コマ] の 104x256 → 並び 14 行"""
    kf = max(len(a) for a in arts); Q = []; A_ = []
    for a in arts:
        fr = []; force = quantn([pad(x, pals[0][0]) for x in a], pals) if len(a) > 1 else None
        for k in range(kf): q, at = quant(pad(a[k % len(a)], pals[0][0]), pals, "%s/%d" % (name, k), force); force = at if force is None else force; fr.append(q)
        Q.append(fr); A_.append(force)
    out, r0, r1 = packset([sum([list(tiles_of(fr[k])) for fr in Q], []) for k in range(kf)], [], name)
    return [np.array(out[i * 448:(i + 1) * 448]).reshape(14, 32) for i in range(len(Q))], A_, r0, r1
def addset(name, far, near, pals, spr, pages=None, weak=(0, 0, 0, 0), foe=(0, 0)):
    fn, fa, f0, f1 = far; zn, za, z0, z1, lt = near; refs = []
    for i in range(len(fn)):
        j = min(i, len(zn) - 1); NTD.append(list(fn[i].reshape(-1)) + list(zn[j].reshape(-1)) + attrs(fa[i], za[j])); refs.append(len(NTD) - 1)
    pg = [f1[min(k, len(f1) - 1)] for k in range(4)] if pages is None else pages
    SETS.append(dict(name=name, a=refs[0], b=refs[1] if len(refs) > 1 else None, r=(f0, f1[0], z0, z1[0], z1[1] if len(z1) > 1 else 0), foe=foe, pal=sum(pals, []) + spr, lt=lt[:48], pages=pg, weak=weak)); return len(SETS) - 1


# ---- 共通の表 ----
ks = FT.ORDER; TI = {k: 4 + i for i, k in enumerate(ks)}; TI[" "] = 1
for a, b in FT.ALIAS.items(): TI[a] = TI[b]
fnt = [enc(t) for t in SOL] + [enc((FT.G[k] * 2 + 1).reshape(-1)) for k in ks]; print("  字 %d / 128" % len(fnt)); assert len(fnt) <= 128
C["CHR_FONT"] = page(b"".join(fnt), 2); C["T_DIG"] = TI["0"]
hb = []
def ht(n, a):
    if n: C["T_" + n if not n.startswith("TF") else n] = 128 + len(hb)
    hb.extend(tiles_of(a))
ux = {0x01: 0, K: 1, 0x16: 2, 0x37: 3}; toq = lambda a: np.vectorize(ux.get)(a).astype(np.uint8)
ht("FRINGE", toq(H.fringe())); C["TF_FLOOR"] = 128 + len(hb); ht("", toq(H.floor()))
fs = toq(H.floor())[:, :8].copy(); fs[0:4] = 3; fs[4] = [3, 3, 1, 3, 3, 3, 1, 1]; fs[5] = [1, 3, 1, 1, 3, 1, 1, 2]; C["TF_SNOW"] = 128 + len(hb); ht("", fs); ff = fs.copy(); ff[0:3, 1:4] = [[1, 1, 3], [1, 1, 1], [3, 1, 1]]; ff[1:3, 5:7] = 1; C["TF_FOOT"] = 128 + len(hb); ht("", ff)
sw = np.zeros((8, 16), np.uint8); sw[:] = 1; Y, X = np.mgrid[0:8, 0:16]; wv = 2 + 1.6 * np.sin(X * math.pi / 4); sw[Y >= wv] = 3; sw[Y >= wv + 1.6] = 1; sw[(Y >= 5) & ((X + Y) % 4 == 0)] = 3; C["TF_SEA"] = 128 + len(hb); ht("", sw)
k1 = lambda a: np.where(a == 0, 1, a)
for n in ("LAN1", "LAN1b", "LAN0", "LAN0b"): ht(n if len(n) == 4 else "", k1(H.G[n]))
C["T_GAUGE"] = 128 + len(hb); [ht("", g) for g in H.gauge()]
fc = k1(H.G["FACE"]); ht("FACE", fc[:8]); fb = 128 + len(hb); ht("", fc[8:]); f2 = np.where(fc == 3, 2, np.where(fc == 2, 3, fc)); ht("FACE2", f2[:8]); fa_ = 128 + len(hb); ht("", k1(H.G["FAN"]))
# 口上の板のふち
P = np.ones((8, 8), np.uint8); q = []
def edge(t, b, l, r):
    a = np.ones((8, 8), np.uint8)
    if t: a[1] = 2; a[3] = 3; a[0] = 1
    if b: a[6] = 2; a[4] = 3
    if l: a[:, 1] = 2; a[:, 3] = 3
    if r: a[:, 6] = 2; a[:, 4] = 3
    if t and l: a[1:4, :] = 1; a[:, 1:4] = 1; a[1, 1:] = 2; a[1:, 1] = 2; a[3, 3:] = 3; a[3:, 3] = 3
    if t and r: a[1:4, :] = 1; a[:, 4:7] = 1; a[1, :7] = 2; a[1:, 6] = 2; a[3, :5] = 3; a[3:, 4] = 3
    if b and l: a[4:7, :] = 1; a[:, 1:4] = 1; a[6, 1:] = 2; a[:7, 1] = 2; a[4, 3:] = 3; a[:5, 3] = 3
    if b and r: a[4:7, :] = 1; a[:, 4:7] = 1; a[6, :7] = 2; a[:7, 6] = 2; a[4, :5] = 3; a[:5, 4] = 3
    return a
C["T_PNL"] = 128 + len(hb)
for e in ((1, 0, 1, 0), (1, 0, 0, 0), (1, 0, 0, 1), (0, 0, 1, 0), (0, 0, 0, 1), (0, 1, 1, 0), (0, 1, 0, 0), (0, 1, 0, 1)): ht("", edge(*e))
print("  共通の絵 %d / 122" % len(hb)); hb += [SOL[0]] * (122 - len(hb)) + CUR; C["CHR_HOUSE"] = page(b"".join(enc(t) for t in hb), 2)
# 客席
run = tiles_of(np.vectorize({K: 1, 0x16: 2, 0x37: 3}.get)(H.runway()[:16]).astype(np.uint8)); ru = []; rm = []
for t in run:
    for j, x in enumerate(ru):
        if (x == t).all(): rm.append(j); break
    else: rm.append(len(ru)); ru.append(t)
assert len(ru) <= 12; print("  花道 %d" % len(ru))
for f in (0, 2):
    a = np.vectorize({K: 1, 0x16: 2, 0x37: 3}.get)(H.audience(f)[:48]).astype(np.uint8); L = SOL + ru + [SOL[1]] * (12 - len(ru)) + list(tiles_of(a)); C["CHR_AUD%d" % f] = page(b"".join(map(enc, L)), 2)
aud = np.array([[16 + r * 16 + c % 16 for c in range(32)] for r in range(6)])
for r in range(6): aud[r, 1:5] = [4 + rm[(r % 2) * 4 + c] for c in range(4)]
def epx(g):
    """字を 2 倍に（角をなめらかに）"""
    p = np.pad(g, 1); h, w = g.shape; o = np.zeros((h * 2, w * 2), np.uint8)
    for y in range(h):
        for x in range(w):
            e = p[y + 1, x + 1]; b_, d_, f_, h_ = p[y, x + 1], p[y + 1, x], p[y + 1, x + 2], p[y + 2, x + 1]; v = [e] * 4
            if e == 0: v = [d_ == b_ == 1, b_ == f_ == 1, d_ == h_ == 1, h_ == f_ == 1]
            o[y * 2, x * 2], o[y * 2, x * 2 + 1], o[y * 2 + 1, x * 2], o[y * 2 + 1, x * 2 + 1] = v
    return o
ab = list(SOL); st = []
for i, (k, s) in enumerate(AT.SHOUT.items()):
    a = np.full((16, 96), 3, np.uint8); w = len(s) * 16; x0 = (96 - w) // 2
    for j, ch in enumerate(s): g = epx(FT.G[ch]); a[:, x0 + j * 16:x0 + j * 16 + 16][g > 0] = 1
    a[:, 0:2] = 2; a[:, 94:] = 2; a[0] = np.where(a[0] == 1, 1, 2); a[15] = np.where(a[15] == 1, 1, 2)
    C["SH_" + k] = i + 1; st.append(128 + len(ab)); ab.extend(tiles_of(a))
assert len(ab) <= 128, len(ab); C["CHR_AUDB"] = page(b"".join(map(enc, ab)), 2)
# 土台の画面
N0 = np.ones((30, 32), int); N1 = np.ones((30, 32), int)
for r in range(4, 24): N0[r] = [250 + c % 6 for c in range(32)]
N0[24] = [C["TF_FLOOR"] + c % 8 for c in range(32)]; N0[28] = [C["T_FRINGE"] + c % 4 for c in range(32)]
N0[26, 1:6] = C["T_LAN1"]; N0[27, 1:6] = C["T_LAN1"] + 1; N0[26, 8:10] = [C["T_FACE"], C["T_FACE"] + 1]; N0[27, 8:10] = [fb, fb + 1]; N0[26, 16:18] = [fa_, fa_ + 1]; N0[27, 16:18] = [fa_ + 2, fa_ + 3]
N0[27, 10:14] = C["T_GAUGE"]; N0[27, 18:24] = C["T_GAUGE"]; N0[27, 25:31] = C["T_DIG"]; N1[24:30] = aud
BASE = bytes(N0.astype(np.uint8).tobytes()) + bytes(64) + bytes(N1.astype(np.uint8).tobytes()) + bytes(64)
CURNT = [250 + c % 6 for r in range(20) for c in range(32)] + [0] * 40

# ---- 動く絵 ----
def enc816(a):
    h, w = a.shape; a = np.pad(a, ((0, -h % 16), (0, -w % 8))); return [enc(a[y:y + 8, x:x + 8]) + enc(a[y + 8:y + 16, x:x + 8]) for y in range(0, a.shape[0], 16) for x in range(0, a.shape[1], 8)]
def sq(a, h=16, w=16, bottom=False): b = np.zeros((h, w), np.uint8); y = h - a.shape[0] if bottom else (h - a.shape[0]) // 2; x = (w - a.shape[1]) // 2; b[y:y + a.shape[0], x:x + a.shape[1]] = a; return b
fx = []; PCN = {}
def pc(n, *arts): PCN[n] = 65 + len(fx) * 2; [fx.extend(enc816(a)) for a in arts]
F = FO.FX
pc("fan", sq(F["fan0"]), sq(F["fan1"])); pc("spark", sq(F["spark0"]), sq(F["spark1"])); pc("zabu", sq(F["zabu0"]), sq(F["zabu1"])); pc("wave", sq(F["wave0"], bottom=True), sq(F["wave1"], bottom=True)); pc("mouse", FO.MOUSE["up0"][:16], FO.MOUSE["up1"][:16]); pc("basket", F["basket0"])
pc("coin", sq(F["coin0"], 16, 8)); pc("flake", sq(F["flake0"], 16, 8), sq(F["flake1"], 16, 8)); pc("petal", sq(F["petal0"], 16, 8), sq(F["petal1"], 16, 8)); pc("rope", F["rope"]); pc("candle", F["candle"])
print("  小道具 %d / 32" % len(fx)); assert len(fx) <= 32; C["CHR_FX"] = page(b"".join(fx), 1); C["PC_MOUSE"] = PCN["mouse"]; C["PC_ROPE"] = PCN["rope"]; C["PC_CANDLE"] = PCN["candle"]; C["PC_SIGN"] = 225
signs = b"".join(b"".join(enc816(FO.SIGN[k])) for k in range(1, 8)); assert len(signs) <= 512
# 共演者の絵の置き場：同じ幕に出る物どうしが重ならない番号
base = {}; ALLA = AT.ACTSP; sb_ = {}
def need(n, k):
    use = [a for a in ALLA.values() if n in a["foes"] + a["shots"]]; busy = set()
    for a in use:
        for m in a["foes"] + a["shots"]:
            if m in base: busy |= set(range(base[m][0], base[m][0] + base[m][1]))
    b = next(i for i in range(12) if not (set(range(i, i + k)) & busy) and i + k <= 12); base[n] = (b, k)
order = sorted({m for a in ALLA.values() for m in a["foes"]}, key=lambda m: (-sum(m in a["foes"] for a in ALLA.values()), -len(AT.FOES[m][2]), m)) + sorted({m for a in ALLA.values() for m in a["shots"]})
for n in order: need(n, len(AT.FOES[n][2]) if n in AT.FOES else 1)
FMASK = {}; FPAGE = {}
for an, a in ALLA.items():
    fr = [bytes(128)] * 12
    for m in a["foes"]:
        for j, g in enumerate(AT.FOES[m][2]):
            e = enc816(sq(FO.E[g], 32, 16, True)); fr[base[m][0] + j] = b"".join(e); mk = sum(1 << i for i, x in enumerate(e) if any(x)); assert FMASK.setdefault(base[m][0] + j, mk) is not None; FMASK[base[m][0] + j] |= mk
    for m in a["shots"]:
        g0 = FO.FX[m + "0"] if m + "0" in FO.FX else FO.FX[m]; g1 = FO.FX.get(m + "1", g0); fr[base[m][0]] = b"".join(enc816(sq(g0)) + enc816(sq(g1))); PCN[m] = 129 + base[m][0] * 8
    d = b"".join(fr) + signs; FPAGE[an] = (page(d[:1024], 1), page(d[1024:].ljust(1024, b"\0"), 1))
# 役者：1KB＝32 枚ずつの表に，同じ絵は使い回して詰める
pcs = {}
for k, a in AC.F.items():
    L = []; best = None
    for oy in range(0, 16, 1):
        for ox in range(8):
            b = np.pad(a, ((oy, 16), (ox, 8))); b = b[:b.shape[0] // 16 * 16, :b.shape[1] // 8 * 8]; n = sum(b[y:y + 16, x:x + 8].any() for y in range(0, b.shape[0], 16) for x in range(0, b.shape[1], 8))
            if best is None or n < best[0]: best = (n, ox, oy, b)
    n, ox, oy, b = best
    for y in range(0, b.shape[0], 16):
        for x in range(0, b.shape[1], 8):
            c = b[y:y + 16, x:x + 8]
            if c.any(): L.append((x - ox - 28, y - oy - 48, enc816(c)[0]))
    pcs[k] = L
banks = []; HF = {}
for k, L in sorted(pcs.items(), key=lambda kv: -len(kv[1])):
    u = {t for _, _, t in L}; bi = None; bs = None
    for i, bk in enumerate(banks):
        new = len(u - set(bk))
        if len(bk) + new <= 32 and (bs is None or new < bs): bi, bs = i, new
    if bi is None: banks.append([]); bi = len(banks) - 1
    for _, _, t in L:
        if t not in banks[bi]: banks[bi].append(t)
    HF[k] = (bi, [(dx, dy, banks[bi].index(t) * 2 + 1) for dx, dy, t in L])
hp_ = [page(b"".join(b), 1) for b in banks]; print("  役者 %d 姿，表 %d KB，1 姿の枚数 %s" % (len(HF), len(banks), [len(v[1]) for v in HF.values()]))

# ---- 一枚絵 ----
fq, fat = quant(pad(PC.face(1).a, 0x16), PC.FACE_P, "顔"); out, r0, r1 = packset([list(tiles_of(fq))], [], "顔")
if r1[0] != r0 + 2: b = b"".join((p or bytes(1024)) for p in CHRP[r0:r0 + 2] + CHRP[r1[0]:r1[0] + 2]); r0 = page(b, 4)
C["CHR_FACE"] = r0; FACENT = out + [0] * 192 + attrs(fat, np.zeros((3, 16), int))

# ---- 演目の組 ----
def spr(a): s = AT.ACTSP[a]; return [0, K, 0x16, 0x20] + [0] + s["p1"] + [0] + s["p2"] + [0, K, 0x27, 0x20]
t = PC.title().a; far = farset("題", [[t[:104]]], PC.TITLE_P)
tz = t[104:].copy(); tz_ = zoneset.__wrapped__ if hasattr(zoneset, "__wrapped__") else None
q, at = quant(tz, PC.TITLE_P, "題下"); o2, z0, z1 = packset([list(tiles_of(q))], [], "題下"); near = ([np.array(o2).reshape(6, 32)], [at], z0, z1, [0] * 48)
C["SET_TITLE"] = addset("title", far, near, PC.TITLE_P, spr(1), foe=FPAGE[1])
def lst(x): return x if isinstance(x, list) else [x]
ACTN = sorted(SC.SCENES); near_ = {}
for n in range(1, 7):
    if n not in SC.SCENES: SETS.append(dict(SETS[1])); continue
    a, b, P = SC.SCENES[n]; a, b = lst(a()), lst(b()); far = farset("幕%d" % n, [[x.a[:104] for x in a], [x.a[:104] for x in b]], P); near_[n] = zoneset("場%d" % n, [[x.a[104:] for x in a], [x.a[104:] for x in b]] + ([lst(z) for z in BO.BOSS[n]["zone"]()] if BO.BOSS[n].get("zone") else []), P)
    addset("act%d" % n, far, near_[n], P, spr(n), foe=FPAGE[n])
for n in range(1, 7):
    if n not in BO.BOSS: SETS.append(dict(SETS[7] if len(SETS) > 7 else SETS[1])); continue
    B = BO.BOSS[n]; fr = [[B["f"](f).a for f in range(3)]] + ([[B["back"](f).a for f in range(3)]] if B.get("back") else [[B["sky"]().a]]); far = farset("敵%d" % n, fr, B["pal"])
    nn_, za, z0, z1, lt = near_[n]; nr = near_[n]
    for p in set(za[0].reshape(-1)): assert B["pal"][p] == SC.SCENES[n][2][p], ("前場の色が大一番で変わる", n, p)
    if B.get("zone"): nr = (nn_[2:], za[2:], z0, z1, lt[48:] * 2)
    elif not B.get("back"): nr = (nn_[:1], za[:1], z0, z1, lt[:24] * 2)
    addset("boss%d" % n, far, nr, B["pal"], spr(n), pages=far[3] + far[3][:1], weak=B["weak"], foe=FPAGE[n])

# ---- 書き出し ----
D = ["; tools/build.py が作る"]; by = lambda v, w=32: ["  .byte " + ",".join(str(x) for x in v[i:i + w]) for i in range(0, len(v), w)]
bk = 0; used = 9999; where = {}
PAIR = {s["a"]: s["b"] for s in SETS if s["b"] is not None}
for i, d in enumerate(NTD):
    if used + 680 * (2 if i in PAIR else 1) > 8192: D.append('.segment "ART%d"' % bk); bk += 1; used = 0
    D.append("nt%d:" % i); D += by([int(x) for x in d]); where[i] = bk - 1; used += 680
D += ['.segment "BASE"', "base_nt:"] + by(list(BASE)) + ["face_nt:"] + by([int(x) for x in FACENT]) + ["cur_nt:"] + by(CURNT)
D += ['.segment "SETS"', "set_tab: .addr " + ",".join("set%d" % i for i in range(len(SETS)))]
for i, s in enumerate(SETS):
    D.append("set%d: .byte BK_BASE+1+%d" % (i, where[s["a"]])); D.append("  .addr nt%d, %s" % (s["a"], "nt%d" % s["b"] if s["b"] is not None else "0")); assert s["b"] is None or where[s["b"]] == where[s["a"]], "表と裏が別の棚"
    D += by(list(s["r"])) + by(list(s["foe"])) + by([int(x) for x in s["pal"]]) + by(s["lt"]) + by(list(s["pages"])) + by(list(s["weak"]))
D += ["face_pal:"] + by([int(x) for p in PC.FACE_P for x in p])
D += ["aud_nt:"] + by([int(x) for x in aud[0]]) + by([int(x) for x in aud[1]]) + ["shtile: .byte " + ",".join(map(str, st))]
D += ["boss_top: .byte 1,0,1,0,0,0"]
D += ["revsin:"] + by([round(20 * math.sin(math.pi * i / 32)) for i in range(32)])
D += ["act_%s: .byte " % k + ",".join(str(AT.ACTSP[n].get(k, 0)) for n in range(1, 7)) for k in ("snow", "sea", "fly")]
FN = {}
D.append("hf_bank: .byte " + ",".join(str(hp_[HF[k][0]]) for k in AC.F)); D.append("hf_lo: .byte " + ",".join("<hf%d" % i for i in range(len(HF)))); D.append("hf_hi: .byte " + ",".join(">hf%d" % i for i in range(len(HF))))
for i, k in enumerate(AC.F): C["FR_" + k.upper()] = i; L = HF[k][1]; D.append("hf%d: .byte %d," % (i, len(L)) + ",".join("%d,%d,%d" % (x & 255, y & 255, t) for x, y, t in L))
fn = list(AT.FOES); FI = {k: i + 1 for i, k in enumerate(fn)}; col = lambda f: ",".join(["0"] + [str(f(k) & 255) for k in fn])
for nm, f in (("et_ai", lambda k: AT.FOES[k][0]), ("et_hp", lambda k: AT.FOES[k][1]), ("et_fb", lambda k: base.get(k, (0, 0))[0]), ("et_pal", lambda k: AT.FOES[k][3]), ("et_sp", lambda k: AT.FOES[k][4]), ("et_flag", lambda k: AT.FOES[k][5]), ("et_sc", lambda k: AT.FOES[k][6])): D.append("%s: .byte %s" % (nm, col(f)))
D.append("fmask: .byte " + ",".join(str(FMASK.get(i, 0)) for i in range(12)))
sn = list(AT.SHOTS); 
for i, k in enumerate(sn): C["ST_" + k] = i + 1
for nm, f in (("st_tile", lambda k: PCN.get(AT.SHOTS[k][0], 65)), ("st_pal", lambda k: AT.SHOTS[k][1]), ("st_flag", lambda k: AT.SHOTS[k][2]), ("st_life", lambda k: AT.SHOTS[k][3])): D.append("%s: .byte 0,%s" % (nm, ",".join(str(f(k)) for k in sn)))
C["PK_FLAKE"] = 0; D.append("pk_tile: .byte %d,%d,%d,%d" % (PCN["flake"], PCN["flake"] + 2, PCN["petal"], PCN["petal"] + 2)); D.append("pk_pal: .byte 0,0,0,0")
# 台本
OPS = "end w wn sp cue wq tx song bm by bf bo sh shk se jp tools wb set boss ln lp cp aim bh shout br rsp tr".split()
SETV = "lxd kind sea lf0 lf1 lf2 dark fly snow rope bobon ph heat storm lx reva".split()
D.append('.segment "SCR"'); sz = 0
for n, a in enumerate(AT.ACTS):
    D.append("act%d:" % (n + 1)); lab = lambda x: "s%d_%s" % (n + 1, x)
    for op, v in a.o:
        if op == "label": D.append(lab(v[0]) + ":"); continue
        if op in SETV: v = (op, v[0]); op = "set"
        o = [str(OPS.index(op))]; v = list(v)
        if op in ("sp", "rsp"): v[0] = FI[v[0]]
        if op == "cue": v[0] = AT.C[v[0]]
        if op == "song": v = ["SONG_" + v[0]]
        if op == "se": v = ["SE_" + v[0]]
        if op == "shout": v = ["SH_" + v[0]]
        if op in ("sh", "aim"): v[0] = "ST_" + v[0]
        if op == "set": v[0] = SETV.index(v[0])
        if op in ("jp", "lp", "br"): v = ["<" + lab(v[0]), ">" + lab(v[0])]
        if op == "bh": v = [v[0], "<" + lab(v[1]), ">" + lab(v[1])]
        if op == "boss": v = [6 + v[0], "<" + lab(v[1]), ">" + lab(v[1])]
        D.append("  .byte " + ",".join(o + [str(x & 255) if isinstance(x, int) else x for x in v])); sz += 1 + len(v)
def tx(s, w, center=True):
    s = s.replace("　", " "); s = s.center(w) if center else s.ljust(w); assert len(s) == w, (len(s), w, s); return [TI[c] for c in s]
for j, l in enumerate(("ja", "en")):
    if l == "en": D.append('.segment "BASE"')
    D.append("text_%s:" % l)
    for t in AT.TX: D += by(tx(t[j], 28), 28)
    D.append("story_%s:" % l)
    for st_ in AT.STORY:
        for i, ln in enumerate(st_[j]): D += by(tx(ln, 24, i == 0), 24)
D += ['.segment "SETS"', "act_lo: .byte " + ",".join("<act%d" % (i + 1) for i in range(6)), "act_hi: .byte " + ",".join(">act%d" % (i + 1) for i in range(6)), "rank_tx:"] + sum([by(tx(r[j], 8), 8) for j in (0, 1) for r in AT.RANK], [])
print("  台本 %d バイト，文 %d，画面 %d 枚" % (sz, len(AT.TX), len(NTD)))
C.update(TX_START=AT.TXN["start"], TX_DIFF=AT.TXN["diff0"], TX_ACT=AT.TXN["act1"], TX_CRED=AT.TXN["cred0"], TX_CREDN=len(AT.CREDITS), ST_RESULT=6, ST_OVER=7, ST_END=8, IRQDLY=int(os.environ.get("IRQDLY", "2")))
open(R + "/build/data.inc", "w").write("\n".join(D) + "\n"); open(R + "/build/gen.inc", "w").write("\n".join("%s = %d" % kv for kv in sorted(C.items())) + "\n")
art = max(where.values()) + 1; assert 7 + art <= 30
cfg = open(R + "/src/nes.cfg.in").read(); cfg = cfg.replace("@MEM@", "\n".join("  A%d: start=$A000, size=$2000, fill=yes, fillval=$FF, file=%%O;" % i for i in range(30 - 7))).replace("@SEG@", "\n".join("  ART%d: load=A%d, type=ro, optional=yes;" % (i, i) for i in range(30 - 7))); open(R + "/build/nes.cfg", "w").write(cfg)
print("  あき", sum(p is None for p in CHRP)); print("  CHR %d / 128 KB，画面の棚 %d" % (len(CHRP), art)); assert len(CHRP) <= 128
open(R + "/build/art.chr", "wb").write(b"".join(p or bytes(1024) for p in CHRP).ljust(131072, b"\0"))
