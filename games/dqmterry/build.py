"""テリーのワンダーランドの素材．どれも手元の ROM から作る（dist/ にだけ置く）．表の読み方は dqm.py，番地の説明は NOTES.md
  assets/data.js（まもの・特技・配合・とびら），art.png・art.js（まもの 215 種の絵）"""
import json, os, sys
HERE = os.path.dirname(os.path.realpath(__file__)); sys.path.insert(0, HERE)
import numpy as np
from PIL import Image
import dqm
NM = 215


def build(g, theme, rom):
    R = dqm.Rom(rom); out = os.path.join(theme, "assets"); N = R.N; D = {"font": {str(k): v for k, v in dqm.CH.items()}, "names": N[383:383 + NM], "fam": N[372:382], "skills": N[639:817], "items": N[1110:1154], "gates": N[195:211]}
    D["mon"] = []      # 系統, 上限レベル, 覚える速さ, めすの割合, 飛ぶ, メタル, 特技 3, 育ち 6, 耐性 25
    for i in range(NM): r = R.b(0x034461 + 43 * i, 43); D["mon"].append([r[0], r[1], r[2], r[3], r[4], r[5], list(r[6:9]), list(r[9:15]), "".join(map(str, r[15:40]))])
    o = 0x164B30; T = []
    while R.b(o)[0] != 0xFF: T.append(list(R.b(o, 5))); o += 5
    D["pairs"] = T; D["base"] = [list(R.b(0x164974 + 2 * i, 2)) for i in range(222)]; k = next(i for i, p in enumerate(D["base"]) if p == [0, 0]); D["base"] = D["base"][:k]
    D["need"] = []; D["root"] = list(R.b(0x164874, 178)); D["mp"] = []; D["res"] = []
    for i in range(178):
        q = R.b(0x0650E0 + 18 * i, 18); D["need"].append([q[0]] + [q[1 + 2 * k] | q[2 + 2 * k] << 8 for k in range(6)] + [[x for x in q[13:18] if x != 0xFF]]); p = 0x540000 | R.w(0x544013 + 2 * i); D["mp"].append(R.b(p + 4)[0]); D["res"].append(R.b(p + 5)[0])
    D["exp"] = [[int.from_bytes(R.b(0x1341E6 + 297 * t + 3 * k, 3), "little") for k in range(99)] for t in range(32)]
    D["item"] = []
    for i in range(44): q = R.b(0x0371DA + 12 * i, 12); D["item"].append([q[0], q[1] | q[2] << 8, q[9], q[10]])
    # 敵：種類, 経験値, 仲間になりやすさの組, レベル, HP
    E = lambda i: R.b(0x144C1D + 25 * i, 25); foe = lambda i: (lambda q: [q[0], q[1] | q[2] << 8, q[3], q[4], q[5] | q[6] << 8])(E(i)); G = []; bg = list(R.b(0x016A21, 32)); boss = [R.w(0x144893 + 4 * k) for k in range(1, 34)]
    del boss[24]       # ハーゴンのとびらは シドーと 続けて戦う（表の 25 番目がシドー）
    for q in range(32):
        info = R.b(0x1670A6 + 8 * q, 8); p = 0x010000 | R.w(0x016A41 + 2 * q); th = []
        while R.b(p)[0] != 0xFF: th.append(R.b(p)[0]); p += 1
        S = []
        for k in range(len(th) + 1):
            r = R.b(0x016AAD + 26 * (bg[q] + k), 26); L = [[r[10 + 2 * j] | r[11 + 2 * j] << 8, r[5 + j]] for j in range(5)]; S.append([foe(i) + [w] for i, w in L if i and w])
        G.append({"last": info[3], "map": info[4], "boss": foe(boss[q]) if q < len(boss) else None, "place": N[4 + info[4]], "cut": th, "sec": S})
    G[23]["boss2"] = foe(R.w(0x144893 + 4 * 25)); D["gate"] = G
    open(os.path.join(out, "data.js"), "w", encoding="utf-8").write("window.TW=" + json.dumps(D, ensure_ascii=False, separators=(",", ":")) + ";")
    art = {}; Z = np.zeros((48 * 14, 48 * 16, 4), np.uint8)
    for i in range(NM):
        im = R.pic(i); ys, xs = np.nonzero(im[:, :, 3]); im = im[ys.min():ys.max() + 1, xs.min():xs.max() + 1]; y, x = i // 16 * 48, i % 16 * 48; Z[y:y + im.shape[0], x:x + im.shape[1]] = im; art["m%d" % i] = [x, y, im.shape[1], im.shape[0]]
    Image.fromarray(Z).save(os.path.join(out, "art.png"), optimize=True); open(os.path.join(out, "art.js"), "w").write("window.ART=" + json.dumps(art, separators=(",", ":")) + ";")
