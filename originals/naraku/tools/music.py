"""曲と効果音．旋律はすべて自作（GPL-3.0-or-later）．
書き方：音名＋（+ 半音上，- 半音下）＋長さ（16 分いくつ分）．oN 高さ，> < 上下，r 休み，^ のばす，@N 音色，| 小節（検算）．打楽器は xN:長さ"""
import os, re, sys
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); NN = dict(c=0, d=2, e=4, f=5, g=7, a=9, b=11); LOW = 24
def parse(s, bar=None, name="", tr=0):
    out = []; o = 4; cur = None; pos = tot = 0
    for m in re.finditer(r"o(\d)|([<>])|@(\d+)|(\|)|x(\d+):(\d+)|([a-gr^])([+-]*)(\d+)|(\S)", s):
        g = m.groups()
        if g[0]: o = int(g[0])
        elif g[1]: o += 1 if g[1] == ">" else -1
        elif g[2]: out.append(0xA0 + int(g[2]))
        elif g[3]:
            if bar: assert pos == bar, (name, "小節の長さ", pos, s[max(0, m.start() - 44):m.start()])
            pos = 0
        elif g[9]: raise ValueError((name, s[m.start() - 9:m.end() + 9]))
        else:
            n = int(g[5] if g[4] is not None else g[8])
            if g[4] is not None: c = int(g[4])
            elif g[6] == "r": c = 0xB0
            elif g[6] == "^": c = 0xB1
            else: c = (o + 1) * 12 + NN[g[6]] + g[7].count("+") - g[7].count("-") - LOW + tr; assert 0 <= c < 0x60, (name, c)
            pos += n; tot += n
            while n > 0:
                k = min(n, 64)
                if k != cur: out.append(0x60 + k - 1); cur = k
                out.append(c); n -= k; c = 0xB0 if c == 0xB0 else 0xB1
    return out, tot


def v(d, L): return [d << 6 | 0x30 | x for x in L]
# 音色：音量の列（最後を保つ），半音の動き，ゆれ
INS = [
    (v(1, [15, 13]) + v(0, [11, 9, 8, 7, 6, 6, 5, 5, 4, 4, 3, 3, 2, 2, 1, 1, 0]), [0], 0),             # 0 三味線
    (v(1, [9, 7]) + v(0, [6, 5, 4, 3, 3, 2, 2, 1, 1, 0]), [0], 0),                                      # 1 三味線（替手）
    (v(2, [3, 5, 7, 8, 9, 9, 9, 9, 8, 8, 8]), [2, 2, 0], 1),                                            # 2 篠笛（指うち）
    (v(2, [4, 6, 8, 10, 10, 10, 9, 9, 8]), [-4, -3, -2, -1, 0], 1),                                     # 3 能管（すり上げ）
    (v(2, [9, 8, 7, 6, 5, 5, 4, 4, 3, 3, 3, 2, 2, 2, 1, 1, 0]), [0], 0),                                # 4 琴
    (v(0, [15] * 9 + [0]), [0], 0),                                                                     # 5 低い絃（三角波，短く）
    (v(0, [15] * 9 + [0]), [16, 11, 7, 4, 2, 0, -2, -4, -5], 0),                                        # 6 太鼓（三角波）
    (v(1, [3, 4, 5, 6, 6, 6, 6, 5]), [0], 1),                                                           # 7 遠い合いの手
    (v(0, [15] * 40), [0], 1),                                                                          # 8 低い絃（のばす）
    (v(1, [12, 11, 10, 9, 9, 8, 8, 8, 7]), [-1, 0], 1),                                                 # 9 つよい笛
    (v(0, [7, 5, 4, 3, 2, 2, 1, 1, 0]), [12, 12, 0], 0),                                                # 10 鈴
]
DR = [[(9, 3), (6, 4), (3, 4), (1, 5)],                                     # 0 締太鼓
      [(12, 13), (11, 14), (9, 14), (7, 15), (5, 15), (3, 15), (2, 15), (1, 15)],  # 1 大太鼓
      [(11, 1), (3, 1), (1, 0)],                                            # 2 拍子木
      [(7, 6), (6, 7), (5, 7), (5, 7), (4, 8), (3, 8), (3, 8), (2, 8), (1, 8)],    # 3 銅拍子
      [(4, 4), (2, 5), (1, 5)],                                             # 4 締太鼓（弱）
      [(3, 9), (4, 8), (5, 8), (6, 8), (6, 8), (5, 9), (4, 9), (3, 10), (2, 10), (1, 11)]]  # 5 波と風
