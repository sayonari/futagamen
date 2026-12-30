"""ファザナドゥの素材．手元の ROM から作る（dist/ にだけ置く）．
  assets/data.js … 区域ごとの画面のつながり（となりの表・扉の表・格子に並べた位置），武器・よろい・たて・魔法・道具・称号の名前，称号に要る経験値
つながりの表の形式は fxmap.py．絵は使っていない（CHR-RAM で，地図の絵は作っていない）．"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
NAMES = {"w": (0x31F75, 4), "a": (0x31FB5, 4), "s": (0x31FF5, 4), "m": (0x32035, 5), "i": (0x32085, 22)}     # PRG 内：16 バイトずつ（長さ 1＋名前 15）
RANKS, EXP = 0x3091B, 0x3F811
D_NAMES, RANKS_US, EXP_US = 0x31B81 - 0x31F75, 0x30943, 0x3F749      # 米国版：中身は同じで，場所だけ違う


def build(g, theme, rom):
    import fxmap
    prg = rom[16:]; us = g.get("tag") == "us"; dn, ra, ex = (D_NAMES, RANKS_US, EXP_US) if us else (0, RANKS, EXP)
    nm = lambda o: prg[o + 1:o + 16].decode("ascii", "replace").strip()
    names = {k: [nm(o + dn + 16 * i) for i in range(n)] for k, (o, n) in NAMES.items()}
    assert names["w"][0] == "HAND DAGGER" and names["i"][0] == "RING OF ELF" and names["i"][8] == "KEY JO", names
    ranks = [nm(ra + 16 * i) for i in range(16)]
    assert ranks[0] == "NOVICE" and ranks[5] == "CHEVALIER", ranks
    exp = [prg[ex + 2 * i] | prg[ex + 2 * i + 1] << 8 for i in range(15)]
    assert exp[:2] == [1000, 2200]
    areas = []
    for ar in fxmap.areas(rom):
        pos = fxmap.layout(ar)
        areas.append({"n": ar["n"], "pos": {str(k): list(v) for k, v in pos.items()}, "nb": ar["nb"],
                      "doors": [[d[0], d[1], d[2], (ar["dest"][d[2]] if d[2] < 0x20 else -1)] for d in ar["doors"]]})
    os.makedirs(os.path.join(theme, "assets"), exist_ok=True)
    with open(os.path.join(theme, "assets", "data.js"), "w", encoding="utf-8") as f:
        f.write("window.FAX_DATA=" + json.dumps({"areas": areas, "names": names, "ranks": ranks, "exp": exp}, separators=(",", ":")) + ";")
