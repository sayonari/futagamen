/*
 * nesemu.c - headless NES emulator for automated ROM verification
 *            (mapper 0 / 2 / 5(MMC5)).  Single file, C99, no external libs.
 *
 * build: /usr/bin/cc -O2 -o build/nesemu test/nesemu.c -lm
 *
 * MMC5 behaviour follows what the installed Mesen2 actually does (checked pixel-exact with
 * test/mmc5_selftest).  Three points differ from the simple textbook model and can be switched:
 *   --m5-8x8 a|last               8x8 sprites: always CHR set A (default, Mesen) / last written set
 *   --m5-split-attr logical|ppu   split attribute bits chosen by split row/col (default, Mesen) / by PPU v
 *   --m5-split-fetch mesen|simple split column 0 lags one line, column 2 takes its tile number from the
 *                                 previous line, line 0 columns 0-2 are not split (default, Mesen) / none
 * PRG-RAM: a NES 2.0 header (byte 7 = $08, which nesasm emits) is honoured, so byte 10 = 0 means
 *          NO PRG-RAM (as in Mesen).  --force-prgram gives 64KB regardless.
 *
 * Timing model
 *   - 1 CPU cycle = 3 PPU dots.  An instruction with N base cycles advances
 *     PPU/APU/mapper by N-1 cycles, then performs all its bus accesses, then
 *     advances the last cycle (+ page-cross / branch / DMA penalties).  So a
 *     register write is seen "at the start of the last cycle" of the instruction.
 *   - PPU is a scanline renderer: a visible line is drawn when the CPU time
 *     reaches dot 128 of that line, with the register/mapper state of that moment.
 */
#include <stdio.h>
#include <stdlib.h>
#include <stdint.h>
#include <string.h>
#include <math.h>

typedef uint8_t u8;
typedef uint16_t u16;
typedef uint32_t u32;
typedef uint64_t u64;

/* ------------------------------------------------------------------ */
/* global state                                                        */
/* ------------------------------------------------------------------ */
static u8 *prg; static u32 prg_size; static int nprg8;
static u8 *chr; static u32 chr_size; static int nchr1; static int chr_is_ram;
static int mapper, mirror_vertical;

static u8 ram[0x800];
static u8 prgram[0x10000];
static u8 exram[0x400];
static u8 ciram[0x800];
static u8 fillnt[0x400];
static u8 zeront[0x400];
static u8 openbus[0x10000];    /* openbus[a] = a >> 8 */
static int ram_chip_banks[2] = {4, 4};   /* MMC5 PRG-RAM: 8KB banks present in chip 0 (bank 0-3) / chip 1 (bank 4-7) */
static int ram6_ok = 1;
static int opt_force_prgram = 0;
static u32 st_prgram_unmapped = 0;
static u8 palram[32];
static u8 oam[256];

static u8 *prg_ptr[4];      /* $8000,$A000,$C000,$E000 */
static u8  prg_wr[4];       /* page is RAM (writable) */
static u8 *ram6;            /* $6000-$7FFF */
static u8 *nt[4]; static u8 nt_wr[4];
static u8 *chr_bg[8], *chr_spr[8], *chr_cpu[8];

/* timing */
static int scanline = 0, dot = 0, ev_stage = 0;
static int frame = 0;
static u64 cpu_cycles = 0;
static int extra_cyc = 0;

/* CPU */
static u8 A, X, Y, S, P; static u16 PC;
static int nmi_pending = 0;
static int irq_line = 0;          /* bit0 frame, bit1 dmc, bit2 mmc5 */
#define IRQ_FRAME 1
#define IRQ_DMC 2
#define IRQ_M5 4
static int poll_i = 1;
static u16 cur_pc;                /* PC of instruction being executed */

/* PPU */
static u8 ppu_ctrl, ppu_mask, ppu_status, oam_addr, ppu_buf, ppu_latch;
static u16 ppu_v, ppu_t; static u8 ppu_x, ppu_w;
static int s0_pending = 0, s0_dot = 0;
static u8 fb[240 * 256];
static u8 rgb_pal[64][3] = {
 {84,84,84},{0,30,116},{8,16,144},{48,0,136},{68,0,100},{92,0,48},{84,4,0},{60,24,0},
 {32,42,0},{8,58,0},{0,64,0},{0,60,0},{0,50,60},{0,0,0},{0,0,0},{0,0,0},
 {152,150,152},{8,76,196},{48,50,236},{92,30,228},{136,20,176},{160,20,100},{152,34,32},{120,60,0},
 {84,90,0},{40,114,0},{8,124,0},{0,118,40},{0,102,120},{0,0,0},{0,0,0},{0,0,0},
 {236,238,236},{76,154,236},{120,124,236},{176,98,236},{228,84,236},{236,88,180},{236,106,100},{212,136,32},
 {160,170,0},{116,196,0},{76,208,32},{56,204,108},{56,180,204},{60,60,60},{0,0,0},{0,0,0},
 {236,238,236},{168,204,236},{188,188,236},{212,178,236},{236,174,236},{236,174,212},{236,180,176},{228,196,144},
 {204,210,120},{180,222,120},{168,226,144},{152,226,180},{160,214,228},{160,162,160},{0,0,0},{0,0,0}
};

/* controllers */
static u8 pad_state[2], pad_shift[2], pad_strobe;
static int instr_pad_read, instr_dmc_fetch;
static int opt_dmc_glitch = 0;

/* MMC5 */
static struct {
    u8 prg_mode, chr_mode, ex_mode, ntmap, fill_tile, fill_attr;
    u8 prg_reg[5];            /* $5113-$5117 */
    u16 chr_reg[12];          /* $5120-$512B (with upper bits) */
    u8 chr_hi;
    u16 last_chr;             /* last written CHR reg address */
    u8 prot1, prot2;
    u8 split_ctrl, split_scroll, split_bank;
    u8 irq_target, irq_enable, irq_pending, inframe, counter;
    u8 mul_a, mul_b;
    u8 pcm, pcm_ctrl;
    int aud_cyc;
} m5;
static int m5_split_attr_ppu = 0;   /* 0: attribute bits chosen by split row/col (Mesen observed), 1: by PPU v */
static int m5_split_fetch_mesen = 1; /* 1: emulate Mesen's per-column fetch timing quirks, 0: simple model */
static int m5_8x8_policy = 0; /* 0: A set always when 8x8 (Mesen/nesdev), 1: last written set */

/* stats */
static int opt_stats = 0;
static u32 st_ovf_lines = 0; static int st_ovf_first[8][2];
static u64 st_clip = 0;
static u32 st_w2007 = 0; static int st_w2007_first[8][3];
static u32 st_exram_bad = 0; static int st_exram_first[8][3];
static u32 st_nmi_overrun = 0; static int st_nmi_first[8];
static int st_min_sp = 0xFF, st_sp_wrap = 0;
static u32 st_glitch = 0;
static u32 st_brk = 0; static u16 st_brk_pc = 0;
static u32 st_prgram_blocked = 0;
static u32 st_nmi_count = 0, st_irq_count = 0;
static double st_peak = 0;
static u64 st_instr = 0;

/* NMI nesting tracker */
static u8 nmi_sp_stack[16]; static int nmi_depth = 0;

/* logs */
static FILE *f_apulog, *f_reglog, *f_watch, *f_readlog;
static u8 watchmap[0x10000]; static int watch_any = 0;

/* input script */
typedef struct { int frame, order; u8 p1, p2; } InEv;
static InEv *in_ev; static int in_n = 0, in_pos = 0;

/* shots / dumps */
typedef struct { int frame; const char *path; } FAct;
static FAct shots[256]; static int n_shots = 0;
static FAct dumps[256]; static int n_dumps = 0;
static int shot_every = 0; static const char *shot_prefix = NULL;

/* history */
#define HIST 64
static struct { u16 pc; u8 op, a, x, y, p, s; int frame, sl, dot; } hist[HIST];
static int hist_pos = 0;

static int stop_code = -1;

/* ------------------------------------------------------------------ */
/* APU                                                                 */
/* ------------------------------------------------------------------ */
typedef struct {
    u8 enabled, duty, halt, cvol, vol, env_start, env_div, env_decay;
    u8 sw_en, sw_period, sw_neg, sw_shift, sw_reload, sw_div;
    u8 seq, len, has_sweep, is_p1;
    u16 period; int timer;
} Pulse;
static Pulse pul[2], m5p[2];
static struct { u8 enabled, control, lin_reload_val, lin, lin_reload, seq, len; u16 period; int timer; } tri;
static struct { u8 enabled, halt, cvol, vol, env_start, env_div, env_decay, mode, pidx, len; u16 lfsr; int timer; } noi;
static struct {
    u8 irq_en, loop, rate, level, buf, buf_full, shift, bits, silence, irq;
    u16 addr, cur; u16 len, remain; int timer;
} dmc;
static u8 fc_mode, fc_inhibit, fc_irq; static int fc_cyc;
static int dmc_stolen = 0;
static int apu_dirty = 1; static float cur_sample = 0;
static float pulse_tab[32]; static float *tnd_tab;
static int mute[8]; /* p1 p2 tri noise dmc m5a m5b m5pcm */
static double opt_gain = 1.0;

static const u8 len_tab[32] = {10,254,20,2,40,4,80,6,160,8,60,10,14,12,26,14,12,16,24,18,48,20,96,22,192,24,72,26,16,28,32,30};
static const u8 duty_tab[4][8] = {{0,1,0,0,0,0,0,0},{0,1,1,0,0,0,0,0},{0,1,1,1,1,0,0,0},{1,0,0,1,1,1,1,1}};
static const u16 noise_per[16] = {4,8,16,32,64,96,128,160,202,254,380,508,762,1016,2034,4068};
static const u16 dmc_rate[16] = {428,380,340,320,286,254,226,214,190,160,142,128,106,84,72,54};
static const u8 tri_seq[32] = {15,14,13,12,11,10,9,8,7,6,5,4,3,2,1,0,0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15};

/* wav */
static const char *wav_path = NULL;
static int16_t *wav_buf; static size_t wav_n = 0, wav_cap = 0;
static double smp_sum = 0; static int smp_cnt = 0; static u32 smp_acc = 0;
static double hp_prev_in = 0, hp_prev_out = 0;

