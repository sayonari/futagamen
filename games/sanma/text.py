"""さんまの名探偵の文字コード（解析用）．
$00〜＝ひらがな五十音順，$40〜＝カタカナ（ひらがな＋$40），＋$80＝濁点，ひらがな＋$90（$A0〜$BF）・カタカナ＋$90（$E0〜$EF）＝半濁点，
$30〜$33＝っゃゅょ，$6E＝ッ，$6F＝ャ，$F0〜$F9＝数字，$3F＝空白，$FD＝付けた名前の 1 文字，$FF＝改行，$FE＝次の枠，$FA・$FC＝文の終わり
  python3 games/sanma/text.py 1a702 a0     PRG の位置と長さ（16 進）を指定して読む
  python3 games/sanma/text.py all          全部の文（バンク.番号 話し手の符号 文）．犯人まで全部出るので注意"""
H = "あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん"
def kata(s): return "".join(chr(ord(c) + 0x60) for c in s)
T = {}
for i, c in enumerate(H): T[i] = c; T[i + 0x40] = kata(c)
T.update({0x30: "っ", 0x31: "ゃ", 0x32: "ゅ", 0x33: "ょ", 0x6E: "ッ", 0x6F: "ャ", 0x36: "！", 0x37: "？", 0x38: "、", 0x39: "。", 0x3A: "|", 0x3D: "ー", 0x3E: "…", 0x3F: " ", 0xFF: "/", 0xFE: "▼", 0xFD: "○"})
for i in range(10): T[0xF0 + i] = str(i)
import unicodedata
def _mark(c, m): return unicodedata.normalize("NFC", c + m)
def dec(bs):
    out = []
    for c in bs:
        if c in T: out.append(T[c])
        elif 0x80 <= c < 0xA0 and c - 0x80 in T: out.append(_mark(T[c - 0x80], "゙"))
        elif 0xA0 <= c < 0xC0 and c - 0x90 in T: out.append(_mark(T[c - 0x90], "゚"))
        elif 0xC0 <= c < 0xE0 and c - 0x80 in T: out.append(_mark(T[c - 0x80], "゙"))
        elif 0xE0 <= c < 0xF0 and c - 0x90 in T: out.append(_mark(T[c - 0x90], "゚"))
        else: out.append("<%02X>" % c)
    return "".join(out)
if __name__ == "__main__":
    import os, sys
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
    import gamelib
    P = gamelib.prg(gamelib.rom_bytes(gamelib.game("sanma")))
    if sys.argv[1] == "all":
        for b in range(4):
            B = P[b * 0x2000:(b + 1) * 0x2000]
            for i in range(128):
                p = (B[2 * i] | B[2 * i + 1] << 8) - 0x8000; q = p + 1
                if not 0 <= p < 0x2000: continue
                while q < 0x2000 and B[q] not in (0xFA, 0xFC): q += 1
                print("%d.%03d %02X %s" % (b, i, B[p], dec(B[p + 1:q])))
    else:
        a = int(sys.argv[1], 16); n = int(sys.argv[2], 16); print(dec(P[a:a + n]))
