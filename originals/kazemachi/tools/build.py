"""素材を全部組み立てる：CHR 128KB，画面，面の表，物語の文 → build/art.chr，build/data.inc，src/gen.inc"""
import os, sys, math
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(R, "tools"))
from gfx import *
import icons as I, sprites as SP, scenes as SC, font as FT
import stages as ST

CHRP = []          # 1KB ごと
CONST = {}
SCR = []           # (名前, NT0, NT1, 色 32, 帯)


def page(data, size, name=None):
    """size KB を割り当て，1KB 単位の番号を返す（2KB の物は偶数にそろえる）"""
    data = data.ljust(size * 1024, b"\0"); assert len(data) == size * 1024, (name, len(data))
    if size > 1:                       # 同じ中身がもうあれば使い回す
        for i in range(0, len(CHRP) - size + 1, 2):
            if data.strip(b"\0") and all(CHRP[i + j] == data[j * 1024:j * 1024 + 1024] for j in range(size)): return i
    if size > 1 and len(CHRP) % 2: CHRP.append(None)
    for i, p in enumerate(CHRP):       # 空きを使う
        if p is None and size == 1: CHRP[i] = data; return i
    n = len(CHRP); CHRP.extend(data[i:i + 1024] for i in range(0, len(data), 1024))
    if name: CONST[name] = n
    return n


def enc816(a):
    """16 の倍数の高さの絵を 8x16 の列の順に"""
    h, w = a.shape; o = b""
    for y in range(0, h, 16):
        for x in range(0, w, 8): o += enc(a[y:y + 8, x:x + 8]) + enc(a[y + 8:y + 16, x:x + 8])
    return o


def tb(a): return b"".join(enc(t) for t in tiles_of(a))


class NT:
    def __init__(s, fill=0, pal=0): s.t = np.full((30, 32), fill, int); s.p = np.full((15, 16), pal, int)
    def put(s, m, x, y, w): m = np.array(m).reshape(-1, w); s.t[y:y + m.shape[0], x:x + w] = m
    def bytes(s):
        at = bytearray(64); P = np.zeros((16, 16), int); P[:15] = s.p
        for r in range(8):
            for c in range(8): at[r * 8 + c] = int(P[r * 2, c * 2] | P[r * 2, c * 2 + 1] << 2 | P[r * 2 + 1, c * 2] << 4 | P[r * 2 + 1, c * 2 + 1] << 6)
        return bytes(s.t.astype(np.uint8).tobytes()) + bytes(at)


# ---- 動く絵 ----
hero = b"".join(enc816(a) for a in SP.HERO); CONST["CHR_HERO"] = page(hero[:1024], 1); page(hero[1024:], 1); assert CONST["CHR_HERO"] % 2 == 0
F = I.F; common = []; SL = {}


