"""65816 の小さな実行器（地図ごとの準備の手順を，ROM のとおりに動かして，出入り口・宝・敵の組などを聞き取るためだけの物）．
   周辺の回路は，かけ算・わり算のレジスタだけ．hook に番地があれば，そこへの呼び出しは関数で受けて，すぐ戻る"""
OPS = ("brk # ora (x cop # ora S tsb D ora D asl D ora [ php . ora I asl . phd . tsb A ora A asl A ora L bpl r ora )y ora ( ora Sy trb D ora Dx asl Dx ora ]y clc . ora Ay inc . tcs . trb A ora Ax asl Ax ora Lx "
 "jsr A and (x jsl L and S bit D and D rol D and [ plp . and I rol . pld . bit A and A rol A and L bmi r and )y and ( and Sy bit Dx and Dx rol Dx and ]y sec . and Ay dec . tsc . bit Ax and Ax rol Ax and Lx "
 "rti . eor (x wdm # eor S mvp m eor D lsr D eor [ pha . eor I lsr . phk . jmp A eor A lsr A eor L bvc r eor )y eor ( eor Sy mvn m eor Dx lsr Dx eor ]y cli . eor Ay phy . tcd . jml L eor Ax lsr Ax eor Lx "
 "rts . adc (x per R adc S stz D adc D ror D adc [ pla . adc I ror . rtl . jmp (A adc A ror A adc L bvs r adc )y adc ( adc Sy stz Dx adc Dx ror Dx adc ]y sei . adc Ay ply . tdc . jmp (Ax adc Ax ror Ax adc Lx "
 "bra r sta (x brl R sta S sty D sta D stx D sta [ dey . bit I txa . phb . sty A sta A stx A sta L bcc r sta )y sta ( sta Sy sty Dx sta Dx stx Dy sta ]y tya . sta Ay txs . txy . stz A sta Ax stz Ax sta Lx "
 "ldy X lda (x ldx X lda S ldy D lda D ldx D lda [ tay . lda I tax . plb . ldy A lda A ldx A lda L bcs r lda )y lda ( lda Sy ldy Dx lda Dx ldx Dy lda ]y clv . lda Ay tsx . tyx . ldy Ax lda Ax ldx Ay lda Lx "
 "cpy X cmp (x rep # cmp S cpy D cmp D dec D cmp [ iny . cmp I dex . wai . cpy A cmp A dec A cmp L bne r cmp )y cmp ( cmp Sy pei ( cmp Dx dec Dx cmp ]y cld . cmp Ay phx . stp . jml [A cmp Ax dec Ax cmp Lx "
 "cpx X sbc (x sep # sbc S cpx D sbc D inc D sbc [ inx . sbc I nop . xba . cpx A sbc A inc A sbc L beq r sbc )y sbc ( sbc Sy pea A sbc Dx inc Dx sbc ]y sed . sbc Ay plx . xce . jsr (Ax sbc Ax inc Ax sbc Lx").split()
LEN = {".": 0, "#": 1, "(x": 1, "S": 1, "D": 1, "[": 1, "A": 2, "L": 3, "r": 1, ")y": 1, "(": 1, "Sy": 1, "Dx": 1, "Dy": 1, "]y": 1, "Ay": 2, "Ax": 2, "Lx": 3, "m": 2, "R": 2, "(A": 2, "(Ax": 2, "[A": 2}


class Stop(Exception): pass