static void out_sample(double s)
{
    /* 1st order high-pass, fc ~ 20Hz @ 48kHz */
    const double a = 1.0 / (1.0 + 2.0 * 3.14159265358979 * 20.0 / 48000.0);
    double o = a * (hp_prev_out + s - hp_prev_in);
    hp_prev_in = s; hp_prev_out = o;
    double v = o * opt_gain;
    if (fabs(v) > st_peak) st_peak = fabs(v);
    v *= 32767.0;
    if (v > 32767.0) { v = 32767.0; st_clip++; }
    else if (v < -32768.0) { v = -32768.0; st_clip++; }
    if (wav_path) {
        if (wav_n == wav_cap) {
            wav_cap = wav_cap ? wav_cap * 2 : 1 << 16;
            wav_buf = (int16_t *)realloc(wav_buf, wav_cap * sizeof(int16_t));
            if (!wav_buf) { fprintf(stderr, "out of memory\n"); exit(1); }
        }
        wav_buf[wav_n++] = (int16_t)lrint(v);
    }
}

static inline int pulse_out(const Pulse *p)
{
    if (!p->len || !duty_tab[p->duty][p->seq]) return 0;
    if (p->has_sweep) {
        if (p->period < 8) return 0;
        if (!p->sw_neg && p->period + (p->period >> p->sw_shift) > 0x7FF) return 0;
    }
    return p->cvol ? p->vol : p->env_decay;
}

static float apu_mix(void)
{
    int p1 = mute[0] ? 0 : pulse_out(&pul[0]);
    int p2 = mute[1] ? 0 : pulse_out(&pul[1]);
    int t = mute[2] ? 0 : tri_seq[tri.seq];
    int n = (mute[3] || !noi.len || (noi.lfsr & 1)) ? 0 : (noi.cvol ? noi.vol : noi.env_decay);
    int d = mute[4] ? 0 : dmc.level;
    float s = pulse_tab[p1 + p2] + tnd_tab[(t << 11) | (n << 7) | d];
    if (mapper == 5) {
        int a = mute[5] ? 0 : pulse_out(&m5p[0]);
        int b = mute[6] ? 0 : pulse_out(&m5p[1]);
        s += pulse_tab[a + b];
        if (!mute[7]) s += 0.002f * m5.pcm;
    }
    return s;
}

static void env_clock(u8 *start, u8 *div, u8 *decay, u8 vol, u8 loop)
{
    if (*start) { *start = 0; *decay = 15; *div = vol; }
    else if (*div == 0) {
        *div = vol;
        if (*decay) (*decay)--; else if (loop) *decay = 15;
    } else (*div)--;
}

static void pulse_sweep_clock(Pulse *p)
{
    int change = p->period >> p->sw_shift;
    int target = p->sw_neg ? (p->period - change - (p->is_p1 ? 1 : 0)) : (p->period + change);
    if (target < 0) target = 0;
    if (p->sw_div == 0 && p->sw_en && p->sw_shift && p->period >= 8 && target <= 0x7FF)
        p->period = (u16)target;
    if (p->sw_div == 0 || p->sw_reload) { p->sw_div = p->sw_period; p->sw_reload = 0; }
    else p->sw_div--;
}

static void apu_quarter(void)
{
    env_clock(&pul[0].env_start, &pul[0].env_div, &pul[0].env_decay, pul[0].vol, pul[0].halt);
    env_clock(&pul[1].env_start, &pul[1].env_div, &pul[1].env_decay, pul[1].vol, pul[1].halt);
    env_clock(&noi.env_start, &noi.env_div, &noi.env_decay, noi.vol, noi.halt);
    if (tri.lin_reload) tri.lin = tri.lin_reload_val; else if (tri.lin) tri.lin--;
    if (!tri.control) tri.lin_reload = 0;
    apu_dirty = 1;
}
static void apu_half(void)
{
    for (int i = 0; i < 2; i++) {
        if (!pul[i].halt && pul[i].len) pul[i].len--;
        pulse_sweep_clock(&pul[i]);
    }
    if (!tri.control && tri.len) tri.len--;
    if (!noi.halt && noi.len) noi.len--;
    apu_dirty = 1;
}

static u8 cpu_peek_prg(u16 a);
static void dmc_fetch(void)
{
    if (dmc.remain == 0 || dmc.buf_full) return;
    dmc.buf = cpu_peek_prg(dmc.cur);
    dmc.buf_full = 1;
    dmc.cur = (dmc.cur == 0xFFFF) ? 0x8000 : dmc.cur + 1;
    dmc.remain--;
    dmc_stolen += 4;
    instr_dmc_fetch = 1;
    if (dmc.remain == 0) {
        if (dmc.loop) { dmc.cur = dmc.addr; dmc.remain = dmc.len; }
        else if (dmc.irq_en) { dmc.irq = 1; irq_line |= IRQ_DMC; }
    }
}
static void dmc_clock(void)
{
    if (!dmc.silence) {
        if (dmc.shift & 1) { if (dmc.level <= 125) dmc.level += 2; }
        else { if (dmc.level >= 2) dmc.level -= 2; }
        apu_dirty = 1;
    }
    dmc.shift >>= 1;
    if (--dmc.bits == 0) {
        dmc.bits = 8;
        if (!dmc.buf_full) dmc.silence = 1;
        else { dmc.silence = 0; dmc.shift = dmc.buf; dmc.buf_full = 0; dmc_fetch(); }
    }
}

static void pulse_write(Pulse *p, int reg, u8 v)
{
    switch (reg) {
    case 0: p->duty = v >> 6; p->halt = (v >> 5) & 1; p->cvol = (v >> 4) & 1; p->vol = v & 15; break;
    case 1:
        if (p->has_sweep) { p->sw_en = v >> 7; p->sw_period = (v >> 4) & 7; p->sw_neg = (v >> 3) & 1; p->sw_shift = v & 7; p->sw_reload = 1; }
        break;
    case 2: p->period = (p->period & 0x700) | v; break;
    case 3:
        p->period = (p->period & 0xFF) | ((v & 7) << 8);
        if (p->enabled) p->len = len_tab[v >> 3];
        p->seq = 0; p->env_start = 1;
        break;
    }
    apu_dirty = 1;
}

static void apu_write(u16 a, u8 v)
{
    switch (a) {
    case 0x4000: case 0x4001: case 0x4002: case 0x4003: pulse_write(&pul[0], a & 3, v); break;
    case 0x4004: case 0x4005: case 0x4006: case 0x4007: pulse_write(&pul[1], a & 3, v); break;
    case 0x4008: tri.control = v >> 7; tri.lin_reload_val = v & 0x7F; break;
    case 0x400A: tri.period = (tri.period & 0x700) | v; break;
    case 0x400B: tri.period = (tri.period & 0xFF) | ((v & 7) << 8); if (tri.enabled) tri.len = len_tab[v >> 3]; tri.lin_reload = 1; break;
    case 0x400C: noi.halt = (v >> 5) & 1; noi.cvol = (v >> 4) & 1; noi.vol = v & 15; break;
    case 0x400E: noi.mode = v >> 7; noi.pidx = v & 15; break;
    case 0x400F: if (noi.enabled) noi.len = len_tab[v >> 3]; noi.env_start = 1; break;
    case 0x4010:
        dmc.irq_en = v >> 7; dmc.loop = (v >> 6) & 1; dmc.rate = v & 15;
        if (!dmc.irq_en) { dmc.irq = 0; irq_line &= ~IRQ_DMC; }
        break;
    case 0x4011: dmc.level = v & 0x7F; break;
    case 0x4012: dmc.addr = 0xC000 | (v << 6); break;
    case 0x4013: dmc.len = (v << 4) | 1; break;
    case 0x4015:
        pul[0].enabled = v & 1; if (!pul[0].enabled) pul[0].len = 0;
        pul[1].enabled = (v >> 1) & 1; if (!pul[1].enabled) pul[1].len = 0;
        tri.enabled = (v >> 2) & 1; if (!tri.enabled) tri.len = 0;
        noi.enabled = (v >> 3) & 1; if (!noi.enabled) noi.len = 0;
        dmc.irq = 0; irq_line &= ~IRQ_DMC;
        if (!(v & 0x10)) dmc.remain = 0;
        else if (dmc.remain == 0) { dmc.cur = dmc.addr; dmc.remain = dmc.len; dmc_fetch(); }
        break;
    case 0x4017:
        fc_mode = v >> 7; fc_inhibit = (v >> 6) & 1;
        if (fc_inhibit) { fc_irq = 0; irq_line &= ~IRQ_FRAME; }
        fc_cyc = 0;
        if (fc_mode) { apu_quarter(); apu_half(); }
        break;
    }
    apu_dirty = 1;
}

static u8 apu_read_status(void)
{
    u8 r = (pul[0].len ? 1 : 0) | (pul[1].len ? 2 : 0) | (tri.len ? 4 : 0) | (noi.len ? 8 : 0)
         | (dmc.remain ? 0x10 : 0) | (fc_irq ? 0x40 : 0) | (dmc.irq ? 0x80 : 0);
    fc_irq = 0; irq_line &= ~IRQ_FRAME;
    return r;
}

static void m5_audio_write(u16 a, u8 v)
{
    switch (a) {
    case 0x5000: case 0x5001: case 0x5002: case 0x5003: pulse_write(&m5p[0], a & 3, v); break;
    case 0x5004: case 0x5005: case 0x5006: case 0x5007: pulse_write(&m5p[1], a & 3, v); break;
    case 0x5010: m5.pcm_ctrl = v; break;
    case 0x5011: if (!(m5.pcm_ctrl & 1) && v != 0) m5.pcm = v; break;   /* $00 is ignored (as on hardware / Mesen) */
    case 0x5015:
        m5p[0].enabled = v & 1; if (!m5p[0].enabled) m5p[0].len = 0;
        m5p[1].enabled = (v >> 1) & 1; if (!m5p[1].enabled) m5p[1].len = 0;
        break;
    }
    apu_dirty = 1;
}

static inline void pulse_tick(Pulse *p)
{
    if (--p->timer <= 0) {
        p->timer = (p->period + 1) * 2;
        p->seq = (p->seq + 1) & 7;
        if (p->len) apu_dirty = 1;
    }
}