def d(p, n=1): return " ".join(["r2" if c == "." else "x%s:2" % c for c in p.replace(" ", "")] * n)
def pick(seq, pat, ins):
    """seq=[(根音 MML 例 'o3d', 長さ)…]．pat は半音のずれの列（2 刻み，. は休み，- はのばす）"""
    o = "@%d " % ins; k = 0
    for root, L in seq:
        m = re.match(r"o(\d)([a-g])([+-]*)", root); b = (int(m[1]) + 1) * 12 + NN[m[2]] + m[3].count("+") - m[3].count("-")
        for _ in range(L // 2):
            t = pat[k % len(pat)]; k += 1
            if t == ".": o += "r2 "; continue
            if t == "-": o += "^2 "; continue
            n = b + int(t); o += "o%d%s2 " % (n // 12 - 1, ["c", "c+", "d", "d+", "e", "f", "f+", "g", "g+", "a", "a+", "b"][n % 12])
    return o
def rt(s): return [(x.split(":")[0], int(x.split(":")[1])) for x in s.split()]
S = {}
exec(open(os.path.join(R, "tools", "songs.py")).read())


def per(n):
    f = 440 * 2 ** ((n + LOW - 69) / 12); return max(8, min(2047, round(1789773 / (16 * f) - 1)))
def pf(L):
    o = []
    for n, vol, duty in L: p = per(n - LOW) if n < 200 else n; o += [duty << 6 | 0x30 | vol, p & 255, 8 | p >> 8]
    return o + [0]
def nf(L):
    o = []
    for vol, p in L: o += [0x30 | vol, p]
    return o + [0]
seq = lambda ns, vol, duty, n: [(x, max(1, round(vol - vol * .7 * k / n)), duty) for x in ns for k in range(n)]
SFX = dict(             # 名前: (強さ, 矩形波, 雑音)
    KI=(5, [(98, 13, 2), (98, 8, 2), (91, 5, 2), (91, 2, 2)], [(13, 1), (6, 0), (2, 0)]),
    TSUKE=(6, [(86, 12, 1), (79, 7, 1), (74, 3, 1)], [(15, 3), (12, 2), (6, 1), (3, 1), (1, 1)]),
    BATTARI=(9, [(86, 14, 1), (79, 8, 1), (74, 3, 1), (74, 1, 1), (74, 1, 1), (74, 1, 1), (87, 15, 1), (80, 12, 1), (75, 9, 1), (74, 6, 1), (72, 4, 1), (70, 2, 1)], [(15, 3), (11, 2), (6, 1), (2, 1), (1, 1), (1, 1), (15, 4), (15, 3), (13, 3), (11, 4), (9, 5), (8, 6), (7, 6), (6, 7), (5, 8), (4, 8), (3, 9), (2, 9), (1, 9)]),
    ROLL=(4, [(84, 9, 1), (77, 4, 1), (72, 1, 1)], [(9, 3), (5, 2), (1, 1)]),
    TAIKO=(5, [(55, 14, 2), (50, 13, 2), (46, 12, 2), (43, 10, 2), (41, 8, 2), (39, 6, 2), (38, 4, 2), (37, 2, 2)], [(12, 12), (10, 14), (8, 15), (6, 15), (4, 15), (2, 15), (1, 15)]),
    STEP=(1, [], [(3, 9), (2, 11), (1, 12)]),
    JUMP=(2, [(62, 6, 2), (65, 6, 2), (69, 5, 2), (72, 4, 2), (76, 3, 2), (79, 2, 2)], []),
    LAND=(1, [], [(5, 12), (3, 14), (1, 15)]),
    SWING=(3, [], [(5, 6), (7, 4), (8, 3), (6, 3), (4, 4), (2, 5), (1, 6)]),
    HIT=(4, [(88, 12, 1), (76, 9, 1), (67, 6, 1), (60, 3, 1)], [(13, 5), (10, 7), (6, 9), (3, 10), (1, 11)]),
    BHIT=(6, [(60, 14, 1), (72, 12, 1), (55, 11, 1), (67, 9, 1), (50, 8, 1), (62, 6, 1), (45, 4, 1), (40, 2, 1)], [(15, 6), (13, 8), (11, 9), (9, 11), (7, 12), (5, 13), (3, 14), (1, 15)]),
    KO=(5, [(72, 11, 2), (76, 10, 2), (79, 9, 2), (84, 8, 2), (88, 6, 2), (91, 4, 2), (91, 2, 2)], [(11, 7), (8, 9), (5, 11), (2, 13)]),
    CLANG=(4, [(100, 11, 0), (103, 9, 0), (100, 7, 0), (103, 5, 0), (100, 3, 0), (103, 2, 0), (100, 1, 0)], [(6, 1), (3, 0), (1, 0)]),
    HURT=(7, [(69, 13, 1), (65, 12, 1), (62, 11, 1), (58, 10, 1), (55, 9, 1), (51, 8, 1), (48, 6, 1), (44, 4, 1), (41, 2, 1)], [(12, 9), (9, 11), (6, 12), (3, 13)]),
    GAG=(7, seq([76, 71, 74, 69, 72, 67, 60], 10, 2, 4), []),
    COIN=(3, [(91, 8, 2)] * 3 + [(98, 9, 2), (98, 7, 2), (98, 5, 2), (98, 4, 2), (98, 3, 2), (98, 2, 2), (98, 1, 2)], []),
    GOOD=(5, seq([79, 84, 86, 91], 10, 2, 4), [(8, 2), (3, 1), (1, 1)]),
    CUE=(4, [(86, 8, 0), (86, 5, 0), (86, 3, 0), (86, 1, 0), (93, 9, 0), (93, 6, 0), (93, 4, 0), (93, 2, 0), (93, 1, 0)], []),
    CHG=(6, [(60 + k * 3, 10 - k // 2, k & 1) for k in range(14)], [(6, 8), (8, 6), (9, 5), (8, 4), (6, 3), (4, 3), (2, 2), (1, 2)]),
    FAN=(2, [(84, 5, 2), (88, 6, 2), (91, 5, 2), (88, 4, 2), (84, 3, 2), (81, 1, 2)], [(3, 3), (4, 2), (3, 2), (1, 2)]),
    THUD=(5, [(43, 12, 2), (39, 11, 2), (36, 9, 2), (33, 6, 2), (31, 3, 2)], [(13, 12), (12, 13), (9, 14), (6, 15), (4, 15), (2, 15), (1, 15)]),
    ROPE=(1, [], [(3, 10), (1, 9), (3, 11), (1, 12)]),
    GEAR=(2, [(45, 6, 0), (47, 5, 0), (43, 3, 0)], [(6, 10), (3, 11), (4, 9), (1, 10)]),
    CURT=(3, [], [(2 + min(k // 5, 4) if k < 34 else max(1, 6 - (k - 34) // 3), 7 - (k // 4 % 3)) for k in range(50)]),
    KAKE=(3, [(64, 7, 1), (67, 9, 1), (69, 10, 1), (69, 9, 1), (68, 8, 1), (66, 6, 1), (63, 4, 1), (60, 2, 1)], [(5, 8), (7, 7), (8, 7), (8, 7), (7, 8), (6, 8), (5, 9), (4, 9), (3, 10), (2, 10), (1, 10)]),
    LAUGH=(4, sum([[(67 - j, 8 - j, 1), (71 - j, 8 - j, 1), (69 - j, 6 - j, 1), (69 - j, 1, 1), (69 - j, 1, 1)] for j in range(5)], []), sum([[(7 - j, 6), (6 - j, 7), (2, 8), (1, 8), (1, 8)] for j in range(5)], [])),
    CROWD=(5, [], [(2 + min(k // 3, 7) if k < 24 else max(1, 9 - (k - 24) // 4), 8 - (k // 7 % 3)) for k in range(58)]),
    CLAPH=(5, [], [(12, 5), (5, 6), (1, 6), (1, 6), (1, 6), (1, 6), (12, 5), (7, 6), (4, 7), (1, 8)]),
    SPLASH=(5, [], [(12, 4), (13, 6), (12, 7), (11, 8), (9, 9), (8, 10), (7, 10), (6, 11), (4, 11), (3, 12), (2, 12), (1, 13)]),
    ROAR=(7, [(36 + (k % 3) * 2 - k // 8, max(2, 13 - k // 3), k & 1) for k in range(34)], [(max(1, 12 - k // 3), 13 + k % 2) for k in range(34)]),
    BELL=(5, [(79, 12 - k // 3, 2) if k % 4 < 2 else (86, 9 - k // 4, 2) for k in range(30)], [(6, 1), (2, 1)]),
)


def main():
    D = ["; tools/music.py が作る", '.segment "MUS"']; by = lambda L: "  .byte " + ",".join(str(x) for x in L)
    names = list(S); C = ["SONG_%s = %d" % (n, i) for i, n in enumerate(names)] + ["SE_%s = %d" % (n, i) for i, n in enumerate(SFX)]
    D.append("song_tempo: .byte " + ",".join(str(S[n]["t"]) for n in names)); D.append("song_ptr:")
    for n in names: D.append("  .word " + ",".join("m_%s_%d" % (n, k) for k in range(4)))
    size = 0
    for n in names:
        tots = []
        for k, s in enumerate(S[n]["ch"]):
            c, t = parse(s, S[n].get("bar"), "%s:%d" % (n, k)); tots.append(t); D.append("m_%s_%d:" % (n, k)); 
            for i in range(0, len(c), 24): D.append(by(c[i:i + 24]))
            D.append("  .byte $b3" if S[n].get("once") else "  .byte $b2, <m_%s_%d, >m_%s_%d" % (n, k, n, k)); size += len(c) + 3
        assert len(set(tots)) == 1, (n, "声の長さが違う", tots)
    fr = range(0x60); D.append("per_lo:"); D.append(by(per(n) & 255 for n in fr)); D.append("per_hi:"); D.append(by(8 | per(n) >> 8 for n in fr))
    D.append("ins_vib: .byte " + ",".join(str(x[2]) for x in INS))
    for i, (e, a, _) in enumerate(INS): D.append("ie%d:" % i); D.append(by(e + [0])); D.append("ia%d:" % i); D.append(by([x & 255 for x in (a + [a[-1]] * 16)[:16]]))
    for nm, p in (("ins", "ie"), ("arp", "ia")):
        for s, q in (("lo", "<"), ("hi", ">")): D.append("%s_%s: .byte " % (nm, s) + ",".join("%s%s%d" % (q, p, i) for i in range(len(INS))))
    for i, dd in enumerate(DR): D.append("dr%d:" % i); D.append(by(sum(([a, b] for a, b in dd), []) + [0]))
    for s, q in (("lo", "<"), ("hi", ">")): D.append("drum_%s: .byte " % s + ",".join("%sdr%d" % (q, i) for i in range(len(DR))))
    for n, (p, a, b) in SFX.items():
        if a: D.append("sp_%s:" % n); L = pf(a); D += [by(L[i:i + 24]) for i in range(0, len(L), 24)]
        if b: D.append("sn_%s:" % n); L = nf(b); D += [by(L[i:i + 24]) for i in range(0, len(L), 24)]
    D.append('.segment "CODE"'); D.append("sfx_pri: .byte " + ",".join(str(x[0]) for x in SFX.values()))
    for nm, k in (("sfxp", 1), ("sfxn", 2)):
        for s, q in (("lo", "<"), ("hi", ">")): D.append("%s_%s: .byte " % (nm, s) + ",".join(("%s%s_%s" % (q, "sp" if k == 1 else "sn", n)) if x[k] else "0" for n, x in SFX.items()))
    open(R + "/build/music.inc", "w").write("\n".join(D) + "\n"); open(R + "/build/mconst.inc", "w").write("\n".join(C) + "\n"); print("  曲 %d，効果音 %d，楽譜 %d バイト" % (len(S), len(SFX), size))


if __name__ == "__main__": main()
