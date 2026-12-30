"""マイティボンジャックの素材：部屋のつながりの表（ROM の中）から「部屋番号 → ラウンド・部屋の種類」を作る（assets/data.js）．
ROM 由来なので git には入れず，手元の ROM から毎回作る．
  部屋のつながりの表：表の一覧 $8DD7 の 1 番目（Rev 1 では $DAD2）．部屋番号×5 バイト＝[画面の種類, 行き先×4]．
  王家の間は $90〜$9F（16 部屋）．王家の間 k の行き先 2 つのうち番号の小さいほうが「手前の通路の最後」，大きいほうが「次の通路の最初」．
  ラウンド k ＝「王家の間 k-1 を出た部屋」と「王家の間 k へ入る部屋」から，王家の間・拷問部屋を通らずに近い部屋（幅優先で近い方に割り当て）．
  ラウンド 17 ＝ 王家の間 16 のあと（最後の部屋 $A0〜$A3 を含む）．"""
import json, os
import gamelib


def table(rom, top=0x0DD7):
    prg = gamelib.prg(rom)
    base = prg[top + 2] | prg[top + 3] << 8          # 表の一覧の 1 番目
    off = base - 0x8000
    return [list(prg[off + 5 * r:off + 5 * r + 5]) for r in range(256)]


def rounds(T):
    PAL = range(0x90, 0xA0); block = set(PAL) | {0xAC, 0}
    src = {}
    for k, p in enumerate(PAL, 1):
        nb = sorted(x for x in T[p][1:] if x)
        if len(nb) == 2:
            src.setdefault(nb[0], k); src.setdefault(nb[1], k + 1)
    src[1] = 1
    rnd = dict(src); q = list(src)
    while q:
        nq = []
        for r in q:
            for x in T[r][1:]:
                if x and x not in block and x not in rnd: rnd[x] = rnd[r]; nq.append(x)
        q = nq
    return rnd


def build(g, theme, rom):
    T = table(rom, 0x0D7B if g.get("tag") == "us" else 0x0DD7); rnd = rounds(T); kind = {}
    for r in range(1, 256):
        if not any(T[r][1:]): continue
        if 0x90 <= r <= 0x9F: kind[r] = "P"
        elif r == 0xAC: kind[r] = "T"
        elif 0xA0 <= r <= 0xA3: kind[r] = "F"
        elif T[r][0] == 5: kind[r] = "S"       # 1 画面だけの部屋
        else: kind[r] = "C"                    # 横か縦につながる通路
    data = {"round": {str(r): k for r, k in rnd.items()}, "kind": {str(r): k for r, k in kind.items()},
            "side": sorted(r for r, k in kind.items() if k == "S")}
    open(os.path.join(theme, "assets", "data.js"), "w", encoding="utf-8").write("window.MBJ_DATA=" + json.dumps(data) + ";\n")
    return data
