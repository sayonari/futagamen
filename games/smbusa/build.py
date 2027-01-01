"""スーパーマリオUSA の素材：4 人の立ち絵・全部の区画の地図・物と敵の絵（capture_*.py がゲーム自身から作る），交代に使う能力・色・絵のバンクの表（ROM から），
区画のつながり・品・キノコ・敵の位置（数だけ．マスの番号の意味は NOTES.md）"""
import json, os, shutil
import numpy as np
from PIL import Image
SOLID = (0x18, 0x69, 0x98, 0xD5)            # 色の組ごとに，この番号から上が 四方とも通れないマス
ITEM = {0x41: "m1", 0x42: "m2", 0x48: "bomb", 0x49: "potion", 0x4A: "up", 0x4B: "pow", 0x46: "rocket", 0x47: "shell"}
BOSS = (0x1C, 0x5C, 0x5D, 0x5F, 0x61, 0x6A, 0x6C)


def course(D):
    """区画ごとに 出口・品・敵・歩ける所の番号を作る"""
    O = {}
    for k, A in D.items():
        n, h = A["n"], A["h"]; T = np.array([[int(m[i * 2:i * 2 + 2], 16) for i in range(240)] for m in A["m"]]).reshape(n, 15, 16); G = np.concatenate(T, 1 if h else 0); H, W = G.shape
        wall = np.array([[t >= SOLID[t >> 6] and not 0x6C <= t <= 0x74 for t in r] for r in G]); R = np.full((H, W), -1); c = 0
        for y in range(H):
            for x in range(W):
                if wall[y, x] or R[y, x] >= 0: continue
                S = [(y, x)]; R[y, x] = c
                while S:
                    a, b = S.pop()
                    for d, e in ((a + 1, b), (a - 1, b), (a, b + 1), (a, b - 1)):
                        if 0 <= d < H and 0 <= e < W and not wall[d, e] and R[d, e] < 0: R[d, e] = c; S.append((d, e))
                c += 1
        O[k] = {"n": n, "h": h, "T": T, "R": R, "ptr": A["ptr"], "en": A["en"]}
    def gp(o, p, x, y): return (p * 16 + x, y) if o["h"] else (x, p * 15 + y)          # 画面とマス → 区画の中のマス
    def reg(o, X, Y):
        R = o["R"]
        for d in range(6):
            for a, b in ((0, 0), (-d, 0), (d, 0), (0, -d), (0, d), (-d, -d), (-d, d)):
                if 0 <= Y + a < R.shape[0] and 0 <= X + b < R.shape[1] and R[Y + a, X + b] >= 0: return int(R[Y + a, X + b])
        return 0
    def find(T, S): return [(x, y) for y in range(15) for x in range(16) if T[y, x] in S]
    def exitpos(o, k, p, L, v):
        T = o["T"][p]; g = [(e[1], e[2]) for e in o["en"] if e[0] == p and e[3] in (0x2D, 0x42, 0x43)]
        if g and L != int(k.split("_")[0]): return g[0] + ("gate",)
        for S, t in (((0x51,), "door"), ((0x50,), "lock"), ((0x46,), "rocket"), ((0x52,), "cave"), ((0x83,), "dark"), ((0x54,), "cave"), ((0x55,), "cave")):
            f = find(T, S)
            if f: return f[-1 if t == "dark" else 0] + (t,)
        if g: return g[0] + ("gate",)
        to = O.get("%d_%d" % (L, v >> 4)); first, last = p == 0, p == o["n"] - 1
        up = [x for x in range(16) if T[0, x] in (0x07, 0xC1, 0xC2, 0xD4, 0x80)] if o["h"] or first else []; dn = [x for x in range(16) if T[14, x] in (0x07, 0xC2, 0xD4, 0x80, 0x04, 0x05)] if o["h"] or last else []
        if up: return (up[len(up) // 2], 1, "up")
        if dn: return (dn[len(dn) // 2], 13, "down")
        j = find(T, (0x6F, 0x71))
        if j and to and not to["h"]: return j[0] + ("jar",)
        if not o["h"]: return (8, 0, "up") if first else (8, 14, "down") if last else (8, 7, "door")
        if first: return (0, 10, "left")
        if last: return (15, 10, "right")
        return (8, 12, "down")
    for k, o in O.items():
        l, a = map(int, k.split("_")); o["ex"] = []
        for p in range(o["n"]):
            L, v = o["ptr"][2 * p:2 * p + 2]
            if (L, v) == (l, a << 4) or L > 19: continue
            x, y, t = exitpos(o, k, p, L, v); X, Y = gp(o, p, x, y); o["ex"].append({"p": p, "x": X, "y": Y, "t": t, "to": [L, v >> 4, v & 15], "r": reg(o, X, Y)})
    def land(L, a, p):
        """その画面に出て来る場所：そこの出口（同じ扉から出る）か，画面のいちばん広い所"""
        o = O.get("%d_%d" % (L, a))
        if not o: return 0
        e = [q for q in o["ex"] if q["p"] == p]
        if e: return e[0]["r"]
        s = o["R"][:, p * 16:p * 16 + 16] if o["h"] else o["R"][p * 15:p * 15 + 15]; u = s[s >= 0]; return int(np.bincount(u).argmax()) if len(u) else 0
    out = {}
    for k, o in O.items():
        l = int(k.split("_")[0]); it = []; bo = []; en = []
        for e in o["ex"]: e["q"] = land(*e["to"])
        for p in range(o["n"]):
            for y in range(15):
                for x in range(16):
                    t = ITEM.get(int(o["T"][p, y, x]))
                    if t: X, Y = gp(o, p, x, y); it.append([t, X, Y, p, reg(o, X, Y)])
        for p, x, y, t in o["en"]:
            X, Y = gp(o, p, x, y); u = t & 0x3F if 0x5C <= t < 0x70 else t
            if t in BOSS: bo.append([u, X, Y, p, reg(o, X, Y)])
            elif t == 0x3D: it.append(["key", X, Y, p, reg(o, X, Y)])
            elif t < 0x42 and t not in (0x3B,): en.append([u, X, Y])
        ch = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ"
        out[k] = {"n": o["n"], "h": o["h"], "ex": o["ex"], "it": it, "boss": bo, "en": en, "gate": [list(gp(o, e[0], e[1], e[2])) for e in o["en"] if e[3] in (0x2D, 0x42, 0x43)], "cherry": int((o["T"] == 0x4E).sum()), "g": ["".join("#" if v < 0 else ch[min(61, v)] for v in r) for r in o["R"]]}
    return out


def build(g, theme, rom):
    a = os.path.join(theme, "assets"); c = g["cache"]; src = os.path.join(c, "course"); D = json.load(open(os.path.join(src, "data.json"))); P = dict(D["men"]); M = Image.open(os.path.join(src, "men.png")).convert("RGBA"); H = Image.open(os.path.join(c, "chars.png")).convert("RGBA")
    S = Image.new("RGBA", (max(M.width, 64), M.height + 33)); S.paste(M, (0, 0)); S.paste(H, (0, M.height + 1))
    for to, fr in (("o0e", "o0d"), ("o15", "o01"), ("o0b", "o0a")):          # 見た目が同じ敵（とぶ ニンジ，つぼから出る ヘイホー，右へ飛ぶ 鳥）
        if fr in P: P[to] = P[fr]
    for i in range(4): P["c%d" % i] = [i * 16, M.height + 1, 16, 32]
    S.save(os.path.join(a, "art.png"), optimize=True)
    with open(os.path.join(a, "art.js"), "w") as f: f.write("window.ART=" + json.dumps(P, separators=(",", ":")) + ";")
    C = course(D["area"])
    for k in C: shutil.copy(os.path.join(src, k + ".png"), os.path.join(a, "a" + k + ".png"))
    with open(os.path.join(a, "data.js"), "w") as f: f.write("window.USA=" + json.dumps(C, separators=(",", ":")) + ";")
    # 選択時の $8451 と描画バンク選択 $FE33 の表を手元の ROM から読む．
    p = rom[16:16 + rom[4] * 16384]; chars = []
    for i in range(4):
        start = 0x143CD + p[0x143C9 + i]
        chars.append({"stats": list(p[start:start + 23]), "palette": list(p[0x14429 + i * 4:0x1442D + i * 4]), "banks": list(p[0x1FE0E + i * 2:0x1FE10 + i * 2])})
    with open(os.path.join(a, "switch.js"), "w") as f: f.write("window.USA_SWITCH=" + json.dumps(chars) + ";")
