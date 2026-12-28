/* apu_render.c — 2A03 ＋ MMC5 音源のレジスタ書き込み列を WAV にする（CPU クロック単位で計算）
 *
 *   apu_render in.fcmlog out.wav [--rate 48000] [--mute p1,p2,tri,noi,dmc,m1,m2] [--filter famicom|nes|none] [--gain G]
 *
 * 入力（リトルエンディアン）: "FCMLOG1\0", u32 イベント数, u32 全 CPU サイクル数, u32 DPCM バイト数,
 *   DPCM データ（$C000 から配置）, イベント列 {u32 cycle; u16 addr; u8 val; u8 0}
 *
 * 再現しているもの: パルス（8段シーケンサ・$4003 書き込みでの位相リセット・周期<8 の消音・スイープ），
 *   三角波（32段・リニアカウンタ・周期<2 は超音波として止める），ノイズ（15bit LFSR・短周期モード・NTSC 周期表），
 *   DMC（1bit デルタ・レート表・ループ・$4011 直接書き込み），長さカウンタとエンベロープ（フレームカウンタ 4 ステップ），
 *   非線形ミキサー（nesdev APU Mixer の式），MMC5 パルス2本（スイープなし・周期<8 でも鳴る・極性は逆），出力フィルタ．
 * していないもの: DMC の CPU サイクル盗み，$4017 の 5 ステップモード，MMC5 PCM の正確な音量（係数は仮）．
 */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
#include <math.h>
typedef uint8_t u8; typedef uint16_t u16; typedef uint32_t u32;

typedef struct { u8 enabled, duty, halt, cvol, vol, env_start, env_div, env_decay;
    u8 sw_en, sw_period, sw_neg, sw_shift, sw_reload, sw_div, seq, len, has_sweep, is_p1; u16 period; int timer; } Pulse;
static Pulse pul[2], m5p[2];
static struct { u8 enabled, control, lrv, lin, lin_reload, seq, len; u16 period; int timer; } tri;
static struct { u8 enabled, halt, cvol, vol, env_start, env_div, env_decay, mode, pidx, len; u16 lfsr; int timer; } noi;
static struct { u8 loop, rate, level, buf, buf_full, shift, bits, silence; u16 addr, cur, len, remain; int timer; } dmc;
static u8 m5pcm, m5pcm_ctrl;
static u8 *dpcm; static u32 dpcm_len;
static int mute[8];
static const u8 len_tab[32] = {10,254,20,2,40,4,80,6,160,8,60,10,14,12,26,14,12,16,24,18,48,20,96,22,192,24,72,26,16,28,32,30};
static const u8 duty_tab[4][8] = {{0,1,0,0,0,0,0,0},{0,1,1,0,0,0,0,0},{0,1,1,1,1,0,0,0},{1,0,0,1,1,1,1,1}};
static const u16 noise_per[16] = {4,8,16,32,64,96,128,160,202,254,380,508,762,1016,2034,4068};
static const u16 dmc_rate[16] = {428,380,340,320,286,254,226,214,190,160,142,128,106,84,72,54};
static const u8 tri_seq[32] = {15,14,13,12,11,10,9,8,7,6,5,4,3,2,1,0,0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15};
static float pulse_tab[32], *tnd_tab;