static void apu_run(int n)
{
    while (n-- > 0) {
        /* frame counter */
        fc_cyc++;
        if (fc_cyc >= 7457) {
            if (fc_cyc == 7457 || fc_cyc == 22371) apu_quarter();
            else if (fc_cyc == 14913) { apu_quarter(); apu_half(); }
            else if (!fc_mode) {
                if (fc_cyc == 29829) {
                    apu_quarter(); apu_half();
                    if (!fc_inhibit) { fc_irq = 1; irq_line |= IRQ_FRAME; }
                } else if (fc_cyc >= 29830) fc_cyc = 0;
            } else {
                if (fc_cyc == 37281) { apu_quarter(); apu_half(); }
                else if (fc_cyc >= 37282) fc_cyc = 0;
            }
        }
        pulse_tick(&pul[0]);
        pulse_tick(&pul[1]);
        if (--tri.timer <= 0) {
            tri.timer = tri.period + 1;
            if (tri.len && tri.lin && tri.period >= 2) { tri.seq = (tri.seq + 1) & 31; apu_dirty = 1; }
        }
        if (--noi.timer <= 0) {
            noi.timer = noise_per[noi.pidx];
            u16 fb_ = (noi.lfsr ^ (noi.lfsr >> (noi.mode ? 6 : 1))) & 1;
            noi.lfsr = (noi.lfsr >> 1) | (fb_ << 14);
            apu_dirty = 1;
        }
        if (--dmc.timer <= 0) { dmc.timer = dmc_rate[dmc.rate]; dmc_clock(); }
        if (mapper == 5) {
            pulse_tick(&m5p[0]);
            pulse_tick(&m5p[1]);
            if (++m5.aud_cyc >= 7458) {   /* 240Hz: envelope + length together */
                m5.aud_cyc = 0;
                for (int i = 0; i < 2; i++) {
                    env_clock(&m5p[i].env_start, &m5p[i].env_div, &m5p[i].env_decay, m5p[i].vol, m5p[i].halt);
                    if (!m5p[i].halt && m5p[i].len) m5p[i].len--;
                }
                apu_dirty = 1;
            }
        }
        if (apu_dirty) { cur_sample = apu_mix(); apu_dirty = 0; }
        smp_sum += cur_sample; smp_cnt++;
        smp_acc += 1056000u;                 /* 48000 * 22 */
        if (smp_acc >= 39375000u) {          /* CPU clock = 39375000/22 Hz */
            smp_acc -= 39375000u;
            out_sample(smp_sum / smp_cnt);
            smp_sum = 0; smp_cnt = 0;
        }
    }
}

/* ------------------------------------------------------------------ */
/* MMC5 mapping                                                        */
/* ------------------------------------------------------------------ */
static u8 *m5_ram_bank(int b)
{
    int chip = (b >> 2) & 1, n = ram_chip_banks[chip];
    if (!n) return NULL;
    return prgram + (size_t)chip * 0x8000 + (size_t)((b & 3) % n) * 0x2000;
}
static void m5_set_prg(int slot, int v, int allow_ram)
{
    if ((v & 0x80) || !allow_ram) { prg_ptr[slot] = prg + (size_t)((v & 0x7F) % nprg8) * 0x2000; prg_wr[slot] = 0; }
    else {
        u8 *p = m5_ram_bank(v & 7);
        if (p) { prg_ptr[slot] = p; prg_wr[slot] = 1; }
        else { prg_ptr[slot] = openbus + 0x8000 + slot * 0x2000; prg_wr[slot] = 2; }
    }
}
static void m5_update_prg(void)
{
    const u8 *r = m5.prg_reg;   /* r[0]=$5113 .. r[4]=$5117 */
    ram6 = m5_ram_bank(r[0] & 7); ram6_ok = ram6 != NULL;
    if (!ram6) ram6 = openbus + 0x6000;
    switch (m5.prg_mode) {
    case 0:
        for (int i = 0; i < 4; i++) m5_set_prg(i, (r[4] & 0x7C) + i, 0);
        break;
    case 1:
        m5_set_prg(0, (r[2] & 0xFE), 1); m5_set_prg(1, (r[2] & 0xFE) + 1, 1);
        m5_set_prg(2, (r[4] & 0x7E), 0); m5_set_prg(3, (r[4] & 0x7E) + 1, 0);
        break;
    case 2:
        m5_set_prg(0, (r[2] & 0xFE), 1); m5_set_prg(1, (r[2] & 0xFE) + 1, 1);
        m5_set_prg(2, r[3], 1); m5_set_prg(3, r[4], 0);
        break;
    default:
        m5_set_prg(0, r[1], 1); m5_set_prg(1, r[2], 1); m5_set_prg(2, r[3], 1); m5_set_prg(3, r[4], 0);
        break;
    }
}
static void m5_update_nt(void)
{
    for (int i = 0; i < 4; i++) {
        int s = (m5.ntmap >> (i * 2)) & 3;
        switch (s) {
        case 0: nt[i] = ciram; nt_wr[i] = 1; break;
        case 1: nt[i] = ciram + 0x400; nt_wr[i] = 1; break;
        case 2: if (m5.ex_mode < 2) { nt[i] = exram; nt_wr[i] = 1; } else { nt[i] = zeront; nt_wr[i] = 0; } break;
        default: nt[i] = fillnt; nt_wr[i] = 0; break;
        }
    }
}
static void m5_update_fill(void)
{
    memset(fillnt, m5.fill_tile, 0x3C0);
    memset(fillnt + 0x3C0, (m5.fill_attr & 3) * 0x55, 0x40);
}
static inline u8 *chr_page(int page) { return chr + (size_t)(page % nchr1) * 0x400; }
static void m5_chr_set(int useA, u8 **out)
{
    const u16 *b = m5.chr_reg;
    for (int i = 0; i < 8; i++) {
        int pg;
        if (useA) {
            switch (m5.chr_mode) {
            case 0: pg = b[7] * 8 + i; break;
            case 1: pg = b[i < 4 ? 3 : 7] * 4 + (i & 3); break;
            case 2: pg = b[i | 1] * 2 + (i & 1); break;
            default: pg = b[i]; break;
            }
        } else {
            switch (m5.chr_mode) {
            case 0: pg = b[11] * 8 + i; break;
            case 1: pg = b[11] * 4 + (i & 3); break;
            case 2: pg = b[(i & 2) ? 11 : 9] * 2 + (i & 1); break;
            default: pg = b[8 + (i & 3)]; break;
            }
        }
        out[i] = chr_page(pg);
    }
}
static inline int m5_last_is_A(void) { return m5.last_chr <= 0x5127; }
static void m5_chr_for_render(void)
{
    if (ppu_ctrl & 0x20) { m5_chr_set(0, chr_bg); m5_chr_set(1, chr_spr); }
    else {
        int a = m5_8x8_policy ? m5_last_is_A() : 1;
        m5_chr_set(a, chr_bg); m5_chr_set(a, chr_spr);
    }
}
static void m5_chr_for_cpu(void)
{
    int a;
    if (m5_8x8_policy) a = m5_last_is_A();
    else if (!(ppu_ctrl & 0x20)) a = 1;
    else a = (!m5.inframe && m5_last_is_A());
    m5_chr_set(a, chr_cpu);
}
static inline void m5_irq_update(void)
{
    if (m5.irq_pending && m5.irq_enable) irq_line |= IRQ_M5; else irq_line &= ~IRQ_M5;
}

static void log_w(FILE *f, u16 a, u8 v) { fprintf(f, "%d %d %d %04X %02X\n", frame, scanline, dot, a, v); }

static void m5_write(u16 a, u8 v)
{
    if (a >= 0x5C00) {
        if (m5.ex_mode < 2) {
            if (m5.inframe) exram[a & 0x3FF] = v;
            else {
                exram[a & 0x3FF] = 0;
                if (st_exram_bad < 8) { st_exram_first[st_exram_bad][0] = frame; st_exram_first[st_exram_bad][1] = scanline; st_exram_first[st_exram_bad][2] = cur_pc; }
                st_exram_bad++;
            }
        } else if (m5.ex_mode == 2) exram[a & 0x3FF] = v;
        return;
    }
    if (a <= 0x5015) { m5_audio_write(a, v); return; }
    switch (a) {
    case 0x5100: m5.prg_mode = v & 3; m5_update_prg(); break;
    case 0x5101: m5.chr_mode = v & 3; break;
    case 0x5102: m5.prot1 = v & 3; break;
    case 0x5103: m5.prot2 = v & 3; break;
    case 0x5104: m5.ex_mode = v & 3; m5_update_nt(); break;
    case 0x5105: m5.ntmap = v; m5_update_nt(); break;
    case 0x5106: m5.fill_tile = v; m5_update_fill(); break;
    case 0x5107: m5.fill_attr = v & 3; m5_update_fill(); break;
    case 0x5113: case 0x5114: case 0x5115: case 0x5116: case 0x5117:
        m5.prg_reg[a - 0x5113] = v; m5_update_prg(); break;
    case 0x5130: m5.chr_hi = v & 3; break;
    case 0x5200: m5.split_ctrl = v; break;
    case 0x5201: m5.split_scroll = v; break;
    case 0x5202: m5.split_bank = v; break;
    case 0x5203: m5.irq_target = v; break;
    case 0x5204: m5.irq_enable = v >> 7; m5_irq_update(); break;
    case 0x5205: m5.mul_a = v; break;
    case 0x5206: m5.mul_b = v; break;
    default:
        if (a >= 0x5120 && a <= 0x512B) { m5.chr_reg[a - 0x5120] = v | (m5.chr_hi << 8); m5.last_chr = a; }
        break;
    }
}
static u8 m5_read(u16 a)
{
    if (a >= 0x5C00) return (m5.ex_mode >= 2) ? exram[a & 0x3FF] : (u8)(a >> 8);
    switch (a) {
    case 0x5010: return 0;
    case 0x5015: return (m5p[0].len ? 1 : 0) | (m5p[1].len ? 2 : 0);
    case 0x5204: {
        u8 r = (m5.irq_pending ? 0x80 : 0) | (m5.inframe ? 0x40 : 0);
        m5.irq_pending = 0; m5_irq_update();
        return r;
    }
    case 0x5205: return (u8)(m5.mul_a * m5.mul_b);
    case 0x5206: return (u8)((m5.mul_a * m5.mul_b) >> 8);
    }
    return (u8)(a >> 8);
}
/* called at dot 4 of every scanline */
static void m5_scanline(void)
{
    if (scanline < 240 && (ppu_mask & 0x18)) {
        if (!m5.inframe) { m5.inframe = 1; m5.counter = 0; m5.irq_pending = 0; }
        else { m5.counter++; if (m5.counter == m5.irq_target) m5.irq_pending = 1; }
    } else {
        m5.inframe = 0;
        if (scanline == 241) { m5.counter = 0; m5.irq_pending = 0; }
    }
    m5_irq_update();
}

