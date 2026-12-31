"""セーラームーンR の素材（手元の ROM から）：歩く場面とたたかいの場面の並びと絵，出入口，人，セリフと顔"""
import base64, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sailorr
NUM = (49, 65, 71, 20, 69, 22, 54)      # $DE80 の 1〜6 の顔（0 は 変身前の うさぎ）
B = lambda b: base64.b64encode(bytes(b)).decode()


def build(g, theme, rom):
    R = sailorr.Rom(rom); D = {"set": [], "walk": [], "act": [], "talk": {}, "face": [], "text": [], "start": [R.start(c) for c in range(1, 6)], "step": [[R.b(0, 0x208 + 2 * i), R.b(0, 0x209 + 2 * i)] for i in range(15)]}; sets = {}; faces = {}
    def tset(L):
        k = (L["gb"], L["gfx"], L["cb"], L["quad"], L["base"])
        if k not in sets: sets[k] = len(D["set"]); D["set"].append([B(R.unz(L["gb"], L["gfx"])), B(R.unz(L["cb"], L["quad"])), L["base"]])
        return sets[k]
    def face(n):
        if n not in faces:
            a = 0x1548 + 5 * n; k = R.b(0, a); m = R.unz(k, R.w(0, a + 3)); faces[n] = len(D["face"]); D["face"].append([B(R.unz(k, R.w(0, a + 1))[:0x700]), B(b"".join(m[32 * y + 1:32 * y + 19] for y in range(1, 11)))])
        return faces[n]
    ypos = {}; P = {}
    for i in range(23):
        for d in R.doors(i): ypos[d[3]] = R.pos(d[4])[1]
    for s in D["start"]: ypos[s[2]] = R.pos(s[3])[1]
    used = set()
    for i in range(23):
        L = R.level(i); y = ypos.get(i, L["y0"]); C = R.cells(L, L["x0"], y, L["x1"] + 160, y + 112); ds = [d + [R.pos(d[4])[0]] for d in R.doors(i)]; ms = R.men(i); used |= {d[5] for d in ds if d[5]} | {m[4] for m in ms}
        D["walk"].append({"t": tset(L), "x": L["x0"] & ~15, "y": y, "w": len(C[0]), "h": len(C), "c": B(b"".join(map(bytes, C))), "door": ds, "man": ms})
    for i in range(1, 9):
        L = R.level(i, True); C = R.cells(L, L["x0"], L["y0"], L["x1"] + 160, L["y1"] + 128); D["act"].append({"t": tset(L), "x": L["x0"] & ~15, "y": L["y0"] & ~15, "w": len(C[0]), "h": len(C), "c": B(b"".join(map(bytes, C)))})
    # 話：番号 → [章, ここまでの進み, 進みの新しい値, たたかい, ミニゲーム, 字, 顔の列]．並びの位置がゲームの $D484
    for t in sorted(used | {0x1A, 0x31, 0x32}):
        a = R.w(10, 0x4904 + 2 * t); o = []; seen = set()
        for j in range(40):
            ch, mx = R.b(10, a + 6 * j), R.b(10, a + 6 * j + 1)
            if not 1 <= ch <= 5: break
            if (ch, 255) in seen: o.append(0); continue      # 前の行がすべて引き受けるので，選ばれない
            seen.add((ch, mx))
            if (mx > 20 and mx != 255) or not 0x4000 <= R.w(10, a + 6 * j + 2) < 0x8000: break
            x, to, act, gone, game = R.text({3: 7, 5: 7}.get(ch, 10), R.w(10, a + 6 * j + 2)); p = R.w(10, a + 6 * j + 4); key = (ch, R.w(10, a + 6 * j + 2))
            if key not in P: P[key] = len(D["text"]); D["text"].append([[[at, face(R.b(10, p + f) if R.b(10, p + f) < 86 else 36), z] for at, f, z in R.pages({3: 7, 5: 7}.get(ch, 10), key[1])], key[1]])
            o.append([ch, mx, to, act, game[0] if game else -1, P[key]])
        D["talk"][t] = o
    D["font"] = B(R.unz(14, 0x6C98)); D["chars"] = sailorr.FONT; D["num"] = [face(n) for n in NUM]
    open(os.path.join(theme, "assets", "data.js"), "w").write("window.SAILORR=" + json.dumps(D, ensure_ascii=False, separators=(",", ":")) + ";\n")
