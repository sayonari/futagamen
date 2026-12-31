/* 調べもの用の小さなゲームボーイ．絵と音は出さず，CPU・割り込み・画面の走査だけを大まかにまねる．
 * SameBoy の途中保存（BESS）を読み込んで続きを走らせ，「この番地に書いた／読んだ命令はどこか」を記録する． */
#include <stdint.h>
#include <string.h>
#include <stdlib.h>
typedef uint8_t u8; typedef uint16_t u16; typedef uint32_t u32;
static u8 *rom; static u32 romsz; static u8 wram[0x8000], vram[0x4000], xram[0x20000], oam[0x100], hi[0x100], pal[128]; static int mbc, cgb; static u32 xsz;
static u32 rb = 1, xb = 0; static u8 m1mode;
static u16 PC, SP; static u8 A, B_, C_, D_, E_, H_, L_; static int Z, N, H, CY; static int ime, halt, ei_delay; static u32 cyc, lcd; static u8 pad;
typedef struct { u32 pc; u32 addr; u8 v; u8 w; u16 sp; } Log; static Log *lg; static u32 lgmax, lgn;
static u32 wlo = 1, whi = 0, rlo = 1, rhi = 0; static u32 curpc; static u8 *rommap; static int maptrace; static u32 bp = 0xFFFFFFFF; static int hit;
static u32 *hist; static u32 histn, histmax;
static inline u32 bankof(u16 a) { return a < 0x4000 ? a : a < 0x8000 ? (rb << 16 | a) : a >= 0xD000 && a < 0xE000 ? ((u32)(hi[0x70] & 7 ? hi[0x70] & 7 : 1) << 16 | a) : a >= 0x8000 && a < 0xA000 ? ((u32)(hi[0x4F] & 1) << 16 | a) : a >= 0xA000 && a < 0xC000 ? (xb << 16 | a) : a; }
static void logit(u16 a, u8 v, int w) { u32 f = bankof(a); if (w ? (f >= wlo && f <= whi) : (f >= rlo && f <= rhi)) if (lgn < lgmax) { lg[lgn].pc = curpc; lg[lgn].addr = f; lg[lgn].v = v; lg[lgn].w = w; lg[lgn].sp = SP; lgn++; } }
static u8 raw(u16 a) {
  if (a < 0x4000) return rom[a]; if (a < 0x8000) return rom[((rb * 0x4000) + (a - 0x4000)) % romsz];
  if (a < 0xA000) return vram[(cgb && (hi[0x4F] & 1) ? 0x2000 : 0) + a - 0x8000]; if (a < 0xC000) return xsz ? xram[(xb * 0x2000 + a - 0xA000) % xsz] : 0xFF;
  if (a >= 0xE000 && a < 0xFE00) a -= 0x2000; if (a < 0xD000) return wram[a - 0xC000]; if (a < 0xE000) { int b = cgb ? hi[0x70] & 7 : 1; if (!b) b = 1; return wram[b * 0x1000 + a - 0xD000]; }
  if (a < 0xFF00) return oam[a & 0xFF];
  switch (a & 0xFF) {
    case 0x00: { u8 s = hi[0] & 0x30, r = 15; if (!(s & 0x10)) r &= ~(pad & 15); if (!(s & 0x20)) r &= ~(pad >> 4); return 0xC0 | s | r; }
    case 0x04: return cyc >> 8; case 0x41: { int m = lcd % 456, y = lcd / 456; u8 md = !(hi[0x40] & 0x80) ? 0 : y >= 144 ? 1 : m < 80 ? 2 : m < 252 ? 3 : 0; return 0x80 | (hi[0x41] & 0x78) | (hi[0x45] == y ? 4 : 0) | md; }
    case 0x44: return hi[0x40] & 0x80 ? lcd / 456 : 0; case 0x55: return 0xFF; case 0x69: return pal[hi[0x68] & 63]; case 0x6B: return pal[64 + (hi[0x6A] & 63)]; case 0x4D: return hi[0x4D] & 0x80; }
  return hi[a & 0xFF];
}
static u8 rd(u16 a) { u8 v = raw(a); if (maptrace && a < 0x8000) rommap[(a < 0x4000 ? a : (rb * 0x4000 + a - 0x4000)) % romsz] |= 2; if (rlo <= rhi) logit(a, v, 0); return v; }
static void wr(u16 a, u8 v) {
  if (wlo <= whi) logit(a, v, 1);
  if (a < 0x8000) {
    if (mbc == 5) { if (a >= 0x2000 && a < 0x3000) rb = (rb & 0x100) | v; else if (a >= 0x3000 && a < 0x4000) rb = (rb & 0xFF) | (v & 1) << 8; else if (a >= 0x4000 && a < 0x6000) xb = v & 0x0F; }
    else if (mbc == 1) { if (a >= 0x2000 && a < 0x4000) { rb = (rb & 0x60) | (v & 31 ? v & 31 : 1); } else if (a >= 0x4000 && a < 0x6000) { if (romsz > 0x80000) rb = (rb & 31) | (v & 3) << 5; else xb = v & 3; } }
    else if (mbc == 3) { if (a >= 0x2000 && a < 0x4000) rb = v & 127 ? v & 127 : 1; else if (a >= 0x4000 && a < 0x6000) xb = v & 3; }
    return; }
  if (a < 0xA000) { vram[(cgb && (hi[0x4F] & 1) ? 0x2000 : 0) + a - 0x8000] = v; return; } if (a < 0xC000) { if (xsz) xram[(xb * 0x2000 + a - 0xA000) % xsz] = v; return; }
  if (a >= 0xE000 && a < 0xFE00) a -= 0x2000; if (a < 0xD000) { wram[a - 0xC000] = v; return; } if (a < 0xE000) { int b = cgb ? hi[0x70] & 7 : 1; if (!b) b = 1; wram[b * 0x1000 + a - 0xD000] = v; return; }
  if (a < 0xFF00) { oam[a & 0xFF] = v; return; } u8 r = a & 0xFF;
  if (r == 0x46) { for (int i = 0; i < 160; i++) oam[i] = raw((v << 8) + i); hi[r] = v; return; }
  if (r == 0x55 && cgb) { u16 s = (hi[0x51] << 8 | hi[0x52]) & 0xFFF0, d = 0x8000 | ((hi[0x53] << 8 | hi[0x54]) & 0x1FF0); int n = ((v & 127) + 1) * 16; for (int i = 0; i < n; i++) { u8 q = rd(s + i); if (wlo <= whi) logit(d + i, q, 1); vram[(hi[0x4F] & 1 ? 0x2000 : 0) + ((d + i) & 0x1FFF)] = q; } s += n; d += n; hi[0x51] = s >> 8; hi[0x52] = s; hi[0x53] = d >> 8; hi[0x54] = d; return; }
  if (r == 0x69) { pal[hi[0x68] & 63] = v; if (hi[0x68] & 128) hi[0x68] = 128 | ((hi[0x68] + 1) & 63); return; } if (r == 0x6B) { pal[64 + (hi[0x6A] & 63)] = v; if (hi[0x6A] & 128) hi[0x6A] = 128 | ((hi[0x6A] + 1) & 63); return; }
  if (r == 0x4D) { hi[r] = (hi[r] & 0x80) | (v & 1); return; } if (r == 0x40 && !(v & 0x80)) lcd = 0; hi[r] = v;
}
static u16 w16(u16 a) { return rd(a) | rd(a + 1) << 8; }
static u8 im(void) { u16 a = PC++; if (maptrace && a < 0x8000) rommap[(a < 0x4000 ? a : (rb * 0x4000 + a - 0x4000)) % romsz] |= 1; return raw(a); }
static u16 im16(void) { u16 v = im(); return v | im() << 8; }
static void push(u16 v) { wr(--SP, v >> 8); wr(--SP, v); } static u16 pop(void) { u16 v = rd(SP++); return v | rd(SP++) << 8; }
#define HL ((u16)(H_ << 8 | L_))
#define BC ((u16)(B_ << 8 | C_))
#define DE ((u16)(D_ << 8 | E_))
static void sHL(u16 v) { H_ = v >> 8; L_ = v; }
static u8 g8(int i) { switch (i) { case 0: return B_; case 1: return C_; case 2: return D_; case 3: return E_; case 4: return H_; case 5: return L_; case 6: return rd(HL); } return A; }
static void s8(int i, u8 v) { switch (i) { case 0: B_ = v; break; case 1: C_ = v; break; case 2: D_ = v; break; case 3: E_ = v; break; case 4: H_ = v; break; case 5: L_ = v; break; case 6: wr(HL, v); break; default: A = v; } }
static u8 F(void) { return Z << 7 | N << 6 | H << 5 | CY << 4; } static void sF(u8 f) { Z = f >> 7 & 1; N = f >> 6 & 1; H = f >> 5 & 1; CY = f >> 4 & 1; }
static void alu(int op, u8 v) { int r, c; switch (op) {
  case 0: case 1: c = op & CY; r = A + v + c; H = (A & 15) + (v & 15) + c > 15; CY = r > 255; A = r; Z = !A; N = 0; break;
  case 2: case 3: case 7: c = op == 3 ? CY : 0; r = A - v - c; H = (A & 15) - (v & 15) - c < 0; CY = r < 0; Z = !(r & 255); N = 1; if (op != 7) A = r; break;
  case 4: A &= v; Z = !A; N = 0; H = 1; CY = 0; break; case 5: A ^= v; Z = !A; N = H = CY = 0; break; case 6: A |= v; Z = !A; N = H = CY = 0; break; } }