static void map_setup(void)
{
    ram6 = prgram;
    if (mapper == 5) {
        memset(&m5, 0, sizeof m5);
        m5.prg_mode = 3; m5.prg_reg[4] = 0xFF;
        m5_update_prg(); m5_update_nt(); m5_update_fill();
        m5_chr_for_render(); m5_chr_for_cpu();
    } else {
        prg_ptr[0] = prg; prg_ptr[1] = prg + (0x2000 % prg_size);
        prg_ptr[2] = prg + (size_t)((nprg8 - 2 + nprg8) % nprg8) * 0x2000;
        prg_ptr[3] = prg + (size_t)(nprg8 - 1) * 0x2000;
        for (int i = 0; i < 8; i++) chr_bg[i] = chr_spr[i] = chr_cpu[i] = chr + (size_t)(i % nchr1) * 0x400;
        if (mirror_vertical) { nt[0] = nt[2] = ciram; nt[1] = nt[3] = ciram + 0x400; }
        else { nt[0] = nt[1] = ciram; nt[2] = nt[3] = ciram + 0x400; }
        for (int i = 0; i < 4; i++) nt_wr[i] = 1;
    }
}

/* ------------------------------------------------------------------ */
/* PPU                                                                 */
/* ------------------------------------------------------------------ */
static inline int pal_index(u16 a) { a &= 0x1F; if ((a & 0x13) == 0x10) a &= 0x0F; return a; }

static u8 ppu_mem_read(u16 a)
{
    a &= 0x3FFF;
    if (a < 0x2000) { if (mapper == 5) m5_chr_for_cpu(); return chr_cpu[a >> 10][a & 0x3FF]; }
    if (a < 0x3F00) return nt[(a >> 10) & 3][a & 0x3FF];
    return palram[pal_index(a)];
}
static void ppu_mem_write(u16 a, u8 v)
{
    a &= 0x3FFF;
    if (a < 0x2000) { if (chr_is_ram) chr_cpu[a >> 10][a & 0x3FF] = v; }
    else if (a < 0x3F00) { int n = (a >> 10) & 3; if (nt_wr[n]) nt[n][a & 0x3FF] = v; }
    else palram[pal_index(a)] = v & 0x3F;
}

static void render_line(int y)
{
    u8 *out = fb + y * 256;
    if (!(ppu_mask & 0x18)) {
        u8 c = ((ppu_v & 0x3F00) == 0x3F00) ? palram[pal_index(ppu_v)] : palram[0];
        memset(out, c & 0x3F, 256);
        return;
    }
    u8 bg[256 + 16];
    memset(bg, 0, sizeof bg);
    if (mapper == 5) m5_chr_for_render();

    if (ppu_mask & 0x08) {
        int fx = ppu_x, cx0 = ppu_v & 31, cy = (ppu_v >> 5) & 31, fy = (ppu_v >> 12) & 7, ntb = (ppu_v >> 10) & 3;
        int bgtab = (ppu_ctrl & 0x10) ? 0x1000 : 0;
        int exg = (mapper == 5 && m5.ex_mode == 1);
        int split = (mapper == 5 && m5.ex_mode < 2 && (m5.split_ctrl & 0x80) && m5.inframe);
        int thr = m5.split_ctrl & 0x1F, right = m5.split_ctrl & 0x40;
        int vs = split ? (m5.split_scroll + y) % 240 : 0;
        for (int k = 0; k < 33; k++) {
            int cx = cx0 + k;
            int n = ntb ^ ((cx >> 5) & 1);
            cx &= 31;
            const u8 *pat; int pb;
            if (split && (right ? (k >= thr) : (k < thr)) && !(m5_split_fetch_mesen && y == 0 && k < 3)) {
                /* vt: scroll used for the tile/attribute fetch, vf: scroll used for the fine row.
                   Mesen (observed): column 0 is fetched in the previous line's HBlank and uses the
                   previous line's value for everything; column 2's NT/attribute fetch happens just
                   before the scanline counter increments (tile from previous line, fine row current). */
                int vt = vs, vf = vs;
                if (m5_split_fetch_mesen) {
                    int vp = (m5.split_scroll + y - 1) % 240;
                    if (k == 0) vt = vf = vp;
                    else if (k == 2) vt = vp;
                }
                int st = ((vt & 0xF8) << 2) | k;      /* k = 32 (33rd tile, visible only with fine X != 0) ORs into bit 5, as in Mesen */
                int tile = exram[st];
                int attr = exram[0x3C0 | ((st & 0x380) >> 4) | ((st & 0x1F) >> 2)];
                if (m5_split_attr_ppu) pb = (attr >> (((cy & 2) << 1) | (cx & 2))) & 3;   /* selected by PPU's own v */
                else pb = (attr >> (((vt >> 2) & 4) | (k & 2))) & 3;                      /* selected by split row/col (Mesen observed) */
                pat = chr_page(m5.split_bank * 4) + tile * 16 + (vf & 7);
            } else {
                const u8 *np = nt[n];
                int tile = np[(cy << 5) | cx];
                if (exg && !(m5_split_fetch_mesen && y == 0 && k < 3)) {   /* Mesen: first 3 tiles of line 0 are fetched before in-frame is detected */
                    int ex = exram[(cy << 5) | cx];
                    pb = ex >> 6;
                    pat = chr_page(((ex & 0x3F) | (m5.chr_hi << 6)) * 4) + tile * 16 + fy;
                } else {
                    int attr = np[0x3C0 | ((cy >> 2) << 3) | (cx >> 2)];
                    pb = (attr >> (((cy & 2) << 1) | (cx & 2))) & 3;
                    int a = bgtab | (tile << 4) | fy;
                    pat = chr_bg[a >> 10] + (a & 0x3FF);
                }
            }
            u8 lo = pat[0], hi = pat[8];
            if (!(lo | hi)) continue;
            int px = k * 8 - fx;
            pb <<= 2;
            for (int i = 0; i < 8; i++) {
                int x = px + i;
                if (x < 0 || x > 255) continue;
                int pix = ((lo >> (7 - i)) & 1) | (((hi >> (7 - i)) & 1) << 1);
                if (pix) bg[x] = (u8)(pix | pb);
            }
        }
        if (!(ppu_mask & 0x02)) memset(bg, 0, 8);
    }

    /* sprites */
    u8 sp[256];           /* bit0-3: pal index(4..), bit6: behind, bit7: sprite0 */
    int have_sp = 0;
    if (ppu_mask & 0x10) {
        int h = (ppu_ctrl & 0x20) ? 16 : 8;
        int cnt = 0, sel[8];
        for (int i = 0; i < 64; i++) {
            int row = y - 1 - oam[i * 4];
            if (row < 0 || row >= h) continue;
            if (cnt < 8) sel[cnt] = i;
            cnt++;
        }
        if (cnt > 8) {
            ppu_status |= 0x20;
            if (st_ovf_lines < 8) { st_ovf_first[st_ovf_lines][0] = frame; st_ovf_first[st_ovf_lines][1] = y; }
            st_ovf_lines++;
            cnt = 8;
        }
        if (cnt) {
            memset(sp, 0, sizeof sp);
            have_sp = 1;
            for (int j = 0; j < cnt; j++) {
                int i = sel[j];
                int row = y - 1 - oam[i * 4];
                int tile = oam[i * 4 + 1], at = oam[i * 4 + 2], sx = oam[i * 4 + 3];
                if (at & 0x80) row = h - 1 - row;
                int a;
                if (h == 16) { a = ((tile & 1) ? 0x1000 : 0) | ((tile & 0xFE) << 4); if (row >= 8) { a += 16; row -= 8; } a |= row; }
                else a = ((ppu_ctrl & 0x08) ? 0x1000 : 0) | (tile << 4) | row;
                const u8 *pat = chr_spr[a >> 10] + (a & 0x3FF);
                u8 lo = pat[0], hi = pat[8];
                if (!(lo | hi)) continue;
                u8 fl = (u8)(0x10 | ((at & 3) << 2) | ((at & 0x20) ? 0x40 : 0) | (i == 0 ? 0x80 : 0));
                for (int b = 0; b < 8; b++) {
                    int x = sx + b;
                    if (x > 255) break;
                    int bit = (at & 0x40) ? b : 7 - b;
                    int pix = ((lo >> bit) & 1) | (((hi >> bit) & 1) << 1);
                    if (pix && !(sp[x] & 0x1F)) sp[x] = (u8)(fl | pix);
                }
            }
            if (!(ppu_mask & 0x04)) memset(sp, 0, 8);
        }
    }

    int gray = (ppu_mask & 1) ? 0x30 : 0x3F;
    if (!have_sp) {
        for (int x = 0; x < 256; x++) out[x] = palram[(bg[x] & 3) ? bg[x] : 0] & gray;
    } else {
        for (int x = 0; x < 256; x++) {
            u8 b = bg[x], s = sp[x];
            int idx;
            if (s & 3) {
                if ((s & 0x80) && (b & 3) && x != 255 && !s0_pending && !(ppu_status & 0x40)) { s0_pending = 1; s0_dot = x + 2; }
                if ((b & 3) && (s & 0x40)) idx = b; else idx = s & 0x1F;
            } else idx = (b & 3) ? b : 0;
            out[x] = palram[idx] & gray;
        }
    }
}

