"""スーパーマリオランドの素材（どれも手元の ROM から．dist/ にだけ置く）
  assets/data.js … 12 コースの並び（16 段 × 列．列の圧縮をほどいた物），世界ごとの絵 384 枚，ブロックの中身，入れる土管
並びの形式（調べた物は NOTES.md）：面ごとに画面（20 列）の番地の表．1 列は [高い4ビット＝始めの段，低い4ビット＝数] に続いてその数の絵の番号．$FD は「次の絵をくり返す」，$FE は列の終わり"""
import base64, json, os

BANK = [2, 1, 3, 1]; ART = 2 * 0x4000 + 0x32      # 絵：世界1の分がそのまま共通の分にもなる
SWAP = {1: ((0xA0, 61, 1, 0x4032), (0x131, 63, 1, 0x4402)), 2: ((0xA0, 61, 3, 0x4032), (0x131, 63, 3, 0x4402)), 3: ((0xA0, 61, 1, 0x47F2), (0x131, 63, 1, 0x4BC2))}


def columns(r, bank, lv):
    o = bank * 0x4000; w = lambda a: r[a] | r[a + 1] << 8; q = w(o + lv * 2) + o - 0x4000; out = []
    while r[q] != 0xFF:
        h = o + w(q) - 0x4000; q += 2
        for _ in range(20):
            col = [0x2C] * 16
            while r[h] != 0xFE:
                y, k = r[h] >> 4, (r[h] & 15) or 16; h += 1; i = 0
                while i < k:
                    t = r[h]; h += 1
                    if t == 0xFD:
                        for j in range(i, k): col[min(15, y + j)] = r[h]
                        h += 1; break
                    col[min(15, y + i)] = t; i += 1
            h += 1; out.append(col)
    return out


def build(g, theme, rom):
    b64 = lambda b: base64.b64encode(bytes(b)).decode(); w = lambda a: rom[a] | rom[a + 1] << 8; D = {"lv": [], "art": []}
    for k in range(4):
        a = bytearray(rom[ART:ART + 384 * 16])
        for t, n, bank, p in SWAP.get(k, ()): q = bank * 0x4000 + p - 0x4000; a[t * 16:(t + n) * 16] = rom[q:q + n * 16]
        D["art"].append(b64(a))
    for l in range(12):
        c = columns(rom, BANK[l // 3], l); e = {"n": len(c) // 20, "b": b64([t for col in c for t in col]), "i": [], "p": []}
        for tab, key, n in ((0x651C, "p", 6), (0x6536, "i", 3)):
            q = 3 * 0x4000 + w(3 * 0x4000 + tab - 0x4000 + l * 2) - 0x4000
            while rom[q] != 0xFF: e[key].append([rom[q] * 20 + rom[q + 1], rom[q + 2]]); q += n
        D["lv"].append(e)
    open(os.path.join(theme, "assets", "data.js"), "w", encoding="utf-8").write("window.SML = " + json.dumps(D, separators=(",", ":")) + ";\n")
