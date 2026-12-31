"""ビートマニアGB 3作の素材：曲の表（音符の並び）を手元の ROM から取り出し assets/songs.js に置く（git には入れない）．
曲の記録は 84〜85 バイトごとに並び，決まった目印（B7 FE 6E FD）の前に「バンク＋番地」が4組ある．3 組めが音符の並びで，1 バイトが 16 分音符 1 つ（はねる曲は 1 小節 24），上の 6 ビットが 6 つのキー．FF で終わる"""
import base64, json, os, re


def songs(rom):
    P = [m.start() for m in re.finditer(rb"\xb7\xfe\x6e\xfd", rom)]; step = min(b - a for a, b in zip(P, P[1:])); out = {}
    for p in P:
        t = rom[p - 21:p - 9]; b, a = t[6], t[7] | t[8] << 8; o = b * 0x4000 + a - 0x4000; s = rom[o:rom.index(b"\xff", o)]; at = [i for i, v in enumerate(s) if v]
        if not at: continue
        three = sum(1 for i in at if i % 3 == 0) / len(at)
        out[(p - P[0]) // step] = {"b": b, "a": a, "n": len(s), "bar": 24 if three > 0.5 else 16, "s": base64.b64encode(s).decode()}
    return out


def build(g, theme, rom):
    open(os.path.join(theme, "assets", "songs.js"), "w").write("window.BM_SONGS = " + json.dumps(songs(rom), separators=(",", ":")) + ";\n")