static int cond(int k) { return k == 0 ? !Z : k == 1 ? Z : k == 2 ? !CY : CY; }
static u16 rp(int i) { return i == 0 ? BC : i == 1 ? DE : i == 2 ? HL : SP; } static void srp(int i, u16 v) { if (i == 0) { B_ = v >> 8; C_ = v; } else if (i == 1) { D_ = v >> 8; E_ = v; } else if (i == 2) sHL(v); else SP = v; }
static void addhl(u16 v) { u32 r = HL + v; H = (HL & 0xFFF) + (v & 0xFFF) > 0xFFF; CY = r > 0xFFFF; N = 0; sHL(r); }
static u32 tmr;
static void tick(int c) {
  if (hi[0x4D] & 0x80) c = (c + 1) / 2; cyc += c;
  if (hi[0x40] & 0x80) { u32 y0 = lcd / 456, m0 = lcd % 456; lcd = (lcd + c) % 70224; u32 y1 = lcd / 456, m1 = lcd % 456; if (y1 != y0) { if (y1 == 144) { hi[0x0F] |= 1; if (hi[0x41] & 16) hi[0x0F] |= 2; } if ((hi[0x41] & 64) && hi[0x45] == y1) hi[0x0F] |= 2; } if ((hi[0x41] & 8) && y1 < 144 && m0 < 252 && m1 >= 252) hi[0x0F] |= 2; }
  if (hi[7] & 4) { static const int P[4] = {1024, 16, 64, 256}; tmr += c; int p = P[hi[7] & 3]; while (tmr >= (u32)p) { tmr -= p; if (++hi[5] == 0) { hi[5] = hi[6]; hi[0x0F] |= 4; } } }
}
static void cb(void) { u8 o = im(); int r = o & 7, b = o >> 3 & 7; u8 v = g8(r); int c; switch (o >> 6) { case 1: Z = !(v >> b & 1); N = 0; H = 1; return; case 2: s8(r, v & ~(1 << b)); return; case 3: s8(r, v | 1 << b); return; }
  switch (b) { case 0: c = v >> 7; v = v << 1 | c; break; case 1: c = v & 1; v = v >> 1 | c << 7; break; case 2: c = v >> 7; v = v << 1 | CY; break; case 3: c = v & 1; v = v >> 1 | CY << 7; break; case 4: c = v >> 7; v <<= 1; break; case 5: c = v & 1; v = (v >> 1) | (v & 128); break; case 6: c = 0; v = v << 4 | v >> 4; break; default: c = v & 1; v >>= 1; }
  CY = c; Z = !v; N = H = 0; s8(r, v); }