static inline int pulse_out(const Pulse *p)
{
    if (!p->len || !duty_tab[p->duty][p->seq]) return 0;
    if (p->has_sweep) {
        if (p->period < 8) return 0;
        if (!p->sw_neg && p->period + (p->period >> p->sw_shift) > 0x7FF) return 0;
    }
    return p->cvol ? p->vol : p->env_decay;
}
static void env_clock(u8 *start, u8 *div, u8 *decay, u8 vol, u8 loop)
{
    if (*start) { *start = 0; *decay = 15; *div = vol; }
    else if (*div == 0) { *div = vol; if (*decay) (*decay)--; else if (loop) *decay = 15; }
    else (*div)--;
}
static void sweep_clock(Pulse *p)
{
    int change = p->period >> p->sw_shift;
    int target = p->sw_neg ? (p->period - change - (p->is_p1 ? 1 : 0)) : (p->period + change);
    if (target < 0) target = 0;
    if (p->sw_div == 0 && p->sw_en && p->sw_shift && p->period >= 8 && target <= 0x7FF) p->period = (u16)target;
    if (p->sw_div == 0 || p->sw_reload) { p->sw_div = p->sw_period; p->sw_reload = 0; } else p->sw_div--;
}
static void quarter(void)
{
    for (int i = 0; i < 2; i++) {
        env_clock(&pul[i].env_start, &pul[i].env_div, &pul[i].env_decay, pul[i].vol, pul[i].halt);
        env_clock(&m5p[i].env_start, &m5p[i].env_div, &m5p[i].env_decay, m5p[i].vol, m5p[i].halt);
    }
    env_clock(&noi.env_start, &noi.env_div, &noi.env_decay, noi.vol, noi.halt);
    if (tri.lin_reload) tri.lin = tri.lrv; else if (tri.lin) tri.lin--;
    if (!tri.control) tri.lin_reload = 0;
}
static void half(void)
{
    for (int i = 0; i < 2; i++) {
        if (!pul[i].halt && pul[i].len) pul[i].len--;
        sweep_clock(&pul[i]);
        if (!m5p[i].halt && m5p[i].len) m5p[i].len--;
    }
    if (!tri.control && tri.len) tri.len--;
    if (!noi.halt && noi.len) noi.len--;
}
static void dmc_fetch(void)
{
    if (dmc.remain == 0 || dmc.buf_full) return;
    u32 off = (u32)(dmc.cur - 0xC000);
    dmc.buf = (dmc.cur >= 0xC000 && off < dpcm_len) ? dpcm[off] : 0x55;
    dmc.buf_full = 1;
    dmc.cur = (dmc.cur == 0xFFFF) ? 0x8000 : dmc.cur + 1;
    if (--dmc.remain == 0 && dmc.loop) { dmc.cur = dmc.addr; dmc.remain = dmc.len; }
}
static void dmc_clock(void)
{
    if (!dmc.silence) {
        if (dmc.shift & 1) { if (dmc.level <= 125) dmc.level += 2; }
        else { if (dmc.level >= 2) dmc.level -= 2; }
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
    case 1: if (p->has_sweep) { p->sw_en = v >> 7; p->sw_period = (v >> 4) & 7; p->sw_neg = (v >> 3) & 1; p->sw_shift = v & 7; p->sw_reload = 1; } break;
    case 2: p->period = (p->period & 0x700) | v; break;
    case 3: p->period = (p->period & 0xFF) | ((v & 7) << 8); if (p->enabled) p->len = len_tab[v >> 3]; p->seq = 0; p->env_start = 1; break;
    }
}
static void apu_write(u16 a, u8 v)
{
    if (a >= 0x4000 && a <= 0x4003) pulse_write(&pul[0], a & 3, v);
    else if (a >= 0x4004 && a <= 0x4007) pulse_write(&pul[1], a & 3, v);
    else if (a >= 0x5000 && a <= 0x5003) pulse_write(&m5p[0], a & 3, v);
    else if (a >= 0x5004 && a <= 0x5007) pulse_write(&m5p[1], a & 3, v);
    else switch (a) {
    case 0x4008: tri.control = v >> 7; tri.lrv = v & 0x7F; break;
    case 0x400A: tri.period = (tri.period & 0x700) | v; break;
    case 0x400B: tri.period = (tri.period & 0xFF) | ((v & 7) << 8); if (tri.enabled) tri.len = len_tab[v >> 3]; tri.lin_reload = 1; break;
    case 0x400C: noi.halt = (v >> 5) & 1; noi.cvol = (v >> 4) & 1; noi.vol = v & 15; break;
    case 0x400E: noi.mode = v >> 7; noi.pidx = v & 15; break;
    case 0x400F: if (noi.enabled) noi.len = len_tab[v >> 3]; noi.env_start = 1; break;
    case 0x4010: dmc.loop = (v >> 6) & 1; dmc.rate = v & 15; break;
    case 0x4011: dmc.level = v & 0x7F; break;
    case 0x4012: dmc.addr = 0xC000 | ((u16)v << 6); break;
    case 0x4013: dmc.len = ((u16)v << 4) | 1; break;
    case 0x4015:
        pul[0].enabled = v & 1; if (!pul[0].enabled) pul[0].len = 0;
        pul[1].enabled = (v >> 1) & 1; if (!pul[1].enabled) pul[1].len = 0;
        tri.enabled = (v >> 2) & 1; if (!tri.enabled) tri.len = 0;
        noi.enabled = (v >> 3) & 1; if (!noi.enabled) noi.len = 0;
        if (v & 0x10) { if (dmc.remain == 0) { dmc.cur = dmc.addr; dmc.remain = dmc.len; dmc_fetch(); } }
        else dmc.remain = 0;
        break;
    case 0x5010: m5pcm_ctrl = v; break;
    case 0x5011: if (!(m5pcm_ctrl & 1) && v) m5pcm = v; break;
    case 0x5015:
        m5p[0].enabled = v & 1; if (!m5p[0].enabled) m5p[0].len = 0;
        m5p[1].enabled = (v >> 1) & 1; if (!m5p[1].enabled) m5p[1].len = 0;
        break;
    }
}
static inline float mix(void)
{
    int p1 = mute[0] ? 0 : pulse_out(&pul[0]);
    int p2 = mute[1] ? 0 : pulse_out(&pul[1]);
    int t = mute[2] ? 0 : tri_seq[tri.seq];
    int n = (mute[3] || !noi.len || (noi.lfsr & 1)) ? 0 : (noi.cvol ? noi.vol : noi.env_decay);
    int d = mute[4] ? 0 : dmc.level;
    float s = pulse_tab[p1 + p2] + tnd_tab[(t << 11) | (n << 7) | d];
    int a = mute[5] ? 0 : pulse_out(&m5p[0]);
    int b = mute[6] ? 0 : pulse_out(&m5p[1]);
    s -= pulse_tab[a + b];            /* MMC5 のパルスは極性が APU と逆（nesdev MMC5 audio）*/
    if (!mute[7]) s += 0.002f * m5pcm;
    return s;
}
typedef struct { u32 cycle; u16 addr; u8 val, pad; } Ev;