static void write_ppm(const char *path)
{
    FILE *f = fopen(path, "wb");
    if (!f) { fprintf(stderr, "cannot write %s\n", path); return; }
    fprintf(f, "P6\n256 240\n255\n");
    static u8 line[256 * 3];
    for (int y = 0; y < 240; y++) {
        for (int x = 0; x < 256; x++) memcpy(line + x * 3, rgb_pal[fb[y * 256 + x] & 0x3F], 3);
        fwrite(line, 1, sizeof line, f);
    }
    fclose(f);
}
static void write_dump(const char *path)
{
    FILE *f = fopen(path, "wb");
    if (!f) { fprintf(stderr, "cannot write %s\n", path); return; }
    fwrite(ram, 1, 0x800, f); fwrite(exram, 1, 0x400, f); fwrite(prgram, 1, 0x2000, f);
    fclose(f);
}

static void frame_end(void)
{
    for (int i = 0; i < n_shots; i++) if (shots[i].frame == frame) write_ppm(shots[i].path);
    for (int i = 0; i < n_dumps; i++) if (dumps[i].frame == frame) write_dump(dumps[i].path);
    if (shot_every > 0 && frame % shot_every == 0) {
        char buf[1024];
        snprintf(buf, sizeof buf, "%s%05d.ppm", shot_prefix, frame);
        write_ppm(buf);
    }
    frame++;
}

static inline int time_order(int sl) { return sl >= 241 ? sl - 241 : sl + 21; }
static void input_poll(void)
{
    int o = time_order(scanline);
    while (in_pos < in_n && (in_ev[in_pos].frame < frame || (in_ev[in_pos].frame == frame && in_ev[in_pos].order <= o))) {
        pad_state[0] = in_ev[in_pos].p1; pad_state[1] = in_ev[in_pos].p2;
        if (pad_strobe) { pad_shift[0] = pad_state[0]; pad_shift[1] = pad_state[1]; }
        in_pos++;
    }
}

static const int ev_dot[6] = {1, 4, 128, 257, 304, 341};
static void ppu_advance(int dots)
{
    dot += dots;
    if (s0_pending && dot >= s0_dot) { ppu_status |= 0x40; s0_pending = 0; }
    while (dot >= ev_dot[ev_stage]) {
        switch (ev_stage) {
        case 0:
            if (scanline == 241) {
                frame_end();
                ppu_status |= 0x80;
                if (ppu_ctrl & 0x80) nmi_pending = 1;
            } else if (scanline == 261) ppu_status &= 0x1F;
            if (in_n) input_poll();
            break;
        case 1:
            if (mapper == 5) m5_scanline();
            break;
        case 2:
            if (scanline < 240) render_line(scanline);
            break;
        case 3:
            if ((ppu_mask & 0x18) && (scanline < 240 || scanline == 261)) {
                u16 v = ppu_v;
                if ((v & 0x7000) != 0x7000) v += 0x1000;
                else {
                    v &= ~0x7000;
                    int yy = (v & 0x3E0) >> 5;
                    if (yy == 29) { yy = 0; v ^= 0x800; } else if (yy == 31) yy = 0; else yy++;
                    v = (v & ~0x3E0) | (yy << 5);
                }
                ppu_v = (v & ~0x41F) | (ppu_t & 0x41F);
            }
            break;
        case 4:
            if ((ppu_mask & 0x18) && scanline == 261) ppu_v = (ppu_v & ~0x7BE0) | (ppu_t & 0x7BE0);
            break;
        case 5:
            if (s0_pending) { ppu_status |= 0x40; s0_pending = 0; }
            dot -= 341;
            if (++scanline == 262) scanline = 0;
            ev_stage = -1;
            break;
        }
        ev_stage++;
    }
}

static inline int ppu_rendering_now(void) { return (ppu_mask & 0x18) && (scanline < 240 || scanline == 261); }

static u8 ppu_reg_read(u16 a)
{
    u8 r = ppu_latch;
    switch (a & 7) {
    case 2:
        r = (ppu_status & 0xE0) | (ppu_latch & 0x1F);
        ppu_status &= ~0x80; ppu_w = 0;
        break;
    case 4: r = oam[oam_addr]; break;
    case 7:
        if ((ppu_v & 0x3FFF) >= 0x3F00) { r = palram[pal_index(ppu_v)]; ppu_buf = nt[(ppu_v >> 10) & 3][ppu_v & 0x3FF]; }
        else { r = ppu_buf; ppu_buf = ppu_mem_read(ppu_v); }
        ppu_v = (ppu_v + ((ppu_ctrl & 4) ? 32 : 1)) & 0x7FFF;
        break;
    }
    ppu_latch = r;
    if (f_readlog && ((a & 7) == 2 || (a & 7) == 7)) fprintf(f_readlog, "%d %d %d %04X %02X\n", frame, scanline, dot, 0x2000 | (a & 7), r);
    return r;
}
static void ppu_reg_write(u16 a, u8 v)
{
    ppu_latch = v;
    switch (a & 7) {
    case 0:
        if (!(ppu_ctrl & 0x80) && (v & 0x80) && (ppu_status & 0x80)) nmi_pending = 1;
        ppu_ctrl = v; ppu_t = (ppu_t & 0xF3FF) | ((v & 3) << 10);
        break;
    case 1:
        ppu_mask = v;
        if (mapper == 5 && !(v & 0x18)) m5.inframe = 0;
        break;
    case 3: oam_addr = v; break;
    case 4: oam[oam_addr++] = v; break;
    case 5:
        if (!ppu_w) { ppu_t = (ppu_t & 0xFFE0) | (v >> 3); ppu_x = v & 7; ppu_w = 1; }
        else { ppu_t = (ppu_t & 0x8C1F) | ((v & 7) << 12) | ((v & 0xF8) << 2); ppu_w = 0; }
        break;
    case 6:
        if (!ppu_w) { ppu_t = (ppu_t & 0x00FF) | ((v & 0x3F) << 8); ppu_w = 1; }
        else { ppu_t = (ppu_t & 0xFF00) | v; ppu_v = ppu_t; ppu_w = 0; }
        break;
    case 7:
        if (ppu_rendering_now()) {
            if (st_w2007 < 8) { st_w2007_first[st_w2007][0] = frame; st_w2007_first[st_w2007][1] = scanline; st_w2007_first[st_w2007][2] = cur_pc; }
            st_w2007++;
        }
        if (mapper == 5 && (ppu_v & 0x3FFF) < 0x2000) m5_chr_for_cpu();
        ppu_mem_write(ppu_v, v);
        ppu_v = (ppu_v + ((ppu_ctrl & 4) ? 32 : 1)) & 0x7FFF;
        break;
    }
}

/* ------------------------------------------------------------------ */
/* CPU bus                                                             */
/* ------------------------------------------------------------------ */
static u8 cpu_peek_prg(u16 a)
{
    if (a >= 0x8000) return prg_ptr[(a >> 13) & 3][a & 0x1FFF];
    if (a >= 0x6000) return ram6[a & 0x1FFF];
    if (a < 0x2000) return ram[a & 0x7FF];
    return (u8)(a >> 8);
}
static u8 peek_watch(u16 a)
{
    if (a < 0x2000) return ram[a & 0x7FF];
    if (a >= 0x5C00 && a < 0x6000) return exram[a & 0x3FF];
    if (a >= 0x6000 && a < 0x8000) return ram6[a & 0x1FFF];
    if (a >= 0x8000) return prg_ptr[(a >> 13) & 3][a & 0x1FFF];
    return 0;
}

static u8 rd_slow(u16 a)
{
    if (a < 0x4000) return ppu_reg_read(a);
    if (a < 0x4020) {
        u8 r;
        switch (a) {
        case 0x4015: r = apu_read_status(); break;
        case 0x4016: case 0x4017: {
            int i = a & 1;
            if (pad_strobe) r = 0x40 | (pad_state[i] & 1);
            else { r = 0x40 | (pad_shift[i] & 1); pad_shift[i] = (pad_shift[i] >> 1) | 0x80; }
            instr_pad_read |= 1 << i;
            break;
        }
        default: return 0x40;
        }
        if (f_readlog) fprintf(f_readlog, "%d %d %d %04X %02X\n", frame, scanline, dot, a, r);
        return r;
    }
    if (a >= 0x6000) { if (!ram6_ok) st_prgram_unmapped++; return ram6[a & 0x1FFF]; }
    if (mapper == 5 && a >= 0x5000) {
        u8 r = m5_read(a);
        if (f_readlog && (a == 0x5204 || a == 0x5015 || a == 0x5205 || a == 0x5206)) fprintf(f_readlog, "%d %d %d %04X %02X\n", frame, scanline, dot, a, r);
        return r;
    }
    return (u8)(a >> 8);
}
static inline u8 rd(u16 a)
{
    if (a >= 0x8000) return prg_ptr[(a >> 13) & 3][a & 0x1FFF];
    if (a < 0x2000) return ram[a & 0x7FF];
    return rd_slow(a);
}

static void wr_slow(u16 a, u8 v)
{
    if (a < 0x4000) {
        if (f_reglog) { int r = a & 7; if (r == 0 || r == 1 || r == 5 || r == 6) log_w(f_reglog, 0x2000 | r, v); }
        ppu_reg_write(a, v);
        return;
    }
    if (a < 0x4020) {
        if (f_apulog && a <= 0x4017) log_w(f_apulog, a, v);
        if (a == 0x4014) {
            u16 base = (u16)(v << 8);
            for (int i = 0; i < 256; i++) oam[(u8)(oam_addr + i)] = rd((u16)(base + i));
            extra_cyc += 513 + (int)(cpu_cycles & 1);
        } else if (a == 0x4016) {
            if (pad_strobe && !(v & 1)) { pad_shift[0] = pad_state[0]; pad_shift[1] = pad_state[1]; }
            pad_strobe = v & 1;
        } else apu_write(a, v);
        return;
    }
    if (mapper == 5) {
        if (a >= 0x5000 && a < 0x6000) {
            if (f_apulog && a <= 0x5015) log_w(f_apulog, a, v);
            if (f_reglog && a >= 0x5100 && a <= 0x5206) log_w(f_reglog, a, v);
            m5_write(a, v);
            return;
        }
        if (a >= 0x6000) {
            int ok = (m5.prot1 == 2 && m5.prot2 == 1);
            if (a < 0x8000) { if (!ram6_ok) st_prgram_unmapped++; else if (ok) ram6[a & 0x1FFF] = v; else st_prgram_blocked++; }
            else if (prg_wr[(a >> 13) & 3] == 2) st_prgram_unmapped++;
            else if (prg_wr[(a >> 13) & 3]) { if (ok) prg_ptr[(a >> 13) & 3][a & 0x1FFF] = v; else st_prgram_blocked++; }
        }
        return;
    }
    if (a >= 0x8000) {
        if (mapper == 2) {
            int n16 = nprg8 / 2; if (n16 < 1) n16 = 1;
            int b = v % n16;
            prg_ptr[0] = prg + (size_t)b * 0x4000; prg_ptr[1] = prg_ptr[0] + 0x2000;
        }
        return;
    }
    if (a >= 0x6000) ram6[a & 0x1FFF] = v;
}
static inline void wr(u16 a, u8 v)
{
    if (watch_any && watchmap[a]) {
        u8 o = peek_watch(a);
        if (a < 0x2000) ram[a & 0x7FF] = v; else wr_slow(a, v);
        u8 n = peek_watch(a);
        if (o != n) fprintf(f_watch, "%d %d %04X %02X %02X\n", frame, scanline, a, o, n);
        return;
    }
    if (a < 0x2000) { ram[a & 0x7FF] = v; return; }
    wr_slow(a, v);
}

