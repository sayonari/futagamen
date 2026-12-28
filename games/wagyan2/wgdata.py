"""ワギャンランド2 の ROM から，しりとりの絵（パネル）の読みと絵柄の定義を取り出す．
  単語の表：PRG 0x34000〜（$8000〜）の $8005 から 2 バイトずつの番地．各絵は「読み,00,読み,00,…,00」で，最初の読みが表の読み
  絵柄の表：$86DE から 2 バイトずつの番地．各絵は「CHR の 1KB バンク番号, 3×3 のタイル番号 9 個, 色（属性）」
文字コード：$80〜＝ひらがな，$C0〜＝カタカナ（同じ並び），$05〜$1D＝濁点・半濁点つきひらがな，$45〜$5D＝同カタカナ，$F7＝ー"""
BASE = "あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわんをぁぃぅぇぉゃゅょっー"
DAKU = "がぎぐげござじずぜぞだぢづでどぱぴぷぺぽばびぶべぼ"
BANK5 = 0x34000          # 単語と絵柄の表があるバンクの PRG 内位置（$8000 に置かれる）
NPIC = 83               # 絵の数（$45＝神経衰弱のスペシャルカード）
FONT_BASE = 1024 + 0x40   # 仮名フォントの先頭（CHR のタイル番号）


def kata(s): return "".join(chr(ord(c) + 0x60) if "ぁ" <= c <= "ん" else c for c in s)


def char(b):
    if 0x80 <= b < 0x80 + len(BASE): return BASE[b - 0x80]
    if 0xC0 <= b < 0xC0 + len(BASE): return kata(BASE[b - 0xC0])
    if 0x05 <= b <= 0x1D: return DAKU[b - 5]
    if 0x45 <= b <= 0x5D: return kata(DAKU[b - 0x45])
    return "?"


def _fix(c):
    if 0xAE <= c < 0xB7: return c - ([0x2E] * 5 + [0x10] * 3 + [0x25])[c - 0xAE]
    return c


def last_letter(codes):
    """ゲームと同じ決まり（PRG $AC01）で，次につなぐ文字のコード（$BF との AND 済み）を返す．
    末尾が「ー」なら1つ前，小さい仮名は大きい仮名に直す"""
    c = codes[-1]
    if c == 0xF7 and len(codes) > 1: c = codes[-2]
    return _fix(c & 0xBF)


def words(prg, n=NPIC, ptr=0x8005, bank=BANK5):
    out = []
    for i in range(n):
        p = prg[bank + ptr - 0x8000 + 2 * i] | prg[bank + ptr - 0x8000 + 2 * i + 1] << 8
        ws = []
        if p:
            a = bank + p - 0x8000
            while prg[a]:
                e = a
                while prg[e]: e += 1
                codes = list(prg[a:e]); ws.append({"t": "".join(char(c) for c in codes), "h": codes[0] & 0xBF, "l": last_letter(codes)})
                a = e + 1
        out.append(ws)
    return out


def gfx(prg, n=NPIC, ptr=0x86DE, bank=BANK5):
    out = []
    for i in range(n):
        p = prg[bank + ptr - 0x8000 + 2 * i] | prg[bank + ptr - 0x8000 + 2 * i + 1] << 8
        a = bank + p - 0x8000
        out.append((prg[a], list(prg[a + 1:a + 10]), prg[a + 10] & 3))
    return out


def pattern(tiles, g):
    """絵 1 枚ぶんの 24×24 の 0〜3 の配列"""
    import numpy as np
    bank, ids, attr = g
    a = np.zeros((24, 24), np.uint8)
    for k, t in enumerate(ids):
        a[(k // 3) * 8:(k // 3) * 8 + 8, (k % 3) * 8:(k % 3) * 8 + 8] = tiles[bank * 64 + t]
    return a


if __name__ == "__main__":
    import os, sys
    rom = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "roms", "wagyan2.nes"), "rb").read()
    prg = rom[16:16 + rom[4] * 0x4000]
    W = words(prg); G = gfx(prg)
    for i, ws in enumerate(W): print("%02X" % i, G[i][0], G[i][2], " ".join(w["t"] for w in ws))