int main(int argc, char **argv)
{
    if (argc < 3) { fprintf(stderr, "usage: apu_render in.fcmlog out.wav [--rate N] [--mute list] [--filter famicom|nes|none] [--gain G]\n"); return 2; }
    int rate = 48000; const char *filter = "famicom"; double gain = 1.6;
    for (int i = 3; i < argc; i++) {
        if (!strcmp(argv[i], "--rate") && i + 1 < argc) rate = atoi(argv[++i]);
        else if (!strcmp(argv[i], "--filter") && i + 1 < argc) filter = argv[++i];
        else if (!strcmp(argv[i], "--gain") && i + 1 < argc) gain = atof(argv[++i]);
        else if (!strcmp(argv[i], "--mute") && i + 1 < argc) {
            const char *names[8] = {"p1", "p2", "tri", "noi", "dmc", "m1", "m2", "pcm"};
            char *s = argv[++i];
            for (int k = 0; k < 8; k++) if (strstr(s, names[k])) mute[k] = 1;
        }
    }
    FILE *f = fopen(argv[1], "rb");
    if (!f) { perror(argv[1]); return 1; }
    char magic[8]; u32 nev, total, dl;
    if (fread(magic, 1, 8, f) != 8 || memcmp(magic, "FCMLOG1", 7)) { fprintf(stderr, "bad magic\n"); return 1; }
    if (fread(&nev, 4, 1, f) != 1 || fread(&total, 4, 1, f) != 1 || fread(&dl, 4, 1, f) != 1) return 1;
    dpcm_len = dl; dpcm = (u8 *)malloc(dl + 1);
    if (dl && fread(dpcm, 1, dl, f) != dl) return 1;
    Ev *ev = (Ev *)malloc(sizeof(Ev) * (nev + 1));
    if (nev && fread(ev, sizeof(Ev), nev, f) != nev) return 1;
    fclose(f);
    for (int i = 0; i < 32; i++) pulse_tab[i] = i ? (float)(95.88 / (8128.0 / i + 100.0)) : 0;
    tnd_tab = (float *)malloc(sizeof(float) * 16 * 16 * 128);
    for (int t = 0; t < 16; t++) for (int n = 0; n < 16; n++) for (int d = 0; d < 128; d++) {
        double x = t / 8227.0 + n / 12241.0 + d / 22638.0;
        tnd_tab[(t << 11) | (n << 7) | d] = x > 0 ? (float)(159.79 / (1.0 / x + 100.0)) : 0;
    }
    pul[0].has_sweep = pul[1].has_sweep = 1; pul[0].is_p1 = 1;
    noi.lfsr = 1; dmc.bits = 8; dmc.silence = 1; dmc.timer = dmc_rate[0];
    size_t nout = (size_t)((double)total * rate / 1789772.7) + 16;
    int16_t *out = (int16_t *)calloc(nout, 2);
    size_t on = 0; u32 ei = 0;
    double acc = 0, step = rate / 1789772.7, sum = 0; int cnt = 0;
    /* フィルタ（1次）: famicom = HP 37Hz ＋ LP 14kHz / nes = HP 90Hz ＋ HP 440Hz ＋ LP 14kHz */
    int nhp = 0; double hpf[2] = {0, 0}, hx[2] = {0, 0}, hy[2] = {0, 0}, lp = 0, lpa = 1.0;
    if (!strcmp(filter, "famicom")) { nhp = 1; hpf[0] = 37; }
    else if (!strcmp(filter, "nes")) { nhp = 2; hpf[0] = 90; hpf[1] = 440; }
    for (int k = 0; k < nhp; k++) hpf[k] = 1.0 / (1.0 + 2 * M_PI * hpf[k] / rate);
    if (strcmp(filter, "none")) { double w = 2 * M_PI * 14000.0 / rate; lpa = w / (1 + w); }
    double peak = 0; size_t clip = 0; int fc = 0;
    /* 先頭 64 サイクル以内の書き込みは初期設定として先に反映し，フィルタをその直流値で始める（$4011 の初期値による「ボツッ」を録音に入れない） */
    while (ei < nev && ev[ei].cycle < 64) { apu_write(ev[ei].addr, ev[ei].val); ei++; }
    { double s0 = mix(); for (int k = 0; k < nhp; k++) { hx[k] = s0; hy[k] = 0; s0 = 0; } }
    for (u32 c = 0; c < total; c++) {
        while (ei < nev && ev[ei].cycle <= c) { apu_write(ev[ei].addr, ev[ei].val); ei++; }
        /* フレームカウンタ（4ステップ，240Hz）*/
        if (++fc == 7457) quarter();
        else if (fc == 14913) { quarter(); half(); }
        else if (fc == 22371) quarter();
        else if (fc == 29829) { quarter(); half(); fc = 0; }
        if (c & 1) {
            for (int i = 0; i < 2; i++) {
                if (--pul[i].timer < 0) { pul[i].timer = pul[i].period; pul[i].seq = (pul[i].seq + 1) & 7; }
                if (--m5p[i].timer < 0) { m5p[i].timer = m5p[i].period; m5p[i].seq = (m5p[i].seq + 1) & 7; }
            }
            if (--noi.timer < 0) {
                noi.timer = noise_per[noi.pidx] / 2 - 1;
                u16 fb = (noi.lfsr ^ (noi.lfsr >> (noi.mode ? 6 : 1))) & 1;
                noi.lfsr = (noi.lfsr >> 1) | (fb << 14);
            }
        }
        if (--tri.timer < 0) { tri.timer = tri.period; if (tri.len && tri.lin && tri.period >= 2) tri.seq = (tri.seq + 1) & 31; }
        if (--dmc.timer <= 0) { dmc.timer = dmc_rate[dmc.rate]; dmc_clock(); }
        sum += mix(); cnt++;
        acc += step;
        if (acc >= 1.0) {
            acc -= 1.0;
            double s = sum / cnt; sum = 0; cnt = 0;
            for (int k = 0; k < nhp; k++) { double o = hpf[k] * (hy[k] + s - hx[k]); hx[k] = s; hy[k] = o; s = o; }
            lp += lpa * (s - lp); s = lp * gain;
            if (fabs(s) > peak) peak = fabs(s);
            s *= 32767.0;
            if (s > 32767) { s = 32767; clip++; } else if (s < -32768) { s = -32768; clip++; }
            if (on < nout) out[on++] = (int16_t)lrint(s);
        }
    }
    f = fopen(argv[2], "wb");
    if (!f) { perror(argv[2]); return 1; }
    u32 v32; u16 v16; u32 bytes = (u32)(on * 2);
    fwrite("RIFF", 1, 4, f); v32 = 36 + bytes; fwrite(&v32, 4, 1, f); fwrite("WAVEfmt ", 1, 8, f);
    v32 = 16; fwrite(&v32, 4, 1, f); v16 = 1; fwrite(&v16, 2, 1, f); fwrite(&v16, 2, 1, f);
    v32 = (u32)rate; fwrite(&v32, 4, 1, f); v32 = (u32)rate * 2; fwrite(&v32, 4, 1, f); v16 = 2; fwrite(&v16, 2, 1, f); v16 = 16; fwrite(&v16, 2, 1, f);
    fwrite("data", 1, 4, f); fwrite(&bytes, 4, 1, f); fwrite(out, 2, on, f); fclose(f);
    printf("samples: %zu  seconds: %.2f  peak: %.4f  clipped: %zu  events: %u\n", on, (double)on / rate, peak, clip, nev);
    return 0;
}
