/* ゲーム自身の手順を，メモリの写しの上で動かす小さな 65816（スーパーファミコンの CPU）．本物のゲームには何も書かない．
 *   var m = new CPU(本体RAM 128KB の写し, ROM の読み方(bank, 番地)→カートリッジの頁の番地);
 *   m.page(頁の番地, 32KB のバイト列) … 読んだ ROM の頁を足す．足りない頁に当たると {miss: 番地} を投げるので，DS.read で足してやり直す
 *   m.call(24ビットの番地, {a, x, y, db, d, p, long}, 最大の手数) … サブルーチンを1つ，戻るまで動かす */
window.CPU = (function () {
  "use strict";
  var M = ("sib6 xin3 # sr4 # dp d2 dl imp im imp imp ab ab ab lo|re iy iz sy dp dx dx ly imp ay imp imp ab ax ax lx|" +
    "ab xin3 lo sr dp dp dp dl imp im imp imp ab ab ab lo|re iy iz sy dx dx dx ly imp ay imp imp ax ax ax lx|" +
    "imp xin3 im8 sr bm dp dp dl imp im imp imp ab ab ab lo|re iy iz sy bm dx dx ly imp ay imp imp lo ax ax lx|" +
    "imp xin3 rl sr dp dp dp dl imp im imp imp ai ab ab lo|re iy iz sy dx dx dx ly imp ay imp imp aix ax ax lx|" +
    "re xin3 rl sr dp dp dp dl imp im imp imp ab ab ab lo|re iy iz sy dx dx dy ly imp ay imp imp ab ax ax lx|" +
    "ix xin3 ix sr dp dp dp dl imp im imp imp ab ab ab lo|re iy iz sy dx dx dy ly imp ay imp imp ax ax ay lx|" +
    "ix xin3 im8 sr dp dp dp dl imp im imp imp ab ab ab lo|re iy iz sy pei dx dx ly imp ay imp imp al ax ax lx|" +
    "ix xin3 im8 sr dp dp dp dl imp im imp imp ab ab ab lo|re iy iz sy ab dx dx ly imp ay imp imp aix ax ax lx").replace(/sib6/, "im8").replace(/xin3/g, "xi").replace("# sr4 # dp d2 dl", "im8 sr dp dp dp dl").split(/[ |]/);
  var O = ("brk ora cop ora tsb ora asl ora php ora aslA phd tsb ora asl ora|bpl ora ora ora trb ora asl ora clc ora incA tcs trb ora asl ora|" +
    "jsr and jsl and bit and rol and plp and rolA pld bit and rol and|bmi and and and bit and rol and sec and decA tsc bit and rol and|" +
    "rti eor wdm eor mvp eor lsr eor pha eor lsrA phk jmp eor lsr eor|bvc eor eor eor mvn eor lsr eor cli eor phy tcd jmp eor lsr eor|" +
    "rts adc per adc stz adc ror adc pla adc rorA rtl jmp adc ror adc|bvs adc adc adc stz adc ror adc sei adc ply tdc jmp adc ror adc|" +
    "bra sta brl sta sty sta stx sta dey bit txa phb sty sta stx sta|bcc sta sta sta sty sta stx sta tya sta txs txy stz sta stz sta|" +
    "ldy lda ldx lda ldy lda ldx lda tay lda tax plb ldy lda ldx lda|bcs lda lda lda ldy lda ldx lda clv lda tsx tyx ldy lda ldx lda|" +
    "cpy cmp rep cmp cpy cmp dec cmp iny cmp dex wai cpy cmp dec cmp|bne cmp cmp cmp pei cmp dec cmp cld cmp phx stp jml cmp dec cmp|" +
    "cpx sbc sep sbc cpx sbc inc sbc inx sbc nop xba cpx sbc inc sbc|beq sbc sbc sbc pea sbc inc sbc sed sbc plx xce jsr sbc inc sbc").split(/[ |]/);
  var XREG = { ldx: 1, ldy: 1, cpx: 1, cpy: 1, stx: 1, sty: 1 };
  function C(ram, map) { this.ram = ram; this.map = map; this.pages = {}; this.a = this.x = this.y = this.d = 0; this.s = 0x1FF; this.db = 0; this.pb = 0; this.pc = 0; this.n = this.v = this.z = this.c = this.i = this.dd = 0; this.m8 = this.x8 = 1; this.mul = [0, 0, 0]; }
  var P = C.prototype;
  P.page = function (k, b) { this.pages[k] = b; };
  P.rd = function (a) {
    var b = a >> 16 & 255, o = a & 0xFFFF; if (b === 0x7E || b === 0x7F) return this.ram[(b & 1) << 16 | o]; if ((b & 0x7F) < 0x40 && o < 0x2000) return this.ram[o];
    if ((b & 0x7F) < 0x40 && o < 0x6000) return o === 0x4216 ? this.mul[2] & 255 : o === 0x4217 ? this.mul[2] >> 8 : o === 0x4214 ? this.q & 255 : o === 0x4215 ? this.q >> 8 : 0;
    var r = this.map(b, o); if (r < 0) return 0; var k = r & ~0x7FFF, g = this.pages[k]; if (!g) throw { miss: k }; return g[r & 0x7FFF];
  };
  P.wr = function (a, v) {
    var b = a >> 16 & 255, o = a & 0xFFFF; v &= 255; if (b === 0x7E || b === 0x7F) { this.ram[(b & 1) << 16 | o] = v; return; } if ((b & 0x7F) >= 0x40) return; if (o < 0x2000) { this.ram[o] = v; return; }
    if (o === 0x4202) this.mul[0] = v; else if (o === 0x4203) this.mul[2] = this.mul[0] * v; else if (o === 0x4204) this.dv = (this.dv || 0) & 0xFF00 | v; else if (o === 0x4205) this.dv = (this.dv || 0) & 255 | v << 8; else if (o === 0x4206) { this.q = v ? this.dv / v | 0 : 0xFFFF; this.mul[2] = v ? this.dv % v : this.dv; }
  };
  P.r16 = function (a) { return this.rd(a) | this.rd(a + 1) << 8; };
  P.r24 = function (a) { return this.r16(a) | this.rd(a + 2) << 16; };
  P.f = function () { var v = this.rd(this.pb << 16 | this.pc); this.pc = this.pc + 1 & 0xFFFF; return v; };
  P.f16 = function () { var v = this.f(); return v | this.f() << 8; };
  P.push = function (v) { this.ram[this.s] = v & 255; this.s = this.s - 1 & 0xFFFF; }; P.pop = function () { this.s = this.s + 1 & 0xFFFF; return this.ram[this.s]; };
  P.push2 = function (v) { this.push(v >> 8); this.push(v); }; P.pop2 = function () { var v = this.pop(); return v | this.pop() << 8; };
  P.getp = function () { return this.n << 7 | this.v << 6 | this.m8 << 5 | this.x8 << 4 | this.dd << 3 | this.i << 2 | this.z << 1 | this.c; };
  P.setp = function (p) { this.n = p >> 7 & 1; this.v = p >> 6 & 1; this.m8 = p >> 5 & 1; this.x8 = p >> 4 & 1; this.dd = p >> 3 & 1; this.i = p >> 2 & 1; this.z = p >> 1 & 1; this.c = p & 1; if (this.x8) { this.x &= 255; this.y &= 255; } };
  P.nz = function (v, w8) { this.n = v >> (w8 ? 7 : 15) & 1; this.z = v & (w8 ? 255 : 0xFFFF) ? 0 : 1; };
  P.setA = function (v) { if (this.m8) { this.a = this.a & 0xFF00 | v & 255; this.nz(v & 255, 1); } else { this.a = v & 0xFFFF; this.nz(this.a, 0); } };
  P.ea = function (m) {      // 24 ビットの番地
    var D = this.d, B = this.db << 16, t, q;
    switch (m) {
      case "dp": return D + this.f() & 0xFFFF; case "dx": return D + this.f() + this.x & 0xFFFF; case "dy": return D + this.f() + this.y & 0xFFFF;
      case "iz": return B | this.r16(D + this.f() & 0xFFFF); case "iy": return (B | this.r16(D + this.f() & 0xFFFF)) + this.y & 0xFFFFFF; case "xi": return B | this.r16(D + this.f() + this.x & 0xFFFF);
      case "dl": return this.r24(D + this.f() & 0xFFFF); case "ly": return this.r24(D + this.f() & 0xFFFF) + this.y & 0xFFFFFF;
      case "ab": return B | this.f16(); case "ax": return (B | this.f16()) + this.x & 0xFFFFFF; case "ay": return (B | this.f16()) + this.y & 0xFFFFFF;
      case "lo": t = this.f16(); return t | this.f() << 16; case "lx": t = this.f16(); q = this.f(); return (t | q << 16) + this.x & 0xFFFFFF;
      case "sr": return this.s + this.f() & 0xFFFF; case "sy": return (B | this.r16(this.s + this.f() & 0xFFFF)) + this.y & 0xFFFFFF;
    } throw new Error("mode " + m);
  };
  P.adc = function (v, sub) {
    var w = this.m8 ? 255 : 0xFFFF, h = this.m8 ? 0x80 : 0x8000, a = this.a & w, r, i, n = this.m8 ? 2 : 4; if (sub) v = ~v & w;
    if (!this.dd) { r = a + v + this.c; this.v = ~(a ^ v) & (a ^ r) & h ? 1 : 0; this.c = r > w ? 1 : 0; this.setA(r & w); return; }
    var c = this.c, out = 0; for (i = 0; i < n; i++) { var x = (a >> i * 4 & 15) + (v >> i * 4 & 15) + c; if (sub) { c = x > 15 ? 1 : 0; if (!c) x -= 6; } else { c = 0; if (x > 9) { x += 6; c = 1; } } out |= (x & 15) << i * 4; } this.c = c; this.setA(out);
  };
  P.cmp = function (r, v, w8) { var w = w8 ? 255 : 0xFFFF; r &= w; this.c = r >= v ? 1 : 0; this.nz(r - v & w, w8); };
  P.rmw = function (op, v, w8) {
    var w = w8 ? 255 : 0xFFFF, t = w8 ? 7 : 15, c = this.c;
    if (op === "asl") { this.c = v >> t & 1; v = v << 1 & w; } else if (op === "lsr") { this.c = v & 1; v >>= 1; } else if (op === "rol") { this.c = v >> t & 1; v = (v << 1 | c) & w; } else if (op === "ror") { this.c = v & 1; v = v >> 1 | c << t; } else if (op === "inc") v = v + 1 & w; else if (op === "dec") v = v - 1 & w;
    this.nz(v, w8); return v;
  };
  P.step = function () {
    var at = this.pc, c = this.f(), op = O[c], m = M[c], a, v, w8, t, x8 = this.x8, m8 = this.m8;
    switch (op) {
      case "ora": case "and": case "eor": case "adc": case "sbc": case "cmp": case "lda": case "bit":
        if (m === "im") v = m8 ? this.f() : this.f16(); else { a = this.ea(m); v = m8 ? this.rd(a) : this.r16(a); }
        if (op === "ora") this.setA(this.a | v); else if (op === "and") this.setA(m8 ? this.a & v & 255 : this.a & v); else if (op === "eor") this.setA(this.a ^ v); else if (op === "lda") this.setA(v); else if (op === "adc") this.adc(v); else if (op === "sbc") this.adc(v, 1); else if (op === "cmp") this.cmp(this.a, v, m8);
        else { this.z = this.a & v & (m8 ? 255 : 0xFFFF) ? 0 : 1; if (m !== "im") { this.n = v >> (m8 ? 7 : 15) & 1; this.v = v >> (m8 ? 6 : 14) & 1; } } return;
      case "ldx": case "ldy": case "cpx": case "cpy": if (m === "imp" || m === "im8" || m === "ix" ) v = x8 ? this.f() : this.f16(); else { a = this.ea(m); v = x8 ? this.rd(a) : this.r16(a); }
        if (op === "ldx") { this.x = v; this.nz(v, x8); } else if (op === "ldy") { this.y = v; this.nz(v, x8); } else this.cmp(op === "cpx" ? this.x : this.y, v, x8); return;
      case "sta": case "stz": a = this.ea(m); v = op === "sta" ? this.a : 0; this.wr(a, v); if (!m8) this.wr(a + 1, v >> 8); return;
      case "stx": case "sty": a = this.ea(m); v = op === "stx" ? this.x : this.y; this.wr(a, v); if (!x8) this.wr(a + 1, v >> 8); return;
      case "asl": case "lsr": case "rol": case "ror": case "inc": case "dec": a = this.ea(m); v = this.rmw(op, m8 ? this.rd(a) : this.r16(a), m8); this.wr(a, v); if (!m8) this.wr(a + 1, v >> 8); return;
      case "aslA": case "lsrA": case "rolA": case "rorA": case "incA": case "decA": v = this.rmw(op.slice(0, 3), this.a & (m8 ? 255 : 0xFFFF), m8); this.setA(v); return;
      case "tsb": case "trb": a = this.ea(m); v = m8 ? this.rd(a) : this.r16(a); t = this.a & (m8 ? 255 : 0xFFFF); this.z = v & t ? 0 : 1; v = op === "tsb" ? v | t : v & ~t; this.wr(a, v); if (!m8) this.wr(a + 1, v >> 8); return;
      case "bpl": case "bmi": case "bvc": case "bvs": case "bcc": case "bcs": case "bne": case "beq": case "bra": t = this.f(); if (t > 127) t -= 256; if (op === "bra" || op === "bpl" && !this.n || op === "bmi" && this.n || op === "bvc" && !this.v || op === "bvs" && this.v || op === "bcc" && !this.c || op === "bcs" && this.c || op === "bne" && !this.z || op === "beq" && this.z) this.pc = this.pc + t & 0xFFFF; return;
      case "brl": t = this.f16(); this.pc = this.pc + t & 0xFFFF; return; case "per": t = this.f16(); this.push2(this.pc + t & 0xFFFF); return; case "pea": this.push2(this.f16()); return; case "pei": this.push2(this.r16(this.d + this.f() & 0xFFFF)); return;
      case "jmp": if (c === 0x4C) this.pc = this.f16(); else if (c === 0x5C) { t = this.f16(); this.pb = this.f(); this.pc = t; } else if (c === 0x6C) this.pc = this.r16(this.f16()); else this.pc = this.r16(this.pb << 16 | this.f16() + this.x & 0xFFFF); return;
      case "jml": t = this.r24(this.f16()); this.pc = t & 0xFFFF; this.pb = t >> 16; return;
      case "jsr": t = this.f16(); this.push2(this.pc - 1); this.pc = c === 0x20 ? t : this.r16(this.pb << 16 | t + this.x & 0xFFFF); return;
      case "jsl": t = this.f16(); v = this.f(); this.push(this.pb); this.push2(this.pc - 1); this.pc = t; this.pb = v; return;
      case "rts": this.pc = this.pop2() + 1 & 0xFFFF; return; case "rtl": this.pc = this.pop2() + 1 & 0xFFFF; this.pb = this.pop(); return; case "rti": this.setp(this.pop()); this.pc = this.pop2(); this.pb = this.pop(); return;
      case "php": this.push(this.getp()); return; case "plp": this.setp(this.pop()); return; case "pha": if (m8) this.push(this.a); else this.push2(this.a); return; case "pla": this.setA(m8 ? this.pop() : this.pop2()); return;
      case "phx": if (x8) this.push(this.x); else this.push2(this.x); return; case "phy": if (x8) this.push(this.y); else this.push2(this.y); return; case "plx": this.x = x8 ? this.pop() : this.pop2(); this.nz(this.x, x8); return; case "ply": this.y = x8 ? this.pop() : this.pop2(); this.nz(this.y, x8); return;
      case "phb": this.push(this.db); return; case "plb": this.db = this.pop(); this.nz(this.db, 1); return; case "phk": this.push(this.pb); return; case "phd": this.push2(this.d); return; case "pld": this.d = this.pop2(); this.nz(this.d, 0); return;
      case "clc": this.c = 0; return; case "sec": this.c = 1; return; case "cli": this.i = 0; return; case "sei": this.i = 1; return; case "clv": this.v = 0; return; case "cld": this.dd = 0; return; case "sed": this.dd = 1; return;
      case "rep": this.setp(this.getp() & ~this.f()); return; case "sep": this.setp(this.getp() | this.f()); return; case "xce": t = this.c; this.c = 0; return;
      case "tax": this.x = x8 ? this.a & 255 : this.a; this.nz(this.x, x8); return; case "tay": this.y = x8 ? this.a & 255 : this.a; this.nz(this.y, x8); return; case "txa": this.setA(this.x); return; case "tya": this.setA(this.y); return; case "txy": this.y = this.x; this.nz(this.y, x8); return; case "tyx": this.x = this.y; this.nz(this.x, x8); return;
      case "txs": this.s = this.x; return; case "tsx": this.x = x8 ? this.s & 255 : this.s; this.nz(this.x, x8); return; case "tcs": this.s = this.a; return; case "tsc": this.a = this.s; this.nz(this.a, 0); return; case "tcd": this.d = this.a; this.nz(this.d, 0); return; case "tdc": this.a = this.d; this.nz(this.a, 0); return;
      case "xba": this.a = (this.a << 8 | this.a >> 8) & 0xFFFF; this.nz(this.a & 255, 1); return;
      case "inx": case "iny": case "dex": case "dey": v = (op[2] === "x" ? this.x : this.y) + (op[0] === "i" ? 1 : -1) & (x8 ? 255 : 0xFFFF); if (op[2] === "x") this.x = v; else this.y = v; this.nz(v, x8); return;
      case "mvn": case "mvp": t = this.f(); v = this.f(); this.wr(t << 16 | this.y, this.rd(v << 16 | this.x)); a = op === "mvn" ? 1 : -1; this.x = this.x + a & (x8 ? 255 : 0xFFFF); this.y = this.y + a & (x8 ? 255 : 0xFFFF); this.a = this.a - 1 & 0xFFFF; this.db = t; if (this.a !== 0xFFFF) this.pc = at; return;
      case "nop": return; case "wdm": this.f(); return;
    }
    throw new Error("命令 " + op + " " + (this.pb << 16 | at).toString(16));
  };
  P.call = function (addr, o, max) {
    o = o || {}; this.pb = addr >> 16; this.pc = addr & 0xFFFF; this.a = o.a || 0; this.x = o.x || 0; this.y = o.y || 0; this.d = o.d || 0; this.db = o.db === undefined ? this.pb : o.db; this.s = o.s || 0x1F0; this.setp(o.p === undefined ? 0x30 : o.p);
    if (o.long) this.push(0xFF); this.push2(0xFFFE); var pb = o.long ? 0xFF : this.pb, s0 = this.s + (o.long ? 3 : 2); max = max || 2e6; for (var i = 0; i < max; i++) { if (this.pc === 0xFFFF && this.pb === pb && this.s >= s0) return i; this.step(); } throw new Error("終わらない " + (this.pb << 16 | this.pc).toString(16));
  };
  C.dis = function (c) { return [O[c], M[c]]; };
  return C;
})();
