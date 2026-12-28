#!/usr/bin/env python3
"""参照サウンドドライバ（Python）．コンパイル済みの曲を 1/60 秒ごとに処理し，APU レジスタ書き込み列を作る．

6502 のドライバを書くときの仕様書を兼ねる（整数演算だけで書いてある．PulseVoice.tick が1フレーム分）．
fc-rhythm-7key の src/sound.asm（voice_upd）はこれと同じ計算をする．

チャンネル: p1 p2 = 2A03 パルス / m1 m2 = MMC5 パルス / tri / noi / dmc．tk = 三角波へ割り込む打楽器
"""
import struct
from . import instruments as INS
from . import dpcm as DPCM

CPU_HZ = 1789772.7
FPS = 60.0988
CYC_PER_FRAME = CPU_HZ / FPS

# 周期表: 番号 0 = A1（55Hz）．パルスは MIDI-33，三角波は MIDI-21（同じ周期値で1オクターブ低く鳴るため）
PER = [min(2047, int(round(1789773.0 / (16 * 55.0 * 2 ** (i / 12.0)))) - 1) for i in range(100)]
VIB_STEP = (0, 3, 4, 3, 0, -3, -4, -3)          # 8 相．±4 が最大（×1/4）


def period_of(idx, q=0):
    """idx = 周期表の番号，q = 1/4 半音のずれ（正で高く）．表の隣との差を 1/4, 1/2, 1/2+1/4 だけ引く（6502 でシフトだけで計算できる形）"""
    idx += q >> 2
    fr = q & 3
    idx = max(0, min(98, idx))
    p = PER[idx]
    if fr:
        d = (p - PER[idx + 1]) & 255
        d2, d4 = d >> 1, d >> 2
        p -= (d4, d2, d2 + d4)[fr - 1]
    return p


def vib_delta(period, t, vib):
    """ビブラートの周期のずれ．t = 発音からのフレーム数（1 始まり）．周期に比例させるので音域によらず同じ深さに聞こえる"""
    if not vib:
        return 0
    delay, rate, depth = vib
    if t <= delay:
        return 0
    ph = ((t - delay) * rate) & 255
    d = period >> (9 - depth)                    # 深さ 1..4 → 周期の 1/256 .. 1/32
    s = VIB_STEP[ph >> 5]
    m = d if abs(s) == 4 else (d * 3) >> 2
    return m if s > 0 else -m if s < 0 else 0