static void step(void) {
  u8 pend = hi[0x0F] & hi[0xFF] & 31;
  if (pend) { halt = 0; if (ime) { ime = 0; for (int i = 0; i < 5; i++) if (pend >> i & 1) { hi[0x0F] &= ~(1 << i); push(PC); PC = 0x40 + i * 8; tick(20); break; } } }
  if (halt) { tick(4); return; } if (ei_delay) { ei_delay = 0; ime = 1; }
  curpc = PC < 0x4000 ? PC : PC < 0x8000 ? rb << 16 | PC : PC; if (curpc == bp) { hit = 1; return; }
  if (hist) { hist[histn++ % histmax] = curpc; } if (maptrace && PC < 0x8000) rommap[(PC < 0x4000 ? PC : rb * 0x4000 + PC - 0x4000) % romsz] |= 1;
  u8 o = im(); int x = o >> 6, y = o >> 3 & 7, z = o & 7, t = 4;
  if (o == 0x76) { halt = 1; } else if (x == 1) { s8(y, g8(z)); if (y == 6 || z == 6) t = 8; } else if (x == 2) { alu(y, g8(z)); if (z == 6) t = 8; }
  else if (x == 0) switch (z) {
    case 0: if (o == 0) break; if (o == 8) { u16 a = im16(); wr(a, SP); wr(a + 1, SP >> 8); t = 20; break; } if (o == 0x10) { im(); if (hi[0x4D] & 1) hi[0x4D] = (hi[0x4D] ^ 0x80) & 0x80; break; } { int8_t d = im(); t = 8; if (y == 3 || cond(y - 4)) { PC += d; t = 12; } } break;
    case 1: if (y & 1) { addhl(rp(y >> 1)); t = 8; } else { srp(y >> 1, im16()); t = 12; } break;
    case 2: { u16 a = y < 2 ? BC : y < 4 ? DE : HL; if (y & 1) A = rd(a); else wr(a, A); if (y > 5) sHL(HL - 1); else if (y > 3) sHL(HL + 1); t = 8; } break;
    case 3: srp(y >> 1, rp(y >> 1) + (y & 1 ? -1 : 1)); t = 8; break;
    case 4: { u8 v = g8(y) + 1; Z = !v; N = 0; H = !(v & 15); s8(y, v); } break; case 5: { u8 v = g8(y) - 1; Z = !v; N = 1; H = (v & 15) == 15; s8(y, v); } break;
    case 6: s8(y, im()); t = 8; break;
    default: switch (y) { int c; case 0: c = A >> 7; A = A << 1 | c; CY = c; Z = N = H = 0; break; case 1: c = A & 1; A = A >> 1 | c << 7; CY = c; Z = N = H = 0; break; case 2: c = A >> 7; A = A << 1 | CY; CY = c; Z = N = H = 0; break; case 3: c = A & 1; A = A >> 1 | CY << 7; CY = c; Z = N = H = 0; break;
      case 4: { int a = A; if (!N) { if (H || (a & 15) > 9) a += 6; if (CY || a > 0x9F) a += 0x60; } else { if (H) a = (a - 6) & 255; if (CY) a -= 0x60; } if (a & 0x100) CY = 1; A = a; Z = !A; H = 0; } break; case 5: A = ~A; N = H = 1; break; case 6: CY = 1; N = H = 0; break; default: CY = !CY; N = H = 0; } }
  else switch (z) {
    case 0: if (y < 4) { t = 8; if (cond(y)) { PC = pop(); t = 20; } } else if (y == 4) { wr(0xFF00 + im(), A); t = 12; } else if (y == 6) { A = rd(0xFF00 + im()); t = 12; } else { int8_t d = im(); u16 r = SP + d; H = (SP & 15) + (d & 15) > 15; CY = (SP & 255) + (u8)d > 255; Z = N = 0; if (y == 5) SP = r; else sHL(r); t = 12; } break;
    case 1: if (!(y & 1)) { u16 v = pop(); if (y == 6) { A = v >> 8; sF(v); } else srp(y >> 1, v); t = 12; } else if (y == 1) { PC = pop(); t = 16; } else if (y == 3) { PC = pop(); ime = 1; t = 16; } else if (y == 5) PC = HL; else SP = HL; break;
    case 2: if (y < 4) { u16 a = im16(); t = 12; if (cond(y)) { PC = a; t = 16; } } else if (y == 4) { wr(0xFF00 + C_, A); t = 8; } else if (y == 6) { A = rd(0xFF00 + C_); t = 8; } else if (y == 5) { wr(im16(), A); t = 16; } else { A = rd(im16()); t = 16; } break;
    case 3: if (y == 0) { PC = im16(); t = 16; } else if (y == 1) { cb(); t = 8; } else if (y == 6) ime = 0; else if (y == 7) ei_delay = 1; break;
    case 4: { u16 a = im16(); t = 12; if (cond(y)) { push(PC); PC = a; t = 24; } } break;
    case 5: if (y == 1) { u16 a = im16(); push(PC); PC = a; t = 24; } else { u16 v = y == 6 ? A << 8 | F() : rp(y >> 1); push(v); t = 16; } break;
    case 6: alu(y, im()); t = 8; break; default: push(PC); PC = y * 8; t = 16; }
  tick(t);
}
/* ---- 外から使う口 ---- */
void t_init(u8 *r, u32 n, u32 xs) { rom = malloc(n); memcpy(rom, r, n); romsz = n; u8 k = r[0x147]; mbc = k >= 0x19 && k <= 0x1E ? 5 : k >= 0x0F && k <= 0x13 ? 3 : k ? 1 : 0; cgb = r[0x143] >> 7; xsz = xs; rommap = calloc(n, 1); lgmax = 1 << 20; lg = malloc(sizeof(Log) * lgmax); }
u8 *t_mem(int k) { return k == 0 ? wram : k == 1 ? vram : k == 2 ? xram : k == 3 ? oam : k == 4 ? hi : k == 5 ? pal : k == 6 ? rommap : k == 7 ? (u8 *)lg : k == 8 ? rom : (u8 *)hist; }
void t_regs(u16 *r) { PC = r[0]; A = r[1] >> 8; sF(r[1]); srp(0, r[2]); srp(1, r[3]); sHL(r[4]); SP = r[5]; ime = r[6]; halt = r[7]; rb = r[8] ? r[8] : 1; xb = r[9]; lcd = 456 * 144; ei_delay = 0; }
void t_get(u16 *r) { r[0] = PC; r[1] = A << 8 | F(); r[2] = BC; r[3] = DE; r[4] = HL; r[5] = SP; r[6] = ime; r[7] = halt; r[8] = rb; r[9] = xb; }
void t_watch(u32 a, u32 b, u32 c, u32 d) { wlo = a; whi = b; rlo = c; rhi = d; lgn = 0; } u32 t_logn(void) { return lgn; } void t_map(int on) { maptrace = on; if (on == 1) memset(rommap, 0, romsz); }
void t_pad(int p) { pad = p; } void t_bp(u32 a) { bp = a; }
void t_hist(u32 n) { if (n) { histmax = n; hist = calloc(n, 4); histn = 0; } else hist = 0; } u32 t_histn(void) { return histn; }
int t_frames(int n) { hit = 0; u32 end = cyc + 70224u * n; while ((int)(end - cyc) > 0 && !hit) step(); return hit; }
int t_steps(int n) { hit = 0; u32 b = bp; bp = 0xFFFFFFFF; if (n > 0) { step(); n--; } bp = b; while (n-- > 0 && !hit) step(); return hit; }
/* 部品を呼ぶ：SP に帰り先 0xFFFE 番地の目印を積み，戻るまで走らせる．割り込みは止める */
int t_call(u32 at, int max, int irq) { u16 ret = 0xFEA5; ime = irq; halt = 0; if (at >= 0x4000) rb = at >> 16; push(ret); PC = at; while (max-- > 0) { step(); if (PC == ret) return 1; } return 0; }
u8 t_rd(u16 a) { return raw(a); } void t_wr(u16 a, u8 v) { u32 s = wlo; wlo = 1; u32 e = whi; whi = 0; wr(a, v); wlo = s; whi = e; }