static void advance(int cyc)
{
    if (cyc <= 0) return;
    apu_run(cyc);
    cpu_cycles += (u64)cyc;
    ppu_advance(cyc * 3);
}

/* ------------------------------------------------------------------ */
/* CPU                                                                 */
/* ------------------------------------------------------------------ */
static const u8 cyc_tab[256] = {
 7,6,0,0,0,3,5,0,3,2,2,0,0,4,6,0, 2,5,0,0,0,4,6,0,2,4,0,0,0,4,7,0,
 6,6,0,0,3,3,5,0,4,2,2,0,4,4,6,0, 2,5,0,0,0,4,6,0,2,4,0,0,0,4,7,0,
 6,6,0,0,0,3,5,0,3,2,2,0,3,4,6,0, 2,5,0,0,0,4,6,0,2,4,0,0,0,4,7,0,
 6,6,0,0,0,3,5,0,4,2,2,0,5,4,6,0, 2,5,0,0,0,4,6,0,2,4,0,0,0,4,7,0,
 0,6,0,0,3,3,3,0,2,0,2,0,4,4,4,0, 2,6,0,0,4,4,4,0,2,5,2,0,0,5,0,0,
 2,6,2,0,3,3,3,0,2,2,2,0,4,4,4,0, 2,5,0,0,4,4,4,0,2,4,2,0,4,4,4,0,
 2,6,0,0,3,3,5,0,2,2,2,0,4,4,6,0, 2,5,0,0,0,4,6,0,2,4,0,0,0,4,7,0,
 2,6,0,0,3,3,5,0,2,2,2,0,4,4,6,0, 2,5,0,0,0,4,6,0,2,4,0,0,0,4,7,0
};

#define FC 0x01
#define FZ 0x02
#define FI 0x04
#define FD 0x08
#define FB 0x10
#define FU 0x20
#define FV 0x40
#define FN 0x80

static inline void push(u8 v)
{
    wr(0x100 | S, v);
    if (S == 0) st_sp_wrap = 1;
    S--;
    if (S < st_min_sp) st_min_sp = S;
}
static inline u8 pull(void) { S++; return ram[0x100 | S]; }
static inline void setnz(u8 v) { P = (P & ~(FN | FZ)) | (v & 0x80) | (v ? 0 : FZ); }
static inline u16 a_abs(void) { u16 a = rd(PC) | (rd((u16)(PC + 1)) << 8); PC += 2; return a; }
static inline u16 a_absx(int pen) { u16 b = a_abs(); u16 a = b + X; if (pen && ((a ^ b) & 0xFF00)) extra_cyc++; return a; }
static inline u16 a_absy(int pen) { u16 b = a_abs(); u16 a = b + Y; if (pen && ((a ^ b) & 0xFF00)) extra_cyc++; return a; }
static inline u16 a_zp(void) { return rd(PC++); }
static inline u16 a_zpx(void) { return (u8)(rd(PC++) + X); }
static inline u16 a_zpy(void) { return (u8)(rd(PC++) + Y); }
static inline u16 a_indx(void) { u8 z = (u8)(rd(PC++) + X); return ram[z] | (ram[(u8)(z + 1)] << 8); }
static inline u16 a_indy(int pen) { u8 z = rd(PC++); u16 b = ram[z] | (ram[(u8)(z + 1)] << 8); u16 a = b + Y; if (pen && ((a ^ b) & 0xFF00)) extra_cyc++; return a; }

static inline void op_adc(u8 v)
{
    unsigned s = A + v + (P & FC);
    P = (P & ~(FC | FV)) | (s > 0xFF ? FC : 0) | ((~(A ^ v) & (A ^ s) & 0x80) ? FV : 0);
    A = (u8)s; setnz(A);
}
static inline void op_cmp(u8 r, u8 v) { P = (P & ~FC) | (r >= v ? FC : 0); setnz((u8)(r - v)); }
static inline u8 op_asl(u8 v) { P = (P & ~FC) | (v >> 7); v <<= 1; setnz(v); return v; }
static inline u8 op_lsr(u8 v) { P = (P & ~FC) | (v & 1); v >>= 1; setnz(v); return v; }
static inline u8 op_rol(u8 v) { u8 c = P & FC; P = (P & ~FC) | (v >> 7); v = (u8)((v << 1) | c); setnz(v); return v; }
static inline u8 op_ror(u8 v) { u8 c = P & FC; P = (P & ~FC) | (v & 1); v = (u8)((v >> 1) | (c << 7)); setnz(v); return v; }
static inline u8 op_inc(u8 v) { v++; setnz(v); return v; }
static inline u8 op_dec(u8 v) { v--; setnz(v); return v; }
static inline void op_bit(u8 v) { P = (P & ~(FN | FV | FZ)) | (v & 0xC0) | ((A & v) ? 0 : FZ); }
static inline void branch(int cond)
{
    int8_t o = (int8_t)rd(PC++);
    if (cond) { u16 t = (u16)(PC + o); extra_cyc += ((t ^ PC) & 0xFF00) ? 2 : 1; PC = t; }
}

static void dump_history(void)
{
    fprintf(stderr, "--- last %d instructions (oldest first): PC op A X Y P S @frame scanline dot ---\n", HIST);
    for (int i = 0; i < HIST; i++) {
        int j = (hist_pos + i) % HIST;
        if (!hist[j].op && !hist[j].pc) continue;
        fprintf(stderr, "$%04X: %02X  A=%02X X=%02X Y=%02X P=%02X S=%02X  @%d %d %d\n", hist[j].pc, hist[j].op,
                hist[j].a, hist[j].x, hist[j].y, hist[j].p, hist[j].s, hist[j].frame, hist[j].sl, hist[j].dot);
    }
}

static void interrupt(u16 vec, int is_nmi)
{
    advance(6);
    push((u8)(PC >> 8)); push((u8)PC); push((P & ~FB) | FU);
    P |= FI;
    PC = rd(vec) | (rd((u16)(vec + 1)) << 8);
    advance(1);
    poll_i = 1;
    if (is_nmi) {
        st_nmi_count++;
        if (nmi_depth > 0) { if (st_nmi_overrun < 8) st_nmi_first[st_nmi_overrun] = frame; st_nmi_overrun++; }
        if (nmi_depth < 16) nmi_sp_stack[nmi_depth++] = (u8)(S + 3);
    } else st_irq_count++;
}

#define ALU(base, EXPR) \
    case base + 0x01: v = rd(a_indx()); EXPR; break; \
    case base + 0x05: v = ram[a_zp()]; EXPR; break; \
    case base + 0x09: v = rd(PC++); EXPR; break; \
    case base + 0x0D: v = rd(a_abs()); EXPR; break; \
    case base + 0x11: v = rd(a_indy(1)); EXPR; break; \
    case base + 0x15: v = ram[a_zpx()]; EXPR; break; \
    case base + 0x19: v = rd(a_absy(1)); EXPR; break; \
    case base + 0x1D: v = rd(a_absx(1)); EXPR; break;
#define RMW(base, FN_) \
    case base + 0x06: a = a_zp(); wr(a, FN_(ram[a])); break; \
    case base + 0x0E: a = a_abs(); v = rd(a); wr(a, FN_(v)); break; \
    case base + 0x16: a = a_zpx(); wr(a, FN_(ram[a])); break; \
    case base + 0x1E: a = a_absx(0); v = rd(a); wr(a, FN_(v)); break;

