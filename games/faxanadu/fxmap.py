"""ファザナドゥの「画面のつながり」を ROM から読む（build.py と確認用スクリプトが使う）．
調べた形式（PRG の 16KB バンク 3．NOTES.md にも書いた）：
  バンクの先頭に 2 バイトずつの位置（バンク内）：＋2 から区域 0〜7 の見出しの位置
  見出し：2 バイトずつ 5 個．3 つめ＝となりの画面の表，4 つめ＝扉の表，5 つめ＝扉の行き先の画面番号の表
  となりの表：画面ごとに 4 バイト［左，右，上，下］の画面番号（$FF＝行き止まり）
  扉の表：4 バイトずつ［画面，位置（上位＝縦のマス，下位＝横のマス），行き先，行き先での位置］．$FF で終わり
          行き先 $00〜$1F＝同じ区域の画面（番号は行き先の表を引く），$20〜＝建物の中（区域 4 の画面＝行き先−$20＋区域ごとの始まり），$FF＝別の区域へ
"""
BANK = 3


def areas(rom):
    prg = rom[16:]; b = prg[BANK * 0x4000:(BANK + 1) * 0x4000]
    w = lambda o: b[o] | b[o + 1] << 8
    out = []
    for a in range(8):
        h = w(2 + 2 * a); p = [w(h + 2 * i) for i in range(5)]
        n = (p[3] - p[2]) // 4
        nb = [list(b[p[2] + 4 * i:p[2] + 4 * i + 4]) for i in range(n)]
        doors = []; o = p[3]
        while b[o] != 0xFF and o < p[3] + 400:
            doors.append(list(b[o:o + 4])); o += 4
        dest = list(b[p[4]:p[4] + 32])
        out.append({"n": n, "nb": nb, "doors": doors, "dest": dest, "ptr": p})
    return out


def layout(ar):
    """となりの表から，画面を格子に並べる（幅優先）．つながっていない島は右に離して置く．返り値：{画面: (x, y)}"""
    pos = {}; used = {}; DX = ((-1, 0), (1, 0), (0, -1), (0, 1)); ox = 0
    for start in range(ar["n"]):
        if start in pos: continue
        if not any(v != 0xFF for v in ar["nb"][start]) and not any(start in r for r in ar["nb"]) and not any(d[0] == start for d in ar["doors"]): continue   # どこにもつながらず扉も無い画面は出さない
        loc = {start: (0, 0)}; q = [start]
        while q:
            s = q.pop(0); x, y = loc[s]
            for d, t in enumerate(ar["nb"][s]):
                if t == 0xFF or t >= ar["n"] or t in loc or t in pos: continue
                c = (x + DX[d][0], y + DX[d][1])
                k = 0
                while c in loc.values() and k < 20: c = (c[0] + DX[d][0], c[1] + DX[d][1]); k += 1     # ぶつかったら同じ向きへずらす
                loc[t] = c; q.append(t)
        mx = min(v[0] for v in loc.values()); my = min(v[1] for v in loc.values())
        for s, (x, y) in loc.items(): pos[s] = (x - mx + ox, y - my)
        ox = max(v[0] for v in pos.values()) + 2
    return pos


if __name__ == "__main__":
    import sys
    rom = open("roms/faxanadu.nes", "rb").read()
    for a, ar in enumerate(areas(rom)):
        pos = layout(ar)
        print("== 区域", a, "画面", ar["n"], "扉", len(ar["doors"]), "見出し", ["%04X" % v for v in ar["ptr"]])
        if not pos: continue
        W = max(v[0] for v in pos.values()) + 1; H = max(v[1] for v in pos.values()) + 1
        g = [["  "] * W for _ in range(H)]
        for s, (x, y) in pos.items(): g[y][x] = "%02X" % s
        for r in g: print(" ".join(r))
        print("扉:", " ".join("%02X@%02X>%02X" % (d[0], d[1], d[2]) for d in ar["doors"]))
