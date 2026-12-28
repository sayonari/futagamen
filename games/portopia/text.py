"""文字列の読み取り（解析用）．$00〜$5F＝文字，$60〜＝辞書（$BE8E から $FA 区切り），$FF＝空白，$FE＝改行，$FC＝文の終わり，$FD＝RAM $0400 の文字列をはさむ，$FB＝間"""
from rom import *
CH = ("0123456789あいうえおか" "きくけこさしすせそたちつてとなに" "ぬねのはひふへほまみむめもやゆよ" "らりるれろわをんッロハカウゃゅょ"
      "っべイスタナフホマヤラー゛゜、。" "　■!?・…▶▼ヒキメムトアンリ")
def dict_entry(n):
    a = 0xBE8E
    for _ in range(n):
        while b(a) != 0xFA: a += 1
        a += 1
    out = []
    while b(a) != 0xFA: out.append(b(a)); a += 1
    return out
_D = {}
def dec(bs, depth=0):
    s = ""
    for c in bs:
        if c < 0x60: s += CH[c]
        elif c == 0xFF: s += " "
        elif c == 0xFE: s += "/"
        elif c == 0xFD: s += "{名}"
        elif c == 0xFB: s += "_"
        elif c == 0xFC: s += "|"
        elif c == 0xFA: s += "$"
        elif c <= 0xEA:
            if c not in _D: _D[c] = dec(dict_entry(c - 0x60))
            s += _D[c]
        else: s += "<%02X>" % c
    # 濁点・半濁点を前の字に合成
    import unicodedata
    s = unicodedata.normalize("NFC", s.replace("゛", "゙").replace("゜", "゚"))
    return s
def msg(a, maxlen=200):
    out = []
    while b(a) != 0xFC and len(out) < maxlen: out.append(b(a)); a += 1
    return dec(out), a + 1
if __name__ == "__main__":
    import sys
    a = int(sys.argv[1], 16); end = int(sys.argv[2], 16)
    while a < end:
        s, n = msg(a); print("%04X %s" % (a, s)); a = n
