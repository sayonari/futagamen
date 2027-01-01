"""カプセルを落とす敵を調べて drops.json に書く（作り直しのときだけ．端末では動かさない）．  python3 games/salamander/find_drops.py
無敵のまま全部の面を自動で撃ちながら通し，カプセル（物の表の絵の番号 $08〜$0A）が現れた時に，いちばん近くで消えた敵の「出た位置」を記録する → [位置, 横, 縦]．はじめから浮かんでいるカプセルは4つ目に 1"""
import json, os, sys
import capture_stages as cs
from nesrun import Nes
n = Nes(game="salamander"); n.run(200); n.press("start", 5, 10); n.run(400); st = n.save_state(); out = []
for s in range(6):
    D = {}
    for shift in (0, 1):
        cs.enter(n, st, s); cs.equip(n); prev = [0] * 37; cur = {}; was = {}; top = f = stop = 0; gone = []
        while f < 24000 and stop < 3500:
            cs.inv(n); n.hold(*cs.aim(n.ram, f + shift, s)); n.run(1); f += 1; q = n.ram; x = int(q[0x45]) * (240 if s & 1 else 256) + int(q[0x44]); v = x - top
            if 0 < v < 600: top = x; stop = 0
            else: stop += 1
            if q[0x30] != s: break
            for i in cs.SLOT:
                t, ox, oy = int(q[0x312 + i]), int(q[0x35C + i]), int(q[0x337 + i]); cap = t in (8, 9, 10)
                if prev[i] and not prev[i] in (8, 9, 10) and (not t or cap) and i in was and i in cur: gone.append((f, was[i], cur[i]))
                if cap and prev[i] not in (8, 9, 10):
                    g = [(abs(w[0] - ox) + abs(w[1] - oy) + (f - f0) * .3, b) for f0, w, b in gone if f - f0 < 60]
                    if g and min(g)[0] < 40: b = min(g)[1]; D[tuple(b)] = D.get(tuple(b), 0) + 1
                    else: D[(top, ox, oy, 1)] = 1      # 敵ではなく，はじめから浮かんでいる
                if t and not cap and (not prev[i] or i not in was or abs(was[i][0] - ox) + abs(was[i][1] - oy) > 24): cur[i] = (top, ox, oy)
                was[i] = (ox, oy); prev[i] = t
            gone = [e for e in gone if f - e[0] < 60]
        n.pad = 0
    out.append(sorted(map(list, D))); print("面", s + 1, "落とした所", len(D), "コマ", f, out[-1], flush=True)
json.dump(out, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "drops.json"), "w"), separators=(",", ":"))
