"""ワギャンランド3 の ROM から，しりとりの絵（パネル）の読みを取り出す．
バンク 28（PRG 0x38000〜，CPU $A000〜）にある表（しりとりの判定処理 $B5C9〜／$B0F5〜 が使っているもの）：
  $ADBF＋絵の番号（0〜71） … その絵の読みの数
  $B007＋絵の番号           … その絵の最初の読みの通し番号（0〜254）
  $AE07＋読みの通し番号     … 頭の文字（判定用にそろえた形：カタカナ→ひらがな）
  $AF07＋読みの通し番号     … 次につなぐ文字（末尾．「ー」は1つ前，小さい仮名は大きく．$2D＝「ん」＝負け）
  $A66F〜                   … 読みの文字（切れ目なしに並ぶ．切れ目は上の頭・末尾の表と突き合わせて決める）
文字コード：$00〜＝ひらがな（あ＝$00 … ん＝$2D，っゃゅょ＝$2E〜$31），$32〜＝0 1 2 P，$3F＝ー，$40〜＝カタカナ，$72〜＝ァィゥェォ T 4 A C 1 0，
  $80＋＝濁点つきひらがな，$C0＋＝濁点つきカタカナ，$F6〜$FA＝ぱ行，$FB〜$FF＝パ行"""
BASE = "あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをんっゃゅょ"
BANK = 0x38000
NPIC = 72
NWORD = 255
DAKU = str.maketrans("かきくけこさしすせそたちつてとはひふへほうカキクケコサシスセソタチツテトハヒフヘホウ", "がぎぐげござじずぜぞだぢづでどばびぶべぼゔガギグゲゴザジズゼゾダヂヅデドバビブベボヴ")
HAN = "ぱぴぷぺぽ"


def kata(s): return "".join(chr(ord(c) + 0x60) if "ぁ" <= c <= "ん" else c for c in s)


def char(b):
    if b == 0x3F: return "ー"
    if 0xF6 <= b <= 0xFA: return HAN[b - 0xF6]
    if 0xFB <= b: return kata(HAN[b - 0xFB])
    if b < len(BASE): return BASE[b]
    if 0x40 <= b < 0x40 + len(BASE): return kata(BASE[b - 0x40])
    if 0x80 <= b < 0x80 + len(BASE): return BASE[b - 0x80].translate(DAKU)
    if 0xC0 <= b < 0xC0 + len(BASE): return kata(BASE[b - 0xC0]).translate(DAKU)
    if 0x72 <= b <= 0x7C: return "ァィゥェォT4AC10"[b - 0x72]
    if 0x32 <= b <= 0x35: return "012P"[b - 0x32]
    return "?"


def norm(c):
    """カタカナ→ひらがな（判定用の形）"""
    if c >= 0xFB: return c - 5
    if c >= 0xF6: return c
    return c & 0xBF


HEADS = {0x77: 0x12, 0x79: 0x03}      # 仮名でない文字で始まる読み：Ｔ（てぃー）→て，Ａ（えー）→え
FORCE = {243: 4}                      # 表だけでは切れ目が決まらない語（しまうま｜うま）の長さ


def special(c):
    """仮名でない文字（$77＝Ｔ など）．頭の文字の表と直接は比べられない"""
    return 0x32 <= c <= 0x3E or 0x77 <= c <= 0x7F


def tail(codes):
    c = codes[-1]
    if c == 0x3F and len(codes) > 1: c = codes[-2]
    if special(c) or 0x72 <= c <= 0x76: return None
    c = norm(c)
    return {0x2E: 0x11, 0x2F: 0x23, 0x30: 0x24, 0x31: 0x25}.get(c, c)


def tables(prg):
    o = lambda a: BANK + a - 0xA000
    cnt = list(prg[o(0xADBF):o(0xADBF) + NPIC]); first = list(prg[o(0xB007):o(0xB007) + NPIC])
    head = list(prg[o(0xAE07):o(0xAE07) + NWORD]); tl = list(prg[o(0xAF07):o(0xAF07) + NWORD])
    return cnt, first, head, tl


def segment(prg):
    """読みの文字の並びを，頭・末尾の表に合うように 255 語に切る．切り方が1通りに決まることも確かめる"""
    cnt, first, head, tl = tables(prg); base = BANK + 0x66F
    from functools import lru_cache
    import sys; sys.setrecursionlimit(5000)

    @lru_cache(None)
    def ways(k, p):
        if k == NWORD: return 1
        if HEADS.get(prg[base + p], norm(prg[base + p])) != head[k]: return 0
        n = 0
        for L in range(1, 13):
            if tail(list(prg[base + p:base + p + L])) in (tl[k], None): n += ways(k + 1, p + L)
        return min(n, 9)
    out = []; p = 0
    for k in range(NWORD):
        opts = [L for L in ([FORCE[k]] if k in FORCE else range(1, 13)) if tail(list(prg[base + p:base + p + L])) in (tl[k], None) and ways(k + 1, p + L)]
        assert opts, "切れない %d" % k
        out.append((list(prg[base + p:base + p + opts[0]]), len(opts), ways(k + 1, p + opts[0])))
        p += opts[0]
    return out, p


def words(prg):
    cnt, first, head, tl = tables(prg); seg, _ = segment(prg)
    out = []
    for i in range(NPIC):
        out.append([{"t": "".join(char(c) for c in seg[k][0]), "h": head[k], "l": tl[k]} for k in range(first[i], first[i] + cnt[i])])
    return out


def pattern(tiles, prg, pic):
    """絵 1 枚ぶん：24×24 の 0〜3 の配列と，同じ大きさの「色の組（0〜3）」の配列．
    絵は 3×3 タイルで，タイル番号＝$1C00＋（絵÷18）×$C0＋表 $A643[絵%18]＋列×3＋行（縦に並ぶ）．
    色の組は表 $A5F9[絵]（属性バイト．絵は 32×32 の区画の (8,0) に置かれるので，左 8 ドットと右 16 ドット，上 16 ドットと下 8 ドットで分かれる）"""
    import numpy as np
    o = lambda a: BANK + a - 0xA000
    base = 0x1C00 + (pic // 18) * 0xC0 + prg[o(0xA643) + pic % 18]
    a = np.zeros((24, 24), np.uint8)
    for tx in range(3):
        for ty in range(3): a[ty * 8:ty * 8 + 8, tx * 8:tx * 8 + 8] = tiles[base + tx * 3 + ty]
    at = prg[o(0xA5F9) + pic]; p = np.zeros((24, 24), np.uint8)
    p[:16, :8] = at & 3; p[:16, 8:] = at >> 2 & 3; p[16:, :8] = at >> 4 & 3; p[16:, 8:] = at >> 6 & 3
    return a, p


if __name__ == "__main__":
    import os
    rom = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "roms", "wagyan3.nes"), "rb").read()
    prg = rom[16:16 + rom[4] * 0x4000]
    seg, end = segment(prg); print("終わりの位置 $%04X" % (0xA66F + end), "切り方が複数ある語", [(k, "".join(char(c) for c in s[0])) for k, s in enumerate(seg) if s[1] > 1])
    for i, ws in enumerate(words(prg)): print("%02X" % i, " ".join(w["t"] for w in ws))