static void step(void)
{
    if (nmi_pending) { nmi_pending = 0; interrupt(0xFFFA, 1); goto dma; }
    if (irq_line && !poll_i) { interrupt(0xFFFE, 0); goto dma; }

    cur_pc = PC;
    u8 op = rd(PC++);
    hist[hist_pos].pc = cur_pc; hist[hist_pos].op = op; hist[hist_pos].a = A; hist[hist_pos].x = X; hist[hist_pos].y = Y;
    hist[hist_pos].p = P; hist[hist_pos].s = S; hist[hist_pos].frame = frame; hist[hist_pos].sl = scanline; hist[hist_pos].dot = dot;
    hist_pos = (hist_pos + 1) % HIST;
    int base = cyc_tab[op];
    if (!base) {
        fprintf(stderr, "nesemu: UNOFFICIAL OPCODE $%02X at PC=$%04X (frame %d scanline %d dot %d)\n", op, cur_pc, frame, scanline, dot);
        dump_history();
        stop_code = 3;
        return;
    }
    st_instr++;
    extra_cyc = 0; instr_pad_read = 0; instr_dmc_fetch = 0;
    u8 i_before = P & FI;
    advance(base - 1);
    u8 v; u16 a;
    switch (op) {
    ALU(0x00, A |= v; setnz(A))
    ALU(0x20, A &= v; setnz(A))
    ALU(0x40, A ^= v; setnz(A))
    ALU(0x60, op_adc(v))
    ALU(0xA0, A = v; setnz(A))
    ALU(0xC0, op_cmp(A, v))
    ALU(0xE0, op_adc(v ^ 0xFF))
    /* STA */
    case 0x81: wr(a_indx(), A); break;
    case 0x85: wr(a_zp(), A); break;
    case 0x8D: wr(a_abs(), A); break;
    case 0x91: wr(a_indy(0), A); break;
    case 0x95: wr(a_zpx(), A); break;
    case 0x99: wr(a_absy(0), A); break;
    case 0x9D: wr(a_absx(0), A); break;
    RMW(0x00, op_asl)
    RMW(0x20, op_rol)
    RMW(0x40, op_lsr)
    RMW(0x60, op_ror)
    RMW(0xC0, op_dec)
    RMW(0xE0, op_inc)
    case 0x0A: A = op_asl(A); break;
    case 0x2A: A = op_rol(A); break;
    case 0x4A: A = op_lsr(A); break;
    case 0x6A: A = op_ror(A); break;
    /* LDX */
    case 0xA2: X = rd(PC++); setnz(X); break;
    case 0xA6: X = ram[a_zp()]; setnz(X); break;
    case 0xB6: X = ram[a_zpy()]; setnz(X); break;
    case 0xAE: X = rd(a_abs()); setnz(X); break;
    case 0xBE: X = rd(a_absy(1)); setnz(X); break;
    /* LDY */
    case 0xA0: Y = rd(PC++); setnz(Y); break;
    case 0xA4: Y = ram[a_zp()]; setnz(Y); break;
    case 0xB4: Y = ram[a_zpx()]; setnz(Y); break;
    case 0xAC: Y = rd(a_abs()); setnz(Y); break;
    case 0xBC: Y = rd(a_absx(1)); setnz(Y); break;
    /* STX / STY */
    case 0x86: wr(a_zp(), X); break;
    case 0x96: wr(a_zpy(), X); break;
    case 0x8E: wr(a_abs(), X); break;
    case 0x84: wr(a_zp(), Y); break;
    case 0x94: wr(a_zpx(), Y); break;
    case 0x8C: wr(a_abs(), Y); break;
    /* CPX / CPY */
    case 0xE0: op_cmp(X, rd(PC++)); break;
    case 0xE4: op_cmp(X, ram[a_zp()]); break;
    case 0xEC: op_cmp(X, rd(a_abs())); break;
    case 0xC0: op_cmp(Y, rd(PC++)); break;
    case 0xC4: op_cmp(Y, ram[a_zp()]); break;
    case 0xCC: op_cmp(Y, rd(a_abs())); break;
    /* BIT */
    case 0x24: op_bit(ram[a_zp()]); break;
    case 0x2C: op_bit(rd(a_abs())); break;
    /* branches */
    case 0x10: branch(!(P & FN)); break;
    case 0x30: branch(P & FN); break;
    case 0x50: branch(!(P & FV)); break;
    case 0x70: branch(P & FV); break;
    case 0x90: branch(!(P & FC)); break;
    case 0xB0: branch(P & FC); break;
    case 0xD0: branch(!(P & FZ)); break;
    case 0xF0: branch(P & FZ); break;
    /* jumps */
    case 0x4C: PC = a_abs(); break;
    case 0x6C: a = a_abs(); PC = rd(a) | (rd((u16)((a & 0xFF00) | ((a + 1) & 0xFF))) << 8); break;
    case 0x20: a = a_abs(); PC--; push((u8)(PC >> 8)); push((u8)PC); PC = a; break;
    case 0x60: a = pull(); a |= pull() << 8; PC = a + 1; break;
    case 0x40:
        P = (pull() & ~FB) | FU; a = pull(); a |= pull() << 8; PC = a;
        if (nmi_depth > 0 && S == nmi_sp_stack[nmi_depth - 1]) nmi_depth--;
        break;
    case 0x00:
        if (!st_brk) st_brk_pc = cur_pc;
        st_brk++;
        PC++; push((u8)(PC >> 8)); push((u8)PC); push(P | FB | FU); P |= FI;
        PC = rd(0xFFFE) | (rd(0xFFFF) << 8);
        break;
    /* flags */
    case 0x18: P &= ~FC; break;
    case 0x38: P |= FC; break;
    case 0x58: P &= ~FI; break;
    case 0x78: P |= FI; break;
    case 0xB8: P &= ~FV; break;
    case 0xD8: P &= ~FD; break;
    case 0xF8: P |= FD; break;
    /* transfers */
    case 0xAA: X = A; setnz(X); break;
    case 0x8A: A = X; setnz(A); break;
    case 0xA8: Y = A; setnz(Y); break;
    case 0x98: A = Y; setnz(A); break;
    case 0xBA: X = S; setnz(X); break;
    case 0x9A: S = X; break;
    /* stack */
    case 0x48: push(A); break;
    case 0x68: A = pull(); setnz(A); break;
    case 0x08: push(P | FB | FU); break;
    case 0x28: P = (pull() & ~FB) | FU; break;
    /* inc/dec reg */
    case 0xE8: X++; setnz(X); break;
    case 0xC8: Y++; setnz(Y); break;
    case 0xCA: X--; setnz(X); break;
    case 0x88: Y--; setnz(Y); break;
    case 0xEA: break;
    default: break;
    }
    poll_i = (op == 0x58 || op == 0x78 || op == 0x28) ? (i_before ? 1 : 0) : ((P & FI) ? 1 : 0);
    advance(1 + extra_cyc);
    if (opt_dmc_glitch && instr_dmc_fetch && instr_pad_read) {
        for (int i = 0; i < 2; i++) if (instr_pad_read & (1 << i)) pad_shift[i] = (pad_shift[i] >> 1) | 0x80;
        st_glitch++;
    }
dma:
    while (dmc_stolen) { int n = dmc_stolen; dmc_stolen = 0; advance(n); }
}

/* ------------------------------------------------------------------ */
/* main                                                                */
/* ------------------------------------------------------------------ */
static int cmp_inev(const void *a, const void *b)
{
    const InEv *x = (const InEv *)a, *y = (const InEv *)b;
    if (x->frame != y->frame) return x->frame - y->frame;
    return x->order - y->order;
}
static void load_input(const char *path)
{
    FILE *f = fopen(path, "r");
    if (!f) { fprintf(stderr, "cannot open input script %s\n", path); exit(1); }
    char line[512]; int cap = 0, ln = 0;
    while (fgets(line, sizeof line, f)) {
        ln++;
        char *p = line; while (*p == ' ' || *p == '\t') p++;
        if (*p == '#' || *p == '\n' || *p == '\r' || !*p) continue;
        int fr, sl; unsigned p1, p2 = 0;
        int n = sscanf(p, "%d %d %x %x", &fr, &sl, &p1, &p2);
        if (n < 3 || sl < 0 || sl > 261 || fr < 0) { fprintf(stderr, "%s:%d: bad input line\n", path, ln); exit(1); }
        if (in_n == cap) { cap = cap ? cap * 2 : 256; in_ev = (InEv *)realloc(in_ev, (size_t)cap * sizeof(InEv)); }
        in_ev[in_n].frame = fr; in_ev[in_n].order = (in_n & 0) + time_order(sl) * 1;
        in_ev[in_n].p1 = (u8)p1; in_ev[in_n].p2 = (u8)p2; in_n++;
    }
    fclose(f);
    /* stable sort: mergesort is not C99, so add the original index as a tiebreaker */
    for (int i = 0; i < in_n; i++) in_ev[i].order = in_ev[i].order * 65536 + (i < 65535 ? i : 65535);
    qsort(in_ev, (size_t)in_n, sizeof(InEv), cmp_inev);
    for (int i = 0; i < in_n; i++) in_ev[i].order /= 65536;
}

static void write_wav(void)
{
    FILE *f = fopen(wav_path, "wb");
    if (!f) { fprintf(stderr, "cannot write %s\n", wav_path); return; }
    u32 dl = (u32)(wav_n * 2), v32; u16 v16;
    fwrite("RIFF", 1, 4, f); v32 = 36 + dl; fwrite(&v32, 4, 1, f);
    fwrite("WAVEfmt ", 1, 8, f); v32 = 16; fwrite(&v32, 4, 1, f);
    v16 = 1; fwrite(&v16, 2, 1, f); v16 = 1; fwrite(&v16, 2, 1, f);
    v32 = 48000; fwrite(&v32, 4, 1, f); v32 = 96000; fwrite(&v32, 4, 1, f);
    v16 = 2; fwrite(&v16, 2, 1, f); v16 = 16; fwrite(&v16, 2, 1, f);
    fwrite("data", 1, 4, f); fwrite(&dl, 4, 1, f);
    fwrite(wav_buf, 2, wav_n, f);
    fclose(f);
}

static void usage(void)
{
    fprintf(stderr,
"usage: nesemu rom.nes [--frames N] [--input script.txt] [--wav out.wav] [--mute list]\n"
"       [--shot F:path.ppm]... [--shot-every K:prefix] [--dump F:path.bin]...\n"
"       [--apulog path] [--reglog path] [--readlog path] [--watch ADDR[,ADDR|A-B...]:path]\n"
"       [--dmc-glitch] [--stats] [--gain G] [--pal file.pal] [--force-prgram]\n"
"       [--m5-8x8 a|last] [--m5-split-attr logical|ppu] [--m5-split-fetch mesen|simple]\n"
"  mute names: p1,p2,tri,noise,dmc,m5a,m5b,m5pcm\n"
"  exit code: 0 ok, 1 usage/file error, 3 unofficial opcode\n");
    exit(1);
}
static FAct parse_fact(const char *s)
{
    FAct r; char *c = strchr(s, ':');
    if (!c) usage();
    r.frame = atoi(s); r.path = c + 1;
    return r;
}
static unsigned parse_hex(const char *s, char **end)
{
    if (*s == '$') s++;
    return (unsigned)strtoul(s, end, 16);
}

