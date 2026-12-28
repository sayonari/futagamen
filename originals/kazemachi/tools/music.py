"""曲と効果音．すべて自作の旋律（GPL-3.0-or-later）．
書き方：音名（c d e f g a b，+ は半音上，- は半音下）＋長さ（16 分音符の数）．o4 で高さ，> < で上下，r 休み，^ のばす，@n 音色，| は区切り（検算つき）"""
import os, sys, math
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
N = dict(c=0, d=2, e=4, f=5, g=7, a=9, b=11)
LOW = 24      # 音番号 0 = C1


def parse(s, bar=None, name=""):
    out = []; o = 4; L = 4; i = 0; pos = 0; cur = None; ins = None; tot = 0; barpos = 0
    def setlen(n):
        nonlocal cur
        if n != cur: out.append(0x60 + n - 1); cur = n
    def put(code, n):
        nonlocal tot, barpos
        first = True
        while n > 0:
            k = min(n, 32); setlen(k); out.append(code if first else (0x5E if code != 0x5D else 0x5D)); n -= k; first = False
    while i < len(s):
        ch = s[i]; i += 1
        if ch in " \n": continue
        if ch == "o": o = int(s[i]); i += 1; continue
        if ch == ">": o += 1; continue
        if ch == "<": o -= 1; continue
        if ch == "l": j = i; i, L = num(s, i); continue
        if ch == "@": i, v = num(s, i); out.append(0x80 + v); continue
        if ch == "|":
            if bar: assert barpos == bar, (name, "小節の長さが違う", barpos, s[max(0, i - 40):i])
            barpos = 0; continue
        if ch in "cdefgabr^x":
            acc = 0
            while i < len(s) and s[i] in "+-": acc += 1 if s[i] == "+" else -1; i += 1
            if ch == "x": i, v = num(s, i); code = v; assert s[i] == ":", s[i:]; i += 1
            elif ch == "r": code = 0x5D
            elif ch == "^": code = 0x5E
            else: code = (o + 1) * 12 + N[ch] + acc - LOW
            i, n = num(s, i) if i < len(s) and s[i].isdigit() else (i, L)
            put(code, n); tot += n; barpos += n; continue
        raise ValueError(name + ": " + s[i - 5:i + 5])
    return out, tot


def num(s, i):
    j = i
    while j < len(s) and s[j].isdigit(): j += 1
    return j, int(s[i:j])


# 音色：各コマの $4000 の値．最後の値を保つ
def env(duty, vols): return [duty << 6 | 0x30 | v for v in vols]


INS = [env(2, [9, 11, 10, 9, 8, 8, 7, 7, 7, 6, 6, 6, 6, 5]),                                  # 0 笛
       env(1, [11, 9, 8, 7, 6, 5, 5, 4, 4, 3, 3, 3, 2, 2, 2, 1, 1, 0]),                        # 1 つまびき
       env(0, [8, 9, 8, 8, 7, 7, 6, 6, 6, 5, 5, 5, 5, 5, 4]),                                  # 2 弦（細い）
       env(2, [4, 6, 7, 8, 8, 8, 7, 7, 7, 7, 6]),                                              # 3 やわらかい笛
       env(1, [6, 5, 5, 4, 4, 4, 3, 3, 3, 2]),                                                 # 4 伴奏
       env(0, [5, 4, 3, 3, 2, 2, 1, 1, 0]),                                                    # 5 小さな鈴
       env(1, [12, 12, 11, 10, 10, 9, 9, 9, 8, 8, 8, 7]),                                      # 6 角笛
       env(2, [3, 3, 4, 4, 4, 4, 4, 3])]                                                       # 7 遠い合いの手
DR = [[(11, 0xD), (8, 0xE), (5, 0xF), (3, 0xF), (1, 0xF)],                                     # 0 足ぶみ
      [(8, 5), (6, 6), (5, 6), (3, 7), (2, 7), (1, 8)],                                        # 1 手拍子
      [(4, 2), (2, 1), (1, 1)],                                                                # 2 鈴
      [(12, 0xF), (11, 0xF), (10, 0xE), (8, 0xF), (7, 0xF), (5, 0xF), (4, 0xF), (3, 0xF), (2, 0xF), (1, 0xF)],  # 3 遠雷
      [(3, 3), (4, 4), (5, 5), (4, 4), (3, 4), (2, 3), (1, 3)]]                                # 4 風

