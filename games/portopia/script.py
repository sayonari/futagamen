"""スクリプト・メニュー表・文の表を読む（解析用）．
  文の表：$8D82 から $FC 区切り．番号 n の文を出すと，フラグ n（$0300 + n÷8，上位ビットから）も立つ
  スクリプト（$7A の指す先）：00-03 nn＝文 n を出す／04-07 nn＝フラグを立てる／08-0B＝下ろす／0C-0F＝フラグが立っていれば次へ，なければ 2 バイト飛ばす（逆は 1x）
    2v aa＝ゼロページ aa に v を入れる／3v aa＝等しくなければ飛ばす／4v＝等しければ飛ばす／5v, 6v＝大小／8x xx＝そこへ飛ぶ／9x〜 xx＝機械語を呼ぶ／FF＝終わり
  メニュー表（JSR $D850 の後ろ）：5 バイトずつ［語番号，条件2バイト，スクリプト番地］，$FF で終わり"""
from text import *
WORDS = [dec(PRG[0xC117 - 0x8000 + i * 9 + 1:0xC117 - 0x8000 + i * 9 + 9]).strip() for i in range(0x67)]
def messages():
    """番号順の (番地, 文)．$FC のほか，文の途中の ▼（$57）でも次の番号になる"""
    out = []; a = 0x8D82
    while len(out) < 0x200 and a < 0xC120:
        e = a
        while b(e) != 0xFC and not (b(e) == 0x57 and e > a): e += 1
        out.append((a, dec(PRG[a - 0x8000:e - 0x8000]))); a = e + 1 if b(e) == 0xFC else e
    return out
_M = None
def M(n):
    global _M
    if _M is None: _M = messages()
    return _M[n][1] if n < len(_M) else "?"
def cond(c1, c2):
    if c2 & 15 == 0: return "$%02X==%d" % (c1, c2 >> 4)
    return "%sF%03X" % ("" if c2 & 0xF0 else "!", ((c2 & 15) - 1) << 8 | c1)
def menu(a):
    out = []
    while b(a) != 0xFF:
        out.append((WORDS[b(a)] if b(a) < len(WORDS) else "w%02X" % b(a), cond(b(a + 1), b(a + 2)), w(a + 3))); a += 5
    return out
def script(a, limit=60):
    out = []
    for _ in range(limit):
        op = b(a); x = b(a + 1) if a + 1 < 0x10000 else 0
        if op == 0xFF: out.append("%04X end" % a); break
        h = op & 0xF0
        if h == 0x80: out.append("%04X jmp %04X" % (a, op << 8 | x)); break
        elif h >= 0x90: out.append("%04X call %04X" % (a, op << 8 | x))
        elif h == 0x20: out.append("%04X $%02X=%d" % (a, x, op & 15))
        elif h in (0x30, 0x40, 0x50, 0x60): out.append("%04X if $%02X %s %d" % (a, x, {0x30: "==", 0x40: "!=", 0x50: ">=?", 0x60: "<?"}[h], op & 15))
        elif h == 0x10: out.append("%04X if !F%03X" % (a, (op & 3) << 8 | x))
        elif op & 0xFC == 0x0C: out.append("%04X if F%03X" % (a, (op & 3) << 8 | x))
        elif op & 0xFC == 0x04: out.append("%04X set F%03X" % (a, (op & 3) << 8 | x))
        elif op & 0xFC == 0x08: out.append("%04X clr F%03X" % (a, (op & 3) << 8 | x))
        else: out.append("%04X msg %03X%s %s" % (a, (op & 1) << 8 | x, "+" if op & 2 else "", M((op & 1) << 8 | x)))
        a += 2
    return out
if __name__ == "__main__":
    import sys
    if sys.argv[1] == "msgs":
        for i, (a, s) in enumerate(messages()): print("%03X %04X %s" % (i, a, s))
    elif sys.argv[1] == "menu":
        for e in menu(int(sys.argv[2], 16)): print(e[0], e[1], "%04X" % e[2])
    else:
        print("\n".join(script(int(sys.argv[1], 16))))
