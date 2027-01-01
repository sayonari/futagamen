"""確かめ：(1) 40 の面の絵が，入った直後の画面と同じか  (2) 岩穴（組 3）を自動で歩いてぬけ，出た所が表の行き先と同じか  (3) 迷宮の地図どおりに歩けるか（魔神の川まで，とびらを開けながら）
  python3 games/getsufuuma/verify.py [1 2 3]"""
import json
import numpy as np
from scene import *
n = boot(); S = n.save_state(); ev = [e for e in R0.events() if e[2] == 0]; want = sys.argv[1:] or ["1", "2", "3"]; pals = json.load(open(os.path.join(HERE, "pals.json")))
def god(): put(n, (0x7D3, 64), (0x7EE, 9))
if "1" in want:
    L = []
    for f, d in sorted({(e[3], e[4] & 31) for e in ev}):
        e = next(e for e in ev if (e[3], e[4] & 31) == (f, d)); n.load_state(S); n.run(1); event(n, [*e[:4], d, e[5]], 300); im = R0.stage(f, d, pals["%d.%d" % (f, d)]).astype(int); c = int(n.ram[0x3B]) + 256 * (int(n.ram[0xDA]) - R0.pages(f, d)[0][0]); g = im[:, c:c + 256]; h = n.frame.astype(int)[40:232, :g.shape[1]]; L.append(((np.abs(g - h).max(2) < 40).mean(), (f, d)))
    L.sort(); print("画素の一致：まん中 %.3f" % L[len(L) // 2][0], "低い順", L[:4])
if "2" in want:
    ok = ng = 0
    for e in ev:
        if e[3] != 3 or e[4] & 128: continue
        n.load_state(S); n.run(1); put(n, (0x7D2, 64), (0x7D9, 255), (0x7EF, 3)); event(n, e, 250); right = n.ram[0x7EC] == 1; out = None
        for i in range(5000):
            god(); n.hold("right" if right else "left", *(["a"] if i % 50 < 24 else []), *(["b"] if i % 16 < 4 else [])); n.run(1)
            if n.ram[0xF7] == 0 and n.ram[0xED] > 3 and n.ram[0xEC] == 1: out = i; break
        n.pad = 0; n.run(150); r = n.ram; x = (int(r[0x27]) * 256 + int(r[0x26]) + int(r[0x380])) / 16; y = (int(r[0x29]) * 240 + int(r[0x28]) + int(r[0x340])) / 16; good = out is not None and (round(x), round(y)) == R0.dest(e[5]); ok += good; ng += not good; print("面 3.%02x" % (e[4] & 31), "入口", e[:2], "右へ" if right else "左へ", out, "出た所", (x, y), "表", R0.dest(e[5]), "同じ" if good else "ちがう／ぬけられず")
    print("同じ", ok, "ほか", ng)
if "3" in want:
    for k in [int(a[1]) for a in want if a[0] == "m"] or range(3):
        b, ob = R0.maze(k); O = {(o[0], o[1]): o[2] for o in ob}; s = (1, 1); g = next((o[0], o[1]) for o in ob if o[2] == 7); D = ((0, -1), (1, 0), (0, 1), (-1, 0)); fr = {s: None}; q = [s]
        for c in q:
            for dx, dy in D:
                m = (c[0] + dx, c[1] + dy)
                if b[m[1]][m[0]] == 0 and m not in fr and O.get(c) not in (5, 7, 8) or b[m[1]][m[0]] == 0 and m not in fr and c == s: fr[m] = c; q.append(m)
        P = [g]
        while fr[P[0]]: P.insert(0, fr[P[0]])
        n.load_state(S); n.run(1); put(n, (0x7D2, 64), (0x7D9, 255), (0x7EF, 2)); maze(n, k, 1, 1, 1, 250); t = 0
        for m, c in O.items():                          # 3つめは 敵が強く 自動では倒せないので，倒したことにする
            if k == 2 and c == 3: q = 0x400 + m[1] * 16 + m[0] // 2; put(n, (q, n.ram[q] & (0xF0 if m[0] & 1 else 0x0F)))
        while n.ram[0xF7] == 1 and t < 40000:
            r = n.ram; c = (int(r[0x20]), int(r[0x21])); god(); j = P.index(c) if c in P else None
            if j is None: print("道から はずれた", c); break
            if j + 1 >= len(P): n.run(30); t += 30; continue
            w = D.index((P[j + 1][0] - c[0], P[j + 1][1] - c[1])); md = int(r[0x7D8])
            if md != w: n.press("right" if (w - md) % 4 != 3 else "left", 6, 24); t += 30; continue
            n.press("b", 6, 8); n.press("a", 6, 8); n.hold("up"); [(n.run(1), god()) for _ in range(40)]; n.pad = 0; n.run(4); t += 60
        n.run(200); print("迷宮", k, "道のり", len(P) - 1, "着いた面", n.ram[0xF7], n.ram[0xDE], "コマ", t, "止まった所", (int(n.ram[0x20]), int(n.ram[0x21])), "向き", n.ram[0x7D8])