def vol_scale(v, s):
    """音量 v（0-15）にチャンネル音量 s（0-15）を掛ける．0 でない入力は 1 以上を保つ"""
    if v == 0 or s == 0:
        return 0
    return max(1, (v * s + 7) // 15)


class PulseVoice:
    def __init__(self, base):
        self.base = base
        self.state = 0            # 0=無音 1=発音中 2=リリース
        self.last_hi = -1
        self.last0 = -1
        self.vol = 0

    def note_on(self, ev):
        if ev.get('slur') and self.state == 1:
            self.note = ev['midi']
            self.gate = ev['gate']
            return
        self.inst = INS.PULSE[ev['inst']]
        self.note = ev['midi']
        self.gate = ev['gate']
        self.scale = ev.get('vol', 15)
        self.det = ev.get('det', 0)
        self.step = 0
        self.time = 0
        self.state = 1

    def tick(self, w):
        """1フレーム分．w(addr, val) でレジスタへ書く"""
        if self.state == 0:
            if self.last0 != 0x30:
                w(self.base, 0x30)
                self.last0 = 0x30
            return
        ins = self.inst
        e = ins['env']
        vol, duty, arp = e[self.step]
        self.step += 1
        if self.step == len(e):
            self.step = ins['loop'] if ins['loop'] is not None else len(e) - 1
        self.time += 1
        if self.state == 1:
            self.vol = vol
            if self.gate > 0:
                self.gate -= 1
                if self.gate == 0:
                    self.state = 2
                    self.relc = ins['rel']
                    if ins['rel'] == 0:
                        self.vol = 0
                        self.state = 0
        else:
            self.vol = min(self.vol, vol)          # リリース中も元のエンベロープより大きくはしない
            self.relc -= 1
            if self.relc <= 0:
                self.relc = ins['rel']
                if self.vol <= 1:
                    self.vol = 0
                    self.state = 0
                else:
                    self.vol -= 1
        pt = ins['pitch']
        q = pt[min(self.time - 1, len(pt) - 1)] if pt else 0
        p = period_of(self.note - 33 + arp, q)
        p += vib_delta(p, self.time, ins['vib']) + self.det
        p = max(8, min(2047, p))
        r0 = (duty << 6) | 0x30 | vol_scale(self.vol, self.scale)
        if r0 != self.last0:
            w(self.base, r0)
            self.last0 = r0
        w(self.base + 2, p & 255)
        if (p >> 8) != self.last_hi:             # 上位が変わるときだけ書く（書くと位相が戻ってプチッと鳴る）
            self.last_hi = p >> 8
            w(self.base + 3, 0xF8 | (p >> 8))


class TriVoice:
    def __init__(self):
        self.on = False
        self.gate = 0
        self.drum = None
        self.last = None
        self.sounding = False

    def note_on(self, ev):
        if ev.get('slur') and self.on:
            self.note = ev['midi']
            self.gate = ev['gate']
            return
        self.inst = INS.TRI[ev['inst'] or 'tri']
        self.note = ev['midi']
        self.gate = ev['gate']
        if self.inst['maxlen']:
            self.gate = min(self.gate, self.inst['maxlen'])
        self.time = 0
        self.on = True

    def drum_on(self, name):
        self.drum = list(INS.TRIDRUM[name]['notes'])
        self.dpos = 0

    def tick(self, w):
        p = None
        if self.on:
            ins = self.inst
            a = ins['arp'][min(self.time, len(ins['arp']) - 1)]
            pt = ins['pitch']
            q = pt[min(self.time, len(pt) - 1)] if pt else 0
            self.time += 1
            p = period_of(self.note - 21 + a, q)
            p += vib_delta(p, self.time, ins['vib'])
            self.gate -= 1
            if self.gate <= 0:
                self.on = False
        if self.drum is not None:
            p = period_of(self.drum[self.dpos] - 21)
            self.dpos += 1
            if self.dpos == len(self.drum):
                self.drum = None
        if p is None:
            if self.sounding:
                w(0x4008, 0x80)                  # リニアカウンタを 0 にして止める（周期 0 にするとプチ音が出る）
                self.sounding = False
                self.last = None
            return
        p = max(2, min(2047, p))
        if not self.sounding:
            w(0x4008, 0xFF)
            self.sounding = True
        if p != self.last:
            w(0x400A, p & 255)
            w(0x400B, 0xF8 | (p >> 8))           # 三角波は書いても位相が戻らない
            self.last = p


class NoiseVoice:
    def __init__(self):
        self.seq = None

    def hit(self, name):
        self.seq = INS.NOISE[name]['seq']
        self.pos = 0
        self.first = True

    def tick(self, w):
        if self.seq is None:
            return
        if self.pos >= len(self.seq):
            w(0x400C, 0x30)
            self.seq = None
            return
        v, p, m = self.seq[self.pos]
        self.pos += 1
        w(0x400C, 0x30 | v)
        w(0x400E, (m << 7) | p)
        if self.first:
            w(0x400F, 0xF8)
            self.first = False


def run(song):
    """song = compiler.compile_song() の戻り値．戻り値: (events[(cycle, addr, val)], total_cycles, dpcm_bytes)"""
    ev = []
    cyc = [0]

    def w(addr, val):
        ev.append((cyc[0], addr, val & 255))
        cyc[0] += 30
    kit_bytes, kit_tab = DPCM.build(song.get('dmc_kit', 'std'))
    for a, v in ((0x4015, 0x0F), (0x5015, 3), (0x4017, 0x40), (0x4011, song.get('dac', 64)), (0x4000, 0x30), (0x4004, 0x30), (0x400C, 0x30), (0x5000, 0x30), (0x5004, 0x30),
                 (0x4001, 0x08), (0x4005, 0x08), (0x4008, 0x80), (0x5010, 0)):
        w(a, v)
    voices = dict(p1=PulseVoice(0x4000), p2=PulseVoice(0x4004), m1=PulseVoice(0x5000), m2=PulseVoice(0x5004))
    tri, noi = TriVoice(), NoiseVoice()
    by = {k: {} for k in ('p1', 'p2', 'm1', 'm2', 'tri', 'noi', 'dmc', 'tk')}
    for k in by:
        for e in song['chans'].get(k, []):
            f = e['f'] if isinstance(e, dict) else e[0]
            by[k].setdefault(f, []).append(e)
    for f in range(song['frames']):
        cyc[0] = int(f * CYC_PER_FRAME) + 2000
        for k in ('p1', 'p2', 'm1', 'm2'):
            for e in by[k].get(f, []):
                voices[k].note_on(e)
            voices[k].tick(w)
        for e in by['tri'].get(f, []):
            tri.note_on(e)
        for e in by['tk'].get(f, []):
            tri.drum_on(e[1])
        tri.tick(w)
        for e in by['noi'].get(f, []):
            noi.hit(e[1])
        noi.tick(w)
        for e in by['dmc'].get(f, []):
            if e[1] not in kit_tab:
                raise SystemExit('DPCM キット %s に %s は無い' % (song.get('dmc_kit', 'std'), e[1]))
            a, l = kit_tab[e[1]]
            w(0x4015, 0x0F); w(0x4010, 0x0F); w(0x4012, a); w(0x4013, l); w(0x4015, 0x1F)
    total = int(song['frames'] * CYC_PER_FRAME) + 4000
    return ev, total, kit_bytes


def write_log(path, events, total, dpcm, dpcm_at=0xC000):
    blob = bytes(dpcm_at - 0xC000) + bytes(dpcm)
    events = sorted(events, key=lambda e: e[0])
    with open(path, 'wb') as f:
        f.write(b'FCMLOG1\0')
        f.write(struct.pack('<III', len(events), total, len(blob)))
        f.write(blob)
        for c, a, v in events:
            f.write(struct.pack('<IHBB', c, a, v, 0))
