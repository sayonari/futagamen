"""ポップンミュージックGB 2作の素材：曲の表（音符の並び）を手元の ROM から取り出し assets/songs.js に置く（git には入れない）．
曲の番号 → バンク 2 の表 → 曲の見出し（+3 バンク，+4 番地）→ その 16 バイト先に，5 つの列の始まりの番地．
音符は「種類，出る時刻（2 バイト），腕前，音（2 バイト）」の 6 バイト（種類 8 だけ 10 バイト），種類 0 で終わる"""
import json, os
from collections import Counter
TABLE = {"48C3C6EF": 0x774A, "9B2429A7": 0x5DBC}


def songs(rom, crc):
    W = lambda o: rom[o] | rom[o + 1] << 8; A = lambda b, a: b * 0x4000 + a - 0x4000; T = TABLE[crc]; out = {}
    for i in range(64):
        p = W(A(2, T) + 2 * i)
        if not 0x4000 <= p < 0x8000: break
        h = A(2, p); b = rom[h + 3]; q = A(b, W(h + 4)); L = []; ts = []
        for k in range(5):
            s = W(q + 16 + 2 * k); o = A(b, s); n = []
            while rom[o]: n.append([rom[o], W(o + 1), rom[o + 3]]); ts.append(W(o + 1)); o += 10 if rom[o] == 8 else 6
            L.append({"s": s, "n": n})
        beat = 6 if rom[q] in (8, 16) else 4; c = Counter(t % beat for t in ts)      # 拍の線：音符がいちばん多く乗る所
        out[i] = {"n": W(q + 3), "bar": beat * 4, "ph": c.most_common(1)[0][0], "l": L}
    return out


def build(g, theme, rom):
    open(os.path.join(theme, "assets", "songs.js"), "w").write("window.BM_SONGS = " + json.dumps(songs(rom, g["crc"]), separators=(",", ":")) + ";\n")