SONGS = {}
exec(open(os.path.join(R, "tools", "songs.py")).read())


def per(n):
    f = 440 * 2 ** ((n + LOW - 69) / 12); return max(8, min(2047, round(1789773 / (16 * f) - 1)))


def pf(vals):
    """[(音の高さ Hz か 音番号, 音量, duty)] → 効果音の列"""
    o = []
    for f, v, d in vals:
        p = max(8, min(2047, round(1789773 / (16 * f) - 1))); o += [d << 6 | 0x30 | v, p & 255, 8 | p >> 8]
    return o + [0]


def nf(vals): return sum(([0x30 | v, p] for v, p in vals), []) + [0]


def note(n): return 440 * 2 ** ((n - 69) / 12)


SFX = []      # (名前, 優先, 矩形, 雑音)


def S(name, pri, p=None, n=None): SFX.append((name, pri, pf(p) if p else [0], nf(n) if n else [0]))


S("SHOT", 1, [(900, 6, 1), (1300, 7, 1), (1000, 4, 1), (700, 2, 1)], [(3, 2), (2, 3)])
S("HIT", 3, [(500, 9, 2), (380, 8, 2), (260, 6, 2), (180, 3, 2)], [(9, 7), (7, 9), (4, 10), (2, 11)])
S("TINK", 2, [(2100, 7, 0), (2600, 5, 0), (2600, 2, 0)])
S("JUMP", 2, [(280 + i * 38, 6 - i // 3, 1) for i in range(12)])
S("LAND", 1, None, [(4, 12), (2, 13)])
S("CATCH", 4, [(note(76), 9, 2), (note(76), 7, 2), (note(83), 10, 2), (note(83), 8, 2), (note(88), 10, 2), (note(88), 8, 2), (note(88), 5, 2), (note(88), 2, 2)], [(6, 4), (4, 3), (2, 2)])
S("HURT", 7, [(420 - i * 18, 11 - i // 2, 0) for i in range(18)], [(12, 10), (11, 11), (9, 12), (7, 12), (5, 13), (3, 13)])
S("LEAK", 6, [(f, v, 1) for f, v in zip([330, 330, 330, 247, 247, 247, 196, 196, 196, 196, 165, 165, 165, 165, 165], [10, 9, 8, 10, 9, 8, 10, 9, 8, 7, 9, 7, 5, 3, 2])], [(8, 13)] * 5 + [(5, 14)] * 5)
S("CARD", 5, [(note(n), v, 2) for n, v in [(69, 9), (69, 7), (74, 9), (74, 7), (78, 10), (78, 8), (81, 10), (81, 9), (81, 7), (81, 5), (81, 3), (81, 2)]], [(5, 3), (4, 2), (3, 1)])
S("NOPE", 4, [(150, 9, 0)] * 4 + [(1, 0, 0)] * 2 + [(130, 9, 0)] * 6)
S("GUST", 5, None, [(min(11, 2 + i // 2 if i < 20 else 11 - (i - 20) // 2), 8 - (i // 8 if i < 24 else 3 - (i - 24) // 8)) for i in range(42)])
S("BOLT", 5, [(1600 - i * 110, 9 - i // 3, 0) for i in range(12)], [(13, 4), (12, 9), (11, 3), (9, 10), (8, 6), (6, 12), (4, 13), (3, 13), (2, 14)])
S("THUNDER", 6, None, [(14, 13), (14, 14), (13, 12), (13, 15), (12, 14)] + [(max(1, 12 - i // 3), 14 + (i // 2) % 2) for i in range(34)])
S("CURSOR", 1, [(note(81), 6, 2), (note(81), 4, 2), (note(88), 6, 2), (note(88), 3, 2)])
S("START", 8, [(note(n), v, 2) for n in (62, 69, 74, 78, 81) for v in (10, 8, 6)] + [(note(86), v, 2) for v in (11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1)])
S("BHIT", 5, [(300, 12, 2), (220, 11, 2), (330, 9, 2), (160, 8, 2), (120, 5, 2)], [(13, 8), (11, 10), (9, 11), (6, 12), (4, 13), (2, 13)])
S("ROAR", 7, [(90 + 30 * math.sin(i * .5) + i, max(1, 13 - i // 5), 0) for i in range(56)], [(max(1, 9 - i // 6), 11 + i % 3) for i in range(50)])
S("TICK", 1, None, [(3, 1)])
S("FREEZE", 5, [(note(n), v, 0) for n, v in [(100, 7), (95, 6), (98, 7), (91, 6), (93, 6), (86, 5), (88, 4), (81, 3)]], [(6, 0), (5, 1), (4, 0), (3, 1), (2, 0)])
S("HEAL", 6, [(note(n), v, 2) for n in (74, 78, 81, 86) for v in (9, 7, 5, 4)])
PENT = [62, 64, 66, 69, 71, 74, 76, 78, 81, 83, 86, 88, 90, 93, 95, 98]       # 連鎖：だんだん高く
for k, n in enumerate(PENT):
    S("CH%d" % k, 4, [(note(n), 11, 1), (note(n), 10, 2), (note(n + 12), 9, 2), (note(n + 12), 8, 2), (note(n + 7), 8, 2), (note(n + 12), 6, 2), (note(n + 12), 4, 2), (note(n + 12), 2, 2)], [(min(13, 7 + k // 2), 6), (6, 8), (4, 9), (2, 10)])


def main():
    L = ['; tools/music.py が作る（曲と効果音）', '.segment "CODE"']
    b = lambda n, v: L.append("%s: .byte %s" % (n, ",".join("$%02X" % x for x in v)) if len(v) <= 24 else n + ":\n" + "\n".join("  .byte " + ",".join("$%02X" % x for x in v[i:i + 24]) for i in range(0, len(v), 24)))
    b("per_lo", [per(n) & 255 for n in range(93)]); b("per_hi", [per(n) >> 8 | 8 for n in range(93)])
    b("sfx_pri", [s[1] for s in SFX])
    for k in ("lo", "hi"):
        f = "<" if k == "lo" else ">"
        L.append("sfxp_%s: .byte %s" % (k, ",".join(f + ("sp%d" % i if len(s[2]) > 1 else "sfx0") for i, s in enumerate(SFX)))); L.append("sfxn_%s: .byte %s" % (k, ",".join(f + ("sn%d" % i if len(s[3]) > 1 else "sfx0") for i, s in enumerate(SFX))))
    L.append('sfx0: .byte 0')
    for i, s in enumerate(SFX): L.append("SFX_%s = %d" % (s[0], i))
    for i, s in enumerate(SFX):
        if len(s[2]) > 1: b("sp%d" % i, s[2])
        if len(s[3]) > 1: b("sn%d" % i, s[3])
    for i, v in enumerate(INS): b("ins%d" % i, v + [0])
    for i, v in enumerate(DR): b("dr%d" % i, sum(([a, p] for a, p in v), []) + [0])
    for k in ("lo", "hi"):
        f = "<" if k == "lo" else ">"; L.append("ins_%s: .byte %s" % (k, ",".join(f + "ins%d" % i for i in range(len(INS))))); L.append("drum_%s: .byte %s" % (k, ",".join(f + "dr%d" % i for i in range(len(DR)))))
    L.append('.segment "MUS"')
    names = list(SONGS); P = []; info = []
    for i, k in enumerate(names):
        s = SONGS[k]; tt = []
        for c in range(4):
            intro, loop = s["ch"][c] if isinstance(s["ch"][c], tuple) else ("", s["ch"][c])
            a, ta = parse(intro, s.get("bar"), k) if intro else ([], 0); z, tz = parse(loop, s.get("bar"), "%s-%d" % (k, c)); tt.append((ta, tz)); b("s%d_%d" % (i, c), a)if a else L.append("s%d_%d:" % (i, c))
            # くり返しの頭で長さと音色を言い直す
            z0 = z; pre = []
            b("s%dl%d" % (i, c), z0); L.append("  .byte $E1" if s.get("once") else "  .byte $E0\n  .addr s%dl%d" % (i, c))
        assert len(set(tt)) == 1, (k, "声の長さが違う", tt)
        P.append(",".join("s%d_%d" % (i, c) for c in range(4))); sec = sum(tt[0]) * 256 / s["tempo"] / 60; info.append((k, round(sec, 1)))
        L.append("SONG_%s = %d" % (k, i))
    L.append("song_ptr: .addr " + ",".join(P)); b("song_tempo", [SONGS[k]["tempo"] for k in names])
    open(os.path.join(R, "build", "music.inc"), "w").write("\n".join(L) + "\n"); print("  曲", len(names), info)


if __name__ == "__main__": main()
