"""leveldata.py が ROM の表から読んだ「敵・ブロックの中身・土管の行き先」が，動いているゲームの値と合うかを確かめる．
  python3 games/smb/verify_levels.py [コース番号の16進…]
敵：現れた瞬間の枠（$0F〜 使用中，$16〜 番号，$6E/$87 横，$CF 縦）と表の位置．群れ（$37〜$3E）は1体目の位置で見る．
ブロック：地形の控え（$0500〜 1ページ 16×13 マス，偶数ページ $0500，奇数ページ $05D0）のマスの番号．
土管：その土管がマリオの所に来たときの行き先 $0750"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import capture_levels as C, leveldata as L

BLOCK = {"P": (0xC1,), "C": (0xC0,), "hC": (0x5F,), "h1": (0x60,), "bP": (0x55, 0x5A), "bV": (0x56, 0x5B), "bS": (0x57, 0x5C), "bC": (0x58, 0x5D), "b1": (0x59, 0x5E)}
LEV = {}
for w in range(8):
    for a in range(C.AREAS[w]): LEV.setdefault(C.APTR[C.WOFF[w] + a], (w, a))
nes = C.boot(); S = nes.save_state(); bad = 0; tot = [0, 0, 0]
for ptr in [int(x, 16) for x in sys.argv[1:]] or [p for p in LEV if p != 0x29] + [0x42, 0x2B, 0x34, 0x2F, 0x00, 0x02]:
    w, a = LEV.get(ptr, (1, 0)); sec, pipe, last = L.terrain(C._rom, ptr); foes, go = L.foes(C._rom, ptr); hard = 0; pipe = [p[:2] for p in pipe if p[2]]
    seen, prev, got, gop = [], [0] * 5, {}, {}
    def each(nes, sx):
        global hard
        r = nes.ram; hard = int(r[0x6CC])
        for i in range(5):
            if r[0xF + i] and not prev[i]: seen.append((int(r[0x6E + i]) * 256 + int(r[0x87 + i]), int(r[0xCF + i]), int(r[0x16 + i])))
            prev[i] = int(r[0xF + i])
        for x, row, k in sec:
            if (x, row) not in got and sx + 128 <= x * 16 <= sx + 240: got[x, row] = int(r[(0x5D0 if x >> 4 & 1 else 0x500) + row * 16 + (x & 15)])
        for x, row in pipe:
            if (x, row) not in gop and sx + 112 >= x * 16: gop[x, row] = int(r[0x750]) & 127
    C.capture(nes, S, ptr, w, a, free=ptr not in LEV or L.types(ptr) == 2, each=each)
    want = [f for f in foes if f[2] not in (0x34, 0x35, 0x17, 0x14, 0x15, 0x18) and (not f[3] or hard)]
    ng = []
    for x, row, n, h in want:
        q = [s for s in seen if abs(s[0] - x) <= (24 if n < 0x37 else 40)]
        if n < 0x37: q = [s for s in q if s[2] == n]
        if not q: ng.append((x, row, hex(n)))
    nb = [(k, hex(v)) for (x, row), v in got.items() for X, R, k in sec if (X, R) == (x, row) and v not in BLOCK[k]]
    np_ = [(x, hex(v), L.goes_to(go, w, x)) for (x, row), v in gop.items() if (L.goes_to(go, w, x) or [None])[0] != v]
    tot[0] += len(want); tot[1] += len(got); tot[2] += len(gop); bad += len(ng) + len(nb) + len(np_)
    ys = sorted({(row, s[1]) for x, row, n, h in want for s in seen if s[2] == n and s[0] == x})[:4]
    print("%02x W%d-%d 敵 %d 中身 %d/%d 土管 %d  合わない敵=%s ブロック=%s 土管=%s  行と縦=%s" % (ptr, w + 1, a, len(want), len(got), len(sec), len(gop), ng, nb, np_, ys), flush=True)
print("敵 %d，ブロック %d，土管 %d．合わないもの %d" % (*tot, bad))