int main(int argc, char **argv)
{
    const char *rom_path = NULL, *in_path = NULL;
    int nframes = 600;
    static const char *mnames[8] = {"p1", "p2", "tri", "noise", "dmc", "m5a", "m5b", "m5pcm"};
    for (int i = 1; i < argc; i++) {
        const char *a = argv[i];
#define NEXT() (i + 1 < argc ? argv[++i] : (usage(), (char *)NULL))
        if (!strcmp(a, "--frames")) nframes = atoi(NEXT());
        else if (!strcmp(a, "--input")) in_path = NEXT();
        else if (!strcmp(a, "--wav")) wav_path = NEXT();
        else if (!strcmp(a, "--mute")) {
            char *s = strdup(NEXT());
            for (char *t = strtok(s, ","); t; t = strtok(NULL, ",")) {
                int k; for (k = 0; k < 8; k++) if (!strcmp(t, mnames[k])) { mute[k] = 1; break; }
                if (k == 8) { fprintf(stderr, "unknown channel '%s'\n", t); usage(); }
            }
        }
        else if (!strcmp(a, "--shot")) { if (n_shots < 256) shots[n_shots++] = parse_fact(NEXT()); }
        else if (!strcmp(a, "--dump")) { if (n_dumps < 256) dumps[n_dumps++] = parse_fact(NEXT()); }
        else if (!strcmp(a, "--shot-every")) { FAct f = parse_fact(NEXT()); shot_every = f.frame; shot_prefix = f.path; }
        else if (!strcmp(a, "--apulog")) { f_apulog = fopen(NEXT(), "w"); if (!f_apulog) { perror("apulog"); return 1; } }
        else if (!strcmp(a, "--reglog")) { f_reglog = fopen(NEXT(), "w"); if (!f_reglog) { perror("reglog"); return 1; } }
        else if (!strcmp(a, "--readlog")) { f_readlog = fopen(NEXT(), "w"); if (!f_readlog) { perror("readlog"); return 1; } }
        else if (!strcmp(a, "--watch")) {
            char *s = strdup(NEXT()); char *c = strrchr(s, ':');
            if (!c) usage();
            *c = 0;
            f_watch = fopen(c + 1, "w"); if (!f_watch) { perror("watch"); return 1; }
            for (char *t = strtok(s, ","); t; t = strtok(NULL, ",")) {
                char *e; unsigned lo = parse_hex(t, &e), hi = lo;
                if (*e == '-') hi = parse_hex(e + 1, &e);
                for (unsigned x = lo; x <= hi && x < 0x10000; x++) {
                    if (x < 0x2000) { for (unsigned m = x & 0x7FF; m < 0x2000; m += 0x800) watchmap[m] = 1; }
                    else watchmap[x] = 1;
                }
            }
            watch_any = 1;
        }
        else if (!strcmp(a, "--dmc-glitch")) opt_dmc_glitch = 1;
        else if (!strcmp(a, "--stats")) opt_stats = 1;
        else if (!strcmp(a, "--force-prgram")) opt_force_prgram = 1;
        else if (!strcmp(a, "--gain")) opt_gain = atof(NEXT());
        else if (!strcmp(a, "--pal")) {
            FILE *f = fopen(NEXT(), "rb");
            if (!f || fread(rgb_pal, 1, 192, f) != 192) { fprintf(stderr, "bad palette file\n"); return 1; }
            fclose(f);
        }
        else if (!strcmp(a, "--m5-8x8")) { const char *s = NEXT(); m5_8x8_policy = !strcmp(s, "last"); }
        else if (!strcmp(a, "--m5-split-attr")) { const char *s = NEXT(); m5_split_attr_ppu = !strcmp(s, "ppu"); }
        else if (!strcmp(a, "--m5-split-fetch")) { const char *s = NEXT(); m5_split_fetch_mesen = strcmp(s, "simple") != 0; }
        else if (a[0] == '-') usage();
        else rom_path = a;
    }
    if (!rom_path) usage();
    if (in_path) load_input(in_path);

    FILE *f = fopen(rom_path, "rb");
    if (!f) { fprintf(stderr, "cannot open %s\n", rom_path); return 1; }
    u8 h[16];
    if (fread(h, 1, 16, f) != 16 || memcmp(h, "NES\x1a", 4)) { fprintf(stderr, "not an iNES file\n"); return 1; }
    if (h[6] & 4) fseek(f, 512, SEEK_CUR);
    prg_size = (u32)h[4] * 0x4000; chr_size = (u32)h[5] * 0x2000;
    mapper = (h[6] >> 4) | (h[7] & 0xF0);
    mirror_vertical = h[6] & 1;
    if (!prg_size) { fprintf(stderr, "no PRG\n"); return 1; }
    prg = (u8 *)malloc(prg_size);
    if (fread(prg, 1, prg_size, f) != prg_size) { fprintf(stderr, "short PRG\n"); return 1; }
    if (chr_size) {
        chr = (u8 *)malloc(chr_size);
        if (fread(chr, 1, chr_size, f) != chr_size) { fprintf(stderr, "short CHR\n"); return 1; }
    } else { chr_size = 0x2000; chr = (u8 *)calloc(1, chr_size); chr_is_ram = 1; }
    fclose(f);
    nprg8 = (int)(prg_size / 0x2000); nchr1 = (int)(chr_size / 0x400);
    for (int i = 0; i < 0x10000; i++) openbus[i] = (u8)(i >> 8);
    if (mapper == 5 && (h[7] & 0x0C) == 0x08 && !opt_force_prgram) {
        /* NES 2.0 header: PRG-RAM sizes come from byte 10 (same chip layout as Mesen) */
        u32 work = (h[10] & 15) ? (64u << (h[10] & 15)) : 0, save = (h[10] >> 4) ? (64u << (h[10] >> 4)) : 0;
        int wb = (int)(work / 0x2000), sb = (int)(save / 0x2000);
        if (sb && wb) { ram_chip_banks[0] = sb > 4 ? 4 : sb; ram_chip_banks[1] = wb > 4 ? 4 : wb; }
        else { int t = sb + wb; ram_chip_banks[0] = t > 4 ? 4 : t; ram_chip_banks[1] = t > 4 ? (t - 4 > 4 ? 4 : t - 4) : 0; }
        if (!sb && !wb) fprintf(stderr, "nesemu: warning: NES 2.0 header declares no PRG-RAM (byte 10 = 0); $6000-$7FFF is open bus (use --force-prgram for 64KB)\n");
    }
    if (mapper != 0 && mapper != 2 && mapper != 5) { fprintf(stderr, "unsupported mapper %d\n", mapper); return 1; }

    /* tables */
    for (int i = 0; i < 32; i++) pulse_tab[i] = i ? (float)(95.88 / (8128.0 / i + 100.0)) : 0.0f;
    tnd_tab = (float *)malloc(sizeof(float) * 16 * 16 * 128);
    for (int t = 0; t < 16; t++) for (int n = 0; n < 16; n++) for (int d = 0; d < 128; d++) {
        double s = t / 8227.0 + n / 12241.0 + d / 22638.0;
        tnd_tab[(t << 11) | (n << 7) | d] = s > 0 ? (float)(159.79 / (1.0 / s + 100.0)) : 0.0f;
    }
    pul[0].has_sweep = pul[1].has_sweep = 1; pul[0].is_p1 = 1;
    noi.lfsr = 1; dmc.bits = 8; dmc.silence = 1; dmc.addr = 0xC000; dmc.len = 1;
    pul[0].timer = pul[1].timer = tri.timer = noi.timer = dmc.timer = 1;
    m5p[0].timer = m5p[1].timer = 1;

    map_setup();
    S = 0xFD; P = FI | FU; A = X = Y = 0;
    PC = rd(0xFFFC) | (rd(0xFFFD) << 8);
    advance(7);

    while (frame < nframes && stop_code < 0) step();

    if (wav_path) write_wav();
    if (f_apulog) fclose(f_apulog);
    if (f_reglog) fclose(f_reglog);
    if (f_readlog) fclose(f_readlog);
    if (f_watch) fclose(f_watch);

    if (opt_stats) {
        printf("frames: %d\n", frame);
        printf("mapper: %d  prg: %uKB  chr: %uKB%s\n", mapper, prg_size / 1024, chr_size / 1024, chr_is_ram ? " (RAM)" : "");
        printf("instructions: %llu  cpu_cycles: %llu  nmi: %u  irq: %u\n", (unsigned long long)st_instr, (unsigned long long)cpu_cycles, st_nmi_count, st_irq_count);
        printf("sprite_overflow_lines: %u", st_ovf_lines);
        for (u32 i = 0; i < st_ovf_lines && i < 8; i++) printf("%s(f%d,l%d)", i ? " " : "  first: ", st_ovf_first[i][0], st_ovf_first[i][1]);
        printf("\n");
        printf("audio_samples: %llu  clipped_samples: %llu  peak: %.4f\n", (unsigned long long)wav_n, (unsigned long long)st_clip, st_peak);
        printf("w2007_while_rendering: %u", st_w2007);
        for (u32 i = 0; i < st_w2007 && i < 8; i++) printf("%s(f%d,l%d,pc=%04X)", i ? " " : "  first: ", st_w2007_first[i][0], st_w2007_first[i][1], st_w2007_first[i][2]);
        printf("\n");
        printf("exram_write_not_inframe: %u", st_exram_bad);
        for (u32 i = 0; i < st_exram_bad && i < 8; i++) printf("%s(f%d,l%d,pc=%04X)", i ? " " : "  first: ", st_exram_first[i][0], st_exram_first[i][1], st_exram_first[i][2]);
        printf("\n");
        printf("nmi_overrun: %u", st_nmi_overrun);
        for (u32 i = 0; i < st_nmi_overrun && i < 8; i++) printf("%sf%d", i ? " " : "  first: ", st_nmi_first[i]);
        printf("\n");
        printf("min_sp: $%02X%s\n", st_min_sp, st_sp_wrap ? "  (STACK WRAPPED!)" : "");
        printf("dmc_glitch: %u%s\n", st_glitch, opt_dmc_glitch ? "" : "  (--dmc-glitch off)");
        printf("brk_executed: %u", st_brk); if (st_brk) printf("  first_pc: %04X", st_brk_pc); printf("\n");
        printf("prgram_write_blocked: %u  prgram_unmapped_access: %u  (MMC5 PRG-RAM: chip0 %dKB, chip1 %dKB)\n", st_prgram_blocked, st_prgram_unmapped, ram_chip_banks[0] * 8, ram_chip_banks[1] * 8);
        if (stop_code == 3) printf("stopped: unofficial opcode\n");
    }
    return stop_code < 0 ? 0 : stop_code;
}