def slot(name, *arrs):
    SL[name] = 32 + sum(len(c) // 32 for c in common)
    for a in arrs: common.append(enc816(a))


slot("DIG", *[I.digit(str(i)) for i in range(10)]); slot("REN", I.REN); slot("KITE", I.KITE)
for k in ("ARR", "ARRD", "THU", "THUD", "RAIN", "ICE", "NEED", "ORB"): slot(k, F[k])
slot("STI", *F["STI"]); slot("BOLT", *F["BOLT"]); slot("SPK", F["SPK"])
for k in ("FL1", "FL2", "FL3"): slot(k, F[k])
slot("NEXT", I.NEXT); slot("EXC", I.EXC)
assert sum(map(len, common)) <= 1024, sum(map(len, common)) // 32
CONST["CHR_COMMON"] = page(b"".join(common), 1)
if CONST["CHR_COMMON"] % 2 == 0: CHRP.append(None)
EXTRA = b"".join(enc816(a) for a in (I.bigrose(0), I.bigrose(1), I.HBOLT, I.ROD)); CONST.update(SL_BIG=120, SL_HB=124, SL_ROD=126)
en = b"".join(enc816(a) for k in SP.ORDER for a in SP.E[k][:2]) + EXTRA; assert len(en) == 2048; CONST["CHR_EN1"] = page(en[:1024], 1); CONST["CHR_EN2"] = page(en[1024:], 1)
for k, v in SL.items(): CONST["SL_" + k] = v

# ---- 上の表示 ----
hb = [np.full((8, 8), i, np.uint8) for i in range(4)]
def ht(name, a): CONST["T_" + name] = len(hb); hb.extend(t.reshape(8, 8) for t in tiles_of(a))
ht("HEART", I.HEART); ht("HEART0", I.HEART0); ht("BOLTI", I.BOLT); ht("HOUSE", I.HOUSE1); ht("HOUSE0", I.HOUSE0); ht("CLOUDI", I.CLOUDI); ht("SUNI", I.SUNI); ht("SEL", I.SEL); ht("BORDER", I.BORDER)
CONST["T_GAUGE"] = len(hb)
for k in range(9):
    a = np.zeros((8, 8), np.uint8); a[1] = a[6] = 1; a[3:5, :] = 0; a[2:6, :k] = 3; a[4:6, :k] = 2; hb.append(a)
CONST["T_CARD"] = len(hb)
for c in I.CARDS: hb.extend([c[:8, :8], c[:8, 8:], c[8:, :8], c[8:, 8:]])
print("  上の表示の絵", len(hb)); CONST["CHR_HUD"] = page(b"".join(enc(t.reshape(-1)) for t in hb), 2)
def hudnt(n):
    C = CONST; n.t[16:19] = 0; n.p[8:10] = 3
    n.t[16, 1:6] = C["T_HEART"]; n.t[17, 1] = C["T_BOLTI"]; n.t[17, 20] = C["T_CLOUDI"]; n.t[17, 26] = C["T_SUNI"]; n.t[17, 30] = C["T_SEL"]
    n.t[17, 2:7] = C["T_GAUGE"]; n.t[17, 21:26] = C["T_GAUGE"]; n.t[18] = C["T_BORDER"]

# ---- 字 ----
ks = [k for k in FT.GL]; assert len(ks) < 232
FB = 4; TI = {k: FB + i for i, k in enumerate(ks)}; TI[" "] = 0; TI["　"] = 0
fnt = [np.full((8, 8), i, np.uint8) for i in range(4)] + [FT.GL[k] * 3 for k in ks]
CONST["T_RANK"] = len(fnt)
for ch in "CBAS": a = I.rank(ch); fnt += [a[:8, :8], a[:8, 8:], a[8:, :8], a[8:, 8:]]
FTI = {}
def fextra(name, a): FTI[name] = len(fnt); fnt.extend(t.reshape(8, 8) for t in tiles_of(a))
fextra("house", I.HOUSE1); fextra("ren", np.where(I.REN == 1, 2, I.REN)); fextra("border", I.BORDER); fextra("star", I.SUNI)
print("  字の絵", len(fnt)); assert len(fnt) <= 256
f0 = page(b"".join(enc(t.reshape(-1)) for t in fnt), 4); CONST["T_SPACE"] = 0; CONST["T_DIG"] = TI["0"]
assert [TI[str(i)] - TI["0"] for i in range(10)] == list(range(10))
def text(n, s, x, y, en=False):
    for ch in s:
        b, d = FT.split(ch, en); n.t[y, x] = TI[b]
        if d: n.t[y - 1, x] = TI[d]
        x += 1


SPR = [0x0F, 0x0F, 0x16, 0x37, 0x0F, 0x0C, 0x2C, 0x30, 0x0F, 0x0F, 0x27, 0x38, 0x0F, 0x0F, 0x27, 0x30]
def bandlist(bs):      # (高さ, 面, y, R0, R1, 層, 表示)
    return [(h - 1, nt, y, r0, r1, sp, mk) for h, nt, y, r0, r1, sp, mk in bs]


# ---- 砦（動く部分は全部の面で共通の 4 コマ．動かない部分は，家のちがう面を 2 つずつ組にして 4 枚） ----
FGRP = [(1, 3), (2, 5), (4, 7), (6, 8)]; anim = []; aix = {}; FM = {}; FP = {}; FSTAT = {}; STN = sorted(SC.STAGES)
for grp in FGRP:
    stat = [np.full(64, i, np.uint8) for i in range(4)]; six = {t.tobytes(): i for i, t in enumerate(stat)}
    for n in grp:
        cvs = [SC.fort(n, SC.STAGES[n]["plats"], f) for f in range(4)]; fr = [tiles_of(c.a) for c in cvs]; m = []; FP[n] = cvs[0].pal
        for i in range(len(fr[0])):
            k = [f[i].tobytes() for f in fr]
            if len(set(k)) == 1:
                if k[0] not in six: six[k[0]] = len(stat); stat.append(fr[0][i])
                m.append(six[k[0]])
            else:
                kk = b"".join(k)
                if kk not in aix: aix[kk] = len(anim); anim.append([f[i] for f in fr])
                m.append(128 + aix[kk])
        FM[n] = m
    print("  砦", grp, "動かない絵 %d/128" % len(stat)); assert len(stat) <= 128
    p = page(b"".join(map(enc, stat)), 2); FSTAT.update({n: p for n in grp})
print("  砦：動く絵 %d/128" % len(anim)); assert len(anim) <= 128
CONST["CHR_FORTA"] = page(b"", 8)
for f in range(4):
    d = b"".join(enc(a[f]) for a in anim).ljust(2048, b"\0")
    for j in range(2): CHRP[CONST["CHR_FORTA"] + f * 2 + j] = d[j * 1024:j * 1024 + 1024]

# ---- 面 ----
STG = []
for n in STN:
    S = SC.STAGES[n]; cv, pal = S["sky"](); tl, (sm,) = tileset([cv.a], 256, name="空%d" % n); sb = page(chrdata(tl, 4096), 4)
    tw = S["town"](); tl, (tm,) = tileset([tw.a], 128, name="町%d" % n); tb0 = page(chrdata(tl, 2048), 2)
    a, b = NT(), NT(); sm = sm.reshape(16, 64); tm = tm.reshape(4, 64)
    a.t[0:16], b.t[0:16] = sm[:, :32], sm[:, 32:]; a.p[0:8], b.p[0:8] = cv.pal[:, :16], cv.pal[:, 16:]
    a.t[16:26] = np.array(FM[n]).reshape(10, 32); a.p[8:13] = FP[n]; a.t[26:30], b.t[26:30] = tm[:, :32], tm[:, 32:]; a.p[13:15] = tw.pal[:, :16]; b.p[13:15] = tw.pal[:, 16:]
    hudnt(b); H = CONST["CHR_HUD"]; c1, c2 = S.get("cuts", (64, 96)); sp = S.get("sp", (4, 3, 2))
    bs = bandlist([(24, 1, 128, H, H, 0, 0x0A), (c1 - 24, 0, 24, sb, sb + 2, sp[0], 0x1E), (c2 - c1, 0, c1, sb, sb + 2, sp[1], 0x1E), (128 - c2, 0, c2, sb, sb + 2, sp[2], 0x1E),
                   (80, 0, 128, FSTAT[n], CONST["CHR_FORTA"], 0, 0x1E), (32, 0, 208, tb0, tb0, 1, 0x1E)])
    STG.append(len(SCR)); sp = list(SPR)
    if n == 4: sp[10:12] = [0x2A, 0x30]          # 夕焼けでは黄の子を若草色に
    SCR.append(("STAGE%d" % n, a.bytes(), b.bytes(), sum(pal, []) + sp, bs))


# ---- ボス ----
import bosses as BO
BOSSC = {}
for bi, n in enumerate((2, 4, 6, 8)):
    if n not in STN: continue
    fn, nm, weak = BO.BOSS[n]; (c0, pal), (c1, _) = fn(0), fn(1)
    sk = Cv(256, 128, 1); sk.rect(0, 0, 256, 28, 0); sk.pat(SC.DIA, 0, 20 if 0 else 19, {"#": 1}, 8); sk.pat(SC.ZIG2, 0, 28, {}, 8); sk.a[28:32] = 1
    for j, r in enumerate(SC.ZIG2):
        for i in range(256):
            if SC.ZIG2[3 - j][i % 8] == "#": sk.a[28 + j, i] = 0
    for y in (40, 72, 104): sk.pat(["...#....", "..#....."], (y // 8 % 2) * 4, y, {"#": 0}, 16)      # 嵐の天井と，まばらな雨の糸
    for c in (c0, c1): m = np.zeros((128, 256), bool); m = BO.outside(c.a); c.a[m] = sk.a[m]
    T0, T1 = tiles_of(c0.a), tiles_of(c1.a)
    pairs = {}; order = []
    for i in range(4): t = np.full(64, i, np.uint8); pairs[(t.tobytes(),) * 2] = None; order.append((t, t))
    for x, y in zip(T0, T1):
        k = (x.tobytes(), y.tobytes())
        if k not in pairs: pairs[k] = None; order.append((x, y))
    st = [p for p in order if (p[0] == p[1]).all()]; mv = [p for p in order if (p[0] != p[1]).any()]; r0, r1 = st[:128], mv + st[128:]; print("  ボス%d の絵 %d+%d" % (n, len(r0), len(r1))); assert len(r1) <= 128
    for i, p in enumerate(r0): pairs[(p[0].tobytes(), p[1].tobytes())] = i
    for i, p in enumerate(r1): pairs[(p[0].tobytes(), p[1].tobytes())] = 128 + i
    p0 = page(b"".join(enc(p[0]) for p in r0), 2); pa = page(b"".join(enc(p[0]) for p in r1), 2); pb = page(b"".join(enc(p[1]) for p in r1), 2)
    a, b = NT(1), NT(1); b.t[0:16] = np.array([pairs.get((x.tobytes(), x.tobytes()), 1) for x in tiles_of(sk.a)]).reshape(16, 32); a.t[0:16] = np.array([pairs[(x.tobytes(), y.tobytes())] for x, y in zip(T0, T1)]).reshape(16, 32); a.p[0:8] = c0.pal
    _, na, nb_, spal, sbs = SCR[STG[STN.index(n)]]
    A = np.frombuffer(na[:960], np.uint8).reshape(30, 32); B = np.frombuffer(nb_[:960], np.uint8).reshape(30, 32); a.t[16:], b.t[16:] = A[16:], B[16:]; a.p[8:13] = FP[n]; a.p[13:] = 3; b.p[13:] = 3; b.p[8:10] = 3
    sp2 = list(spal[:16]); sp2[0:8] = pal[0] + pal[1]; sp2[9] = sp2[13] = pal[0][1]
    if n == 4: sp2[14] = 0x17
    tw = sbs[-1][3]; bs = bandlist([(24, 1, 128, CONST["CHR_HUD"], CONST["CHR_HUD"], 0, 0x0A), (104, 0, 24, p0, pa, 5, 0x1E), (80, 0, 128, FSTAT[n], CONST["CHR_FORTA"], 0, 0x1E), (32, 0, 208, tw, tw, 1, 0x1E)])
    BOSSC[n] = (len(SCR), pa, pb, weak); SCR.append((nm, a.bytes(), b.bytes(), sp2 + list(SCR[STG[STN.index(n)]][3][16:]), bs))


# ---- 絵のある画面 ----
import pictures as PC
PC.make(None, globals())

# ---- 書き出し ----
D = ["; tools/build.py が作る"]; G = ["; tools/build.py が作る"]
def by(name, v, w=32):
    v = list(v); D.append((name + ":" if name else "")); D.extend("  .byte " + ",".join("$%02X" % x for x in v[i:i + w]) for i in range(0, len(v), w))
blob = []; pend = []
bank = 5; used = 0; D.append('.segment "SC0"')
nb = 0; seen = {}
for i, (nm, a, b, pal, bs) in enumerate(SCR):
    need = 1024 * (1 + (b is not None)) + 40 + 7 * len(bs)
    if used + need > 8192: nb += 1; used = 0; D.append('.segment "SC%d"' % nb)
    by("nt%da" % i, a)
    if b is not None: by("nt%db" % i, b)
    D.append("scr%d: .addr nt%da, %s" % (i, i, "nt%db" % i if b is not None else "0")); by("", pal); D.append("  .byte %d" % len(bs)); [by("", x) for x in bs]
    used += need; seen[i] = nb
D.append('.segment "CODE"')
D.append("scr_lo: .byte " + ",".join("<scr%d" % i for i in range(len(SCR)))); D.append("scr_hi: .byte " + ",".join(">scr%d" % i for i in range(len(SCR)))); D.append("scr_bk: .byte " + ",".join(str(5 + seen[i]) for i in range(len(SCR))))
by("stg_scr", STG)
bl = [BOSSC[n] for n in sorted(BOSSC)]
by("bos_scr", [0] + [x[0] for x in bl]); by("bos_ra", [0] + [x[1] for x in bl]); by("bos_rb", [0] + [x[2] for x in bl])
D.append('.segment "BOSS"'); by("bos_wx", [0] + [x[3][0] & 255 for x in bl]); by("bos_wy", [0] + [x[3][1] for x in bl]); by("bos_ww", [0] + [x[3][2] for x in bl]); D.append('.segment "CODE"')
# 物語
D.append('.segment "STG"')
def story_bytes(lines, en=False):
    o = []
    for k, l in enumerate(lines):
        ad = 0x2000 + (ST.TEXTROW + k * 3) * 32 + ST.TEXTCOL; o += [0xFE, ad >> 8, ad & 255]
        for ch in l:
            if ch == "　": ch = " "
            b, d = FT.split(ch, en); assert b in TI, (ch, l); o += [TI[b], TI[d] if d else 0]
    return o + [0xFF]
for i, l in enumerate(ST.STORY + ST.STORY_EN): by("story%d" % i, story_bytes(l, i >= 9))
MT = [(s, e) for e in (0, 1) for s in ST.MENU[e]]
for i, (s, e) in enumerate(MT):
    o = []
    for ch in s: b, d = FT.split(ch, e); o += [TI[b], TI[d] if d else 0]
    assert len(s) <= (26 if i % 14 in (3, 4, 5) else 16), s; by("mt%d" % i, o + [0xFF])
D.append("story_dummy:"); 
KI = {k: i for i, k in enumerate(SP.ORDER)}
for i, n in enumerate(STN):
    S = ST.WAVES[n]; pl = sum(([a, b, c] for a, b, c in SC.STAGES[n]["plats"]), []); pl = (pl + [0] * 10)[:10]
    D.append("stage%d: .byte SONG_%s, %s, %d, %d" % (i, S["song"], "<(%d)" % S["wind"], S["wsw"], S["boss"])); by("", pl); D.append("  .byte %d" % len(S["waves"]))
    for dl, ln, kd, c in S["waves"]: D.append("  .byte %d,%d,%d,%d" % (dl, ln, KI[kd], c))
D.append("stg_lo: .byte " + ",".join("<stage%d" % i for i in range(len(STN)))); D.append("stg_hi: .byte " + ",".join(">stage%d" % i for i in range(len(STN))))
for i, w in enumerate(ST.BOSSWAVE):
    D.append("bwave%d: .byte %d" % (i + 1, len(w))); [D.append("  .byte %d,%d,%d,%d" % (dl, ln, KI[kd], c)) for dl, ln, kd, c in w]
D.append("bwv_lo: .byte 0," + ",".join("<bwave%d" % (i + 1) for i in range(4))); D.append("bwv_hi: .byte 0," + ",".join(">bwave%d" % (i + 1) for i in range(4)))
D.append('.segment "CODE"')
D.append("story_lo: .byte " + ",".join("<story%d" % i for i in range(18))); D.append("story_hi: .byte " + ",".join(">story%d" % i for i in range(18)))
D.append("mtx_lo: .byte " + ",".join("<mt%d" % i for i in range(len(MT)))); D.append("mtx_hi: .byte " + ",".join(">mt%d" % i for i in range(len(MT)))); by("rkt", [TI["C"], TI["B"], TI["A"], TI["S"], 0]); D.append("story_scr: .byte " + ",".join("SCR_" + s for s in PC.STORYPIC))
D.append("sin64:"); by("", [round(32 * math.sin(i * math.pi / 32)) & 255 for i in range(80)])
G += ["%s = %d" % kv for kv in sorted(CONST.items())]
open(os.path.join(R, "build", "data.inc"), "w").write("\n".join(D) + "\n"); open(os.path.join(R, "build", "gen.inc"), "w").write("\n".join(G) + "\n")
cfg = open(os.path.join(R, "src", "nes.cfg.in")).read(); NSC = 32 - 5 - 2
cfg = cfg.replace("@SCMEM@", "\n".join("  S%d: start=$A000, size=$2000, fill=yes, fillval=$FF, file=%%O;" % i for i in range(NSC))).replace("@SCSEG@", "\n".join("  SC%d: load=S%d, type=ro, optional=yes;" % (i, i) for i in range(NSC)))
open(os.path.join(R, "build", "nes.cfg"), "w").write(cfg)
chrb = b"".join(p or b"\0" * 1024 for p in CHRP); print("  CHR %d / 128 KB，画面 %d 枚（PRG %d 枚）" % (len(CHRP), len(SCR), nb + 1)); assert len(CHRP) <= 128
open(os.path.join(R, "build", "art.chr"), "wb").write(chrb.ljust(131072, b"\0"))