class Cpu:
    def __init__(s, rom, hooks=None):
        s.rom = rom; s.ram = bytearray(0x20000); s.hooks = {} if hooks is None else hooks; s.reset(); s.mul = [0] * 8; s.steps = 0
    def reset(s): s.a = s.x = s.y = s.d = 0; s.sp = 0x6F0; s.db = 0x7E; s.m = s.ix = 0; s.c = s.z = s.n = s.v = 0
    def rd(s, a):
        b = a >> 16 & 255; o = a & 0xFFFF
        if b in (0x7E, 0x7F): return s.ram[a & 0x1FFFF]
        if not b & 0x40:
            if o < 0x2000: return s.ram[o]
            if 0x4214 <= o <= 0x4217: return s.mul[o - 0x4214]
            if o < 0x8000: return 0
        return s.rom[a & 0x3FFFFF]
    def wr(s, a, v):
        b = a >> 16 & 255; o = a & 0xFFFF; v &= 255
        if b in (0x7E, 0x7F): s.ram[a & 0x1FFFF] = v
        elif not b & 0x40:
            if o < 0x2000: s.ram[o] = v
            elif o == 0x4202: s.ma = v
            elif o == 0x4203: q = s.ma * v; s.mul[2:4] = [q & 255, q >> 8]
            elif o == 0x4204: s.dl = v
            elif o == 0x4205: s.dh = v
            elif o == 0x4206: n = s.dl | s.dh << 8; q, r = divmod(n, v) if v else (0xFFFF, n); s.mul[:4] = [q & 255, q >> 8, r & 255, r >> 8]
    def r16(s, a): return s.rd(a) | s.rd(a + 1) << 8
    def push(s, v, n=1):
        for i in reversed(range(n)): s.ram[s.sp] = v >> 8 * i & 255; s.sp = s.sp - 1 & 0xFFFF
    def pull(s, n=1):
        v = 0
        for i in range(n): s.sp = s.sp + 1 & 0xFFFF; v |= s.ram[s.sp] << 8 * i
        return v
    def p(s): return s.n << 7 | s.v << 6 | s.m << 5 | s.ix << 4 | s.z << 1 | s.c
    def setp(s, v):
        s.n = v >> 7 & 1; s.v = v >> 6 & 1; s.m = v >> 5 & 1; s.ix = v >> 4 & 1; s.z = v >> 1 & 1; s.c = v & 1
        if s.ix: s.x &= 255; s.y &= 255
    def call(s, addr, limit=200000):
        """addr から，RTL で戻るまで動かす"""
        s.push(0xFF, 1); s.push(0xFFFE, 2); pc = addr; rom = s.rom; base = s.sp + 3
        for _ in range(limit):
            if pc & 0xFFFFFF == 0xFFFFFF: return True
            h = s.hooks.get(0xC00000 | pc)
            if h is not None:      # 呼ばれた所：戻り先の後ろに並んだ引数は h が n バイト読む
                ret = s.ram[s.sp + 1] | s.ram[s.sp + 2] << 8 | s.ram[s.sp + 3] << 16; n = h(s, ret + 1)
                if n is not None: s.sp += 3; pc = ret & 0xFF0000 | ret + 1 + (n or 0) & 0xFFFF; continue
            if (pc >> 16 & 0x7E) == 0x7E and pc >> 16 < 0x80: raise Stop("RAM 上の手順 %06X" % pc)
            o = pc & 0x3FFFFF; op = rom[o]; nm = OPS[2 * op]; md = OPS[2 * op + 1]; ln = (1 if s.m else 2) if md == "I" else (1 if s.ix else 2) if md == "X" else LEN[md]; v = int.from_bytes(rom[o + 1:o + 1 + ln], "little"); pb = pc & 0xFF0000; nx = pb | pc + 1 + ln & 0xFFFF; w = 1 if s.m else 2
            if md == "r":
                t = {"bpl": not s.n, "bmi": s.n, "bvc": not s.v, "bvs": s.v, "bcc": not s.c, "bcs": s.c, "bne": not s.z, "beq": s.z, "bra": 1}[nm]; pc = pb | nx + (v - 256 if v > 127 else v) & 0xFFFF if t else nx; continue
            ea = None; f = getattr(s, "o_" + nm, None); db = s.db << 16
            if md == "D": ea = s.d + v & 0xFFFF
            elif md == "Dx": ea = s.d + v + s.x & 0xFFFF
            elif md == "Dy": ea = s.d + v + s.y & 0xFFFF
            elif md == "A": ea = db | v
            elif md == "Ax": ea = (db | v) + s.x
            elif md == "Ay": ea = (db | v) + s.y
            elif md == "L": ea = v
            elif md == "Lx": ea = v + s.x
            elif md == "S": ea = s.sp + v & 0xFFFF
            elif md == "(": ea = db | s.r16(s.d + v)
            elif md == ")y": ea = (db | s.r16(s.d + v)) + s.y
            elif md == "(x": ea = db | s.r16(s.d + v + s.x)
            elif md == "Sy": ea = (db | s.r16(s.sp + v)) + s.y
            elif md in ("[", "]y"): q = s.d + v; ea = s.r16(q) | s.rd(q + 2) << 16; ea += s.y if md == "]y" else 0
            if nm in ("lda", "ora", "and", "eor", "adc", "sbc", "cmp", "ldx", "ldy", "cpx", "cpy", "bit"):
                xw = (1 if s.ix else 2) if nm in ("ldx", "ldy", "cpx", "cpy") else w; val = v if md in "IX" else s.rd(ea) if xw == 1 else s.rd(ea) | s.rd(ea + 1) << 8; M = 0xFF if xw == 1 else 0xFFFF; H = M + 1 >> 1; A = s.a & M
                if nm == "lda": r = val; s.a = val if w == 2 else s.a & 0xFF00 | val
                elif nm == "ldx": r = s.x = val
                elif nm == "ldy": r = s.y = val
                elif nm in ("cmp", "cpx", "cpy"): q = A if nm == "cmp" else s.x if nm == "cpx" else s.y; r = q - val & M; s.c = int(q >= val)
                elif nm == "bit":
                    s.z = int(not A & val)
                    if md != "I": s.n = int(bool(val & H)); s.v = int(bool(val & H >> 1))
                    pc = nx; continue
                elif nm in ("adc", "sbc"):
                    b = val if nm == "adc" else val ^ M; t = A + b + s.c; r = t & M; s.v = int(bool(~(A ^ b) & (A ^ r) & H)); s.c = int(t > M); s.a = r if w == 2 else s.a & 0xFF00 | r
                else: r = A | val if nm == "ora" else A & val if nm == "and" else A ^ val; s.a = r if w == 2 else s.a & 0xFF00 | r
                s.z = int(r == 0); s.n = int(bool(r & H))
            elif nm in ("sta", "stx", "sty", "stz"):
                xw = (1 if s.ix else 2) if nm in ("stx", "sty") else w; val = {"sta": s.a, "stx": s.x, "sty": s.y, "stz": 0}[nm]
                s.wr(ea, val)
                if xw == 2: s.wr(ea + 1, val >> 8)
            elif nm in ("asl", "lsr", "rol", "ror", "inc", "dec", "tsb", "trb"):
                M = 0xFF if w == 1 else 0xFFFF; H = M + 1 >> 1; val = s.a & M if md == "." else s.rd(ea) if w == 1 else s.r16(ea)
                if nm in ("tsb", "trb"): s.z = int(not val & s.a & M); r = val | s.a & M if nm == "tsb" else val & ~s.a & M
                else:
                    if nm == "asl": r = val << 1 & M; s.c = int(bool(val & H))
                    elif nm == "lsr": r = val >> 1; s.c = val & 1
                    elif nm == "rol": r = (val << 1 | s.c) & M; s.c = int(bool(val & H))
                    elif nm == "ror": r = val >> 1 | (H if s.c else 0); s.c = val & 1
                    else: r = val + (1 if nm == "inc" else -1) & M
                    s.z = int(r == 0); s.n = int(bool(r & H))
                if md == ".": s.a = r if w == 2 else s.a & 0xFF00 | r
                else:
                    s.wr(ea, r)
                    if w == 2: s.wr(ea + 1, r >> 8)
            elif nm in ("jsl", "jsr", "jmp", "jml", "brl", "rtl", "rts"):
                if nm == "jsl": s.push(nx - 1 & 0xFFFFFF, 3); nx = v
                elif nm == "jsr": s.push(nx - 1 & 0xFFFF, 2); nx = pb | (v if md == "A" else s.r16(pb | v + s.x & 0xFFFF))
                elif nm == "jml": nx = v if md == "L" else s.r16(v) | s.rd(v + 2) << 16
                elif nm == "jmp": nx = pb | (v if md == "A" else s.r16(v) if md == "(A" else s.r16(pb | v + s.x & 0xFFFF))
                elif nm == "brl": nx = pb | nx + v & 0xFFFF
                elif nm == "rtl": nx = s.pull(3); nx = nx & 0xFF0000 | nx + 1 & 0xFFFF
                else: nx = pb | s.pull(2) + 1 & 0xFFFF
            elif nm in ("pha", "phx", "phy", "phb", "phk", "phd", "php", "pea", "pei", "per"):
                xw = 1 if s.ix else 2
                if nm == "pha": s.push(s.a, w)
                elif nm == "phx": s.push(s.x, xw)
                elif nm == "phy": s.push(s.y, xw)
                elif nm == "phb": s.push(s.db)
                elif nm == "phk": s.push(pc >> 16)
                elif nm == "phd": s.push(s.d, 2)
                elif nm == "php": s.push(s.p())
                elif nm == "pea": s.push(v, 2)
                elif nm == "per": s.push(nx + v & 0xFFFF, 2)
                else: s.push(s.r16(s.d + v), 2)
            elif nm in ("pla", "plx", "ply"):
                q = w if nm == "pla" else 1 if s.ix else 2; r = s.pull(q); s.z = int(r == 0); s.n = r >> 8 * q - 1
                if nm == "pla": s.a = r if w == 2 else s.a & 0xFF00 | r
                elif nm == "plx": s.x = r
                else: s.y = r
            elif nm == "plb": s.db = s.pull()
            elif nm == "pld": s.d = s.pull(2)
            elif nm == "plp": s.setp(s.pull())
            elif nm in ("tax", "tay", "txa", "tya", "txy", "tyx", "inx", "iny", "dex", "dey", "tcs", "tsc", "tcd", "tdc", "txs", "tsx"):
                X = 0xFF if s.ix else 0xFFFF; M = X
                if nm == "tax": r = s.x = s.a & X
                elif nm == "tay": r = s.y = s.a & X
                elif nm == "txy": r = s.y = s.x
                elif nm == "tyx": r = s.x = s.y
                elif nm == "inx": r = s.x = s.x + 1 & X
                elif nm == "iny": r = s.y = s.y + 1 & X
                elif nm == "dex": r = s.x = s.x - 1 & X
                elif nm == "dey": r = s.y = s.y - 1 & X
                elif nm in ("txa", "tya"):
                    M = 0xFF if s.m else 0xFFFF; r = (s.x if nm == "txa" else s.y) & M; s.a = r if not s.m else s.a & 0xFF00 | r
                elif nm == "tcs": s.sp = s.a; pc = nx; continue
                elif nm == "txs": s.sp = s.x; pc = nx; continue
                elif nm == "tsc": r = s.a = s.sp; M = 0xFFFF
                elif nm == "tsx": r = s.x = s.sp & X
                elif nm == "tcd": r = s.d = s.a; M = 0xFFFF
                else: r = s.a = s.d; M = 0xFFFF
                s.z = int(r == 0); s.n = int(bool(r & M + 1 >> 1))
            elif nm == "rep": s.setp(s.p() & ~v)
            elif nm == "sep": s.setp(s.p() | v)
            elif nm == "xba": s.a = (s.a & 255) << 8 | s.a >> 8; s.z = int(not s.a & 255); s.n = s.a >> 7 & 1
            elif nm == "clc": s.c = 0
            elif nm == "sec": s.c = 1
            elif nm == "clv": s.v = 0
            elif nm in ("mvn", "mvp"):
                s.db = v & 255; k = 1 if nm == "mvn" else -1
                while True:
                    s.wr((v & 255) << 16 | s.y, s.rd((v >> 8) << 16 | s.x)); s.x = s.x + k & 0xFFFF; s.y = s.y + k & 0xFFFF; s.a = s.a - 1 & 0xFFFF
                    if s.a == 0xFFFF: break
            elif nm in ("sei", "cli", "cld", "sed", "nop", "wdm"): pass
            elif nm == "brk": nx = pb | pc + 3 & 0xFFFF      # せりふを出す命令（後ろの 2 バイトが番号）
            else: raise Stop("%s %06X" % (nm, pc))
            pc = nx
        raise Stop("長すぎる")
