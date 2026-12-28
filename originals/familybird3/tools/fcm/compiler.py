#!/usr/bin/env python3
"""曲コンパイラ: songs/*.py（SONG = dict(...)）→ フレーム単位の発音列（driver.run の入力）と，診断用の中間表現．

SONG の項目:
  title, bpm, seq="intro A B ..."（セクション名の並び）, sections={名前: dict(...)}
  beats=4（1小節の拍数）, swing=0.5（8分の跳ね．0.5=ストレート 0.58=軽く 0.667=三連）, swing_unit=8（16 にすると16分を跳ねる）
  kit=dict(noi={...}, tk={...}, dmc={...})（ステップ文字の割当の上書き）, dmc_kit='std'|'punch'|'soft'|'latin', dac=64（$4011 の初期値）
  roles=dict(lead='p1', sub='p2', bass='tri')（診断で主旋律・副旋律・ベースとみなすトラック）
  loop_from='A'（ループで戻るセクション．記録用）
セクションの項目:
  bars, bpm（ここから変える）, beats, swing, steps（ドラムのステップ記法の1小節の分割数．既定 beats*4）, transpose（半音）
  p1 p2 m1 m2 tri : MML（文字列，または重ねる文字列のリスト）
  noi dmc tk      : ステップ記法（"k...s..."）または MML 風（長さ付き: "k8 s8 h16 h16"）
  key p1a p1b     : fc-rhythm-7key 互換（key は和音可．p2/m1/m2 へ自動で割り振る．p1b を p1 として鳴らす）
  echo=[dict(src='p1', dst='m1', frames=9, vol=6, det=1, inst=None)]  … 2チャンネルエコー（src を遅らせて dst へ）

MML:
  c d e f g a b（+ # - で半音） 長さ 1 2 4 8 16 32／3連は 12 24 6／付点 .   r=休符  ^=タイ  &=次の音へスラー（鳴らし直さない）
  oN > <  lN  qN（ゲート 1-8．8=切らない）  @名前（音色）  vN（音量 0-15）  KN（移調 K+2 K-3 K0）  DN（周期のずらし D1 D-1 D0）
  'c = 装飾音（3フレームだけ鳴らして次の音へ）   [ceg]4 = 和音（key トラックのみ）   | は無視
  EN,V = 1チャンネルエコー（N フレーム遅れの自分の音を，音の切れ目に音量 V で鳴らす．E0 で解除）
"""
import os, sys, math, importlib.util
from fractions import Fraction
from . import instruments as INS
from . import dpcm as DPCM

FPS = 60.0988
TPQ = 48
SEMI = {'c': 0, 'd': 2, 'e': 4, 'f': 5, 'g': 7, 'a': 9, 'b': 11}
KEYDRUM = {'K': 'kick', 'N': 'snare', 'T': 'tom_h', 'Y': 'tom_l'}


class MMLError(Exception):
    pass


def parse_mml(s, poly=False):
    """戻り値: (events, 全長 tick)．event = dict(t, dur, midi, inst, q, vol, slur, det, grace, echo, kind)"""
    i, n = 0, len(s)
    octave, deflen, q, inst, vol, tr, det = 4, 24, 7, None, 15, 0, 0
    echo = None
    pos = 0
    ev = []
    last = None
    slur_next = False
    grace = False
    flags = {}

    def num(signed=False):
        nonlocal i
        j = i
        if signed and j < n and s[j] in '+-':
            j += 1
        while j < n and s[j].isdigit():
            j += 1
        if j == i:
            raise MMLError('数値が必要: %r' % s[max(0, i - 10):i + 10])
        v = int(s[i:j])
        i = j
        return v

    def read_len():
        nonlocal i
        j = i
        while j < n and s[j].isdigit():
            j += 1
        if j > i:
            d = int(s[i:j])
            if 192 % d:
                raise MMLError('長さ %d は使えない' % d)
            ticks = 192 // d
        else:
            ticks = deflen
        i = j
        add = ticks
        while i < n and s[i] == '.':
            add //= 2
            ticks += add
            i += 1
        return ticks

    def read_pitch():
        nonlocal i, octave
        while i < n and s[i] in '<> ':
            if s[i] != ' ':
                octave += 1 if s[i] == '>' else -1
            i += 1
        c = s[i]
        if c not in SEMI:
            raise MMLError('音名が必要: %r' % s[max(0, i - 10):i + 10])
        m = 12 * (octave + 1) + SEMI[c]
        i += 1
        while i < n and s[i] in '+-#':
            m += -1 if s[i] == '-' else 1
            i += 1
        return m + tr
    while i < n:
        c = s[i]
        if c in ' \t\n|':
            i += 1
        elif c == 'o':
            i += 1; octave = num()
        elif c == '>':
            octave += 1; i += 1
        elif c == '<':
            octave -= 1; i += 1
        elif c == 'l':
            i += 1; deflen = read_len()
        elif c == 'q':
            i += 1; q = num()
        elif c == 'v':
            i += 1; vol = num()
        elif c == 'K' and not poly:
            i += 1; tr = num(True)
        elif c == 'D' and not poly:
            i += 1; det = num(True)
        elif c == 'E' and not poly:
            i += 1
            d = num()
            if d:
                if s[i] != ',':
                    raise MMLError('E は E遅延,音量')
                i += 1
                echo = (d, num())
            else:
                echo = None
        elif c == '@':
            j = i + 1
            while j < n and (s[j].isalnum() or s[j] == '_'):
                j += 1
            inst = s[i + 1:j]
            i = j
        elif c == 'r':
            i += 1
            pos += read_len()
            last = None
        elif c == '^':
            i += 1
            d = read_len()
            if last is not None:
                for e in last:
                    e['dur'] += d
            pos += d
        elif c == '&':
            slur_next = True; i += 1
        elif c == "'":
            grace = True; i += 1
        elif poly and c in '~!?{}=':
            if c == '=':
                flags['lane'] = int(s[i + 1]); i += 2
            else:
                if c == '~': flags['hold'] = True
                elif c == '!': flags['ghost'] = True
                elif c == '?': flags['demo'] = True
                i += 1
        elif c in SEMI or (poly and (c == '[' or c in 'SUDZKNTY')):
            mids, kind = [], 'p'
            if c == '[':
                i += 1
                while True:
                    while s[i] in ' <>':
                        if s[i] != ' ':
                            octave += 1 if s[i] == '>' else -1
                        i += 1
                    if s[i] == ']':
                        break
                    mids.append(read_pitch())
                i += 1
            elif c in SEMI:
                mids.append(read_pitch())
            else:
                kind = c
                mids.append(None)
                i += 1
            if grace:
                ev.append(dict(t=pos, dur=0, midi=mids[0], inst=inst, q=8, vol=vol, slur=False, det=det, grace=True, echo=None, kind=kind))
                grace = False
                continue
            d = read_len()
            grp = []
            for m in mids:
                e = dict(t=pos, dur=d, midi=m, inst=inst, q=q, vol=vol, slur=slur_next, det=det, grace=False, echo=echo, kind=kind, hold=flags.get('hold', False))
                ev.append(e)
                grp.append(e)
            last = grp
            pos += d
            slur_next = False
            flags = {}
        else:
            raise MMLError('解釈できない文字 %r: %r' % (c, s[max(0, i - 12):i + 12]))
    return ev, pos


def parse_drum(s, table, step_ticks):
    """ステップ記法（1文字1ステップ，. = 休み）または MML 風（文字＋長さ）．戻り値: ([(tick, 名前)], 全長 tick)"""
    ev, pos = [], 0
    if any(ch.isdigit() for ch in s):
        i, n = 0, len(s)
        deflen = 12
        while i < n:
            c = s[i]
            if c in ' \t\n|':
                i += 1
                continue
            i += 1
            j = i
            while j < n and s[j].isdigit():
                j += 1
            d = 192 // int(s[i:j]) if j > i else deflen
            i = j
            add = d
            while i < n and s[i] == '.':
                add //= 2; d += add; i += 1
            if c == 'l':
                deflen = d
                continue
            if c != 'r':
                if c not in table:
                    raise MMLError('ドラム文字 %r は未定義' % c)
                ev.append((pos, table[c]))
            pos += d
        return ev, pos
    for c in s:
        if c in ' |\n\t':
            continue
        if c != '.':
            if c not in table:
                raise MMLError('ドラム文字 %r は未定義' % c)
            ev.append((pos, table[c]))
        pos += step_ticks
    return ev, pos


class Song:
    def __init__(self, spec):
        self.spec = spec
        self.title = spec['title']
        kit = {k: dict(v) for k, v in INS.DEFAULT_KIT.items()}
        for k, v in (spec.get('kit') if isinstance(spec.get('kit'), dict) else {}).items():
            kit[k].update(v)
        self.kit = kit
        self.build()

    def build(self):
        sp = self.spec
        tick = 0
        bpm = sp['bpm']
        fpb = sp.get('fpb')               # FamilyBird3 で追加: 1拍のフレーム数（整数）．指定すると拍の頭が必ず整数フレームに乗る（曲データの圧縮が効く）
        beats0 = sp.get('beats', 4)
        self.segs = []            # (tick0, frame0, frames/tick, swing, pair)
        self.marks = []
        tracks = {k: [] for k in ('p1', 'p2', 'm1', 'm2', 'key', 'tri', 'noi', 'dmc', 'tk')}
        self.echoes = []
        f = Fraction(0) if fpb else 0.0
        self.bar_ticks = []
        for name in sp['seq'].split():
            sec = sp['sections'][name]
            bpm = sec.get('bpm', bpm)
            beats = sec.get('beats', beats0)
            L = int(round(sec['bars'] * beats * TPQ))
            sw = sec.get('swing', sp.get('swing', 0.5))
            pair = TPQ if sp.get('swing_unit', 8) == 8 else TPQ // 2
            fpt = 60.0 * FPS / (bpm * TPQ)
            if 'fpb' in sec or ('bpm' not in sec and fpb):
                fpb = sec.get('fpb', fpb)
                fpt = Fraction(fpb, TPQ)
                bpm = 60.0 * FPS / fpb
                f = Fraction(f)
            elif 'bpm' in sec:
                fpb = None
            self.segs.append((tick, f, fpt, sw, pair))
            self.marks.append((tick, name, beats, bpm))
            for b in range(int(round(sec['bars']))):
                self.bar_ticks.append((tick + b * beats * TPQ, beats))
            steps = sec.get('steps', beats * 4)
            step_ticks = beats * TPQ // steps
            trn = sec.get('transpose', sp.get('transpose', 0))

            def add(trk, src, kind):
                if not src:
                    return
                for part in (src if isinstance(src, (list, tuple)) else [src]):
                    try:
                        if kind == 'mml':
                            ev, ln = parse_mml(part, poly=(trk == 'key'))
                        else:
                            ev, ln = parse_drum(part, self.kit[trk], step_ticks)
                    except MMLError as e:
                        raise SystemExit('%s / セクション %s / %s: %s' % (self.title, name, trk, e))
                    if ln != L:
                        raise SystemExit('%s / セクション %s / %s: 長さ %.3f 小節 ≠ %s 小節' % (self.title, name, trk, ln / (beats * TPQ), sec['bars']))
                    for e in ev:
                        if kind == 'mml':
                            e = dict(e)
                            e['t'] += tick
                            if e['midi'] is not None:
                                e['midi'] += trn
                            e['sec'] = name
                        else:
                            e = (e[0] + tick, e[1])
                        tracks[trk].append(e)
            for trk in ('p1', 'p2', 'm1', 'm2', 'tri', 'key'):
                add(trk, sec.get(trk), 'mml')
            if 'p1' not in sec:
                add('p1', sec.get('p1b', sec.get('p1a')), 'mml')
            for trk in ('noi', 'dmc', 'tk'):
                add(trk, sec.get(trk), 'drum')
            for ec in sec.get('echo', []):
                self.echoes.append(dict(ec, t0=tick, t1=tick + L))
            tick += L
            f += L * fpt
        self.total_ticks = tick
        self.end_frame_f = f
        for k in tracks:
            tracks[k].sort(key=lambda e: e['t'] if isinstance(e, dict) else e[0])
        self.tracks = tracks

    def frame(self, tick):
        seg = self.segs[0]
        for s in self.segs:
            if s[0] <= tick:
                seg = s
        t0, f0, fpt, sw, pair = seg
        rel = tick - t0
        base = rel // pair * pair
        if isinstance(fpt, Fraction):           # 整数フレーム指定: 分数で正確に計算し，0.5 は切り上げる
            sw = Fraction(sw).limit_denominator(200)
            p = Fraction(rel - base, pair)
            p2 = p * sw * 2 if p < Fraction(1, 2) else sw + (p - Fraction(1, 2)) * (1 - sw) * 2
            return int(math.floor(f0 + (base + p2 * pair) * fpt + Fraction(1, 2)))
        p = (rel - base) / float(pair)
        if p < 0.5:
            p2 = p * (sw / 0.5)
        else:
            p2 = sw + (p - 0.5) * ((1 - sw) / 0.5)
        return int(round(f0 + (base + p2 * pair) * fpt))

    def compile(self, lead=30, tail=60):
        """戻り値: driver.run 用の dict．lead = 先頭の無音フレーム"""
        ch = {k: [] for k in ('p1', 'p2', 'm1', 'm2', 'tri', 'noi', 'dmc', 'tk')}

        def conv(evs):
            out = []
            pend_grace = None
            for k, e in enumerate(evs):
                if e.get('kind', 'p') != 'p':
                    continue
                fr = self.frame(e['t']) + lead
                if e['grace']:
                    pend_grace = e
                    continue
                fe = self.frame(e['t'] + e['dur']) + lead
                if pend_grace is not None:
                    out.append(dict(f=fr, gate=3, midi=pend_grace['midi'], inst=e['inst'], vol=e['vol'], slur=False, det=e['det'], end=fr + 3, echo=None))
                    fr += 3
                    pend_grace = None
                full = max(1, fe - fr)
                gate = full if e['q'] >= 8 else max(1, int(full * e['q'] / 8.0))
                out.append(dict(f=fr, gate=gate, midi=e['midi'], inst=e['inst'], vol=e['vol'], slur=e['slur'], det=e['det'], end=fe, echo=e['echo']))
            return out
        for trk in ('p1', 'p2', 'm1', 'm2', 'tri'):
            ch[trk] = conv(self.tracks[trk])
        for trk in ('p1', 'p2', 'm1', 'm2'):
            for e in ch[trk]:
                if not e['inst']:
                    e['inst'] = 'lead'
                if e['inst'] not in INS.PULSE:
                    raise SystemExit('%s: 未定義の音色 @%s' % (self.title, e['inst']))
            ch[trk] = self.self_echo(ch[trk])
        for e in ch['tri']:
            if e['inst'] not in INS.TRI:
                e['inst'] = 'tri'
        # key（和音あり）→ p2 / m1 / m2 へ割り振る
        keyev = conv([e for e in self.tracks['key']])
        free = {'p2': -1, 'm1': -1, 'm2': -1}
        for e in keyev:
            cand = [k for k in free if not ch[k] or free[k] <= e['f']] or list(free)
            k = min(cand, key=lambda k: free[k])
            if not e['inst'] or e['inst'] not in INS.PULSE:
                e['inst'] = 'lead'
            ch[k].append(e)
            free[k] = e['f'] + e['gate'] + 4
        for e in self.tracks['key']:
            if e.get('kind', 'p') in KEYDRUM:
                ch['dmc'].append((self.frame(e['t']) + lead, KEYDRUM[e['kind']]))
            elif e.get('kind', 'p') in 'SUDZ' and e['kind'] != 'p':
                ch['noi'].append((self.frame(e['t']) + lead, 'scr_d' if e['kind'] == 'D' else 'scr_u'))
        # 2チャンネルエコー
        for ec in self.echoes:
            f0, f1 = self.frame(ec['t0']) + lead, self.frame(ec['t1']) + lead
            for e in list(ch[ec['src']]):
                if f0 <= e['f'] < f1:
                    ins = ec.get('inst') or 'ech%d' % INS.sustain_duty(e['inst'])
                    ch[ec['dst']].append(dict(f=e['f'] + ec['frames'], gate=e['gate'], midi=e['midi'], inst=ins, vol=ec.get('vol', 6), slur=False, det=ec.get('det', 0), end=e['end'] + ec['frames'], echo=None))
        for trk in ('noi', 'dmc', 'tk'):
            ch[trk] += [(self.frame(t) + lead, nm) for t, nm in self.tracks[trk]]
        for k in ch:
            ch[k].sort(key=lambda e: e['f'] if isinstance(e, dict) else e[0])
        # 同じチャンネルで次の音にかぶるゲートを詰める
        for trk in ('p1', 'p2', 'm1', 'm2', 'tri'):
            evs = ch[trk]
            for a, b in zip(evs, evs[1:]):
                if b['f'] > a['f']:
                    a['gate'] = min(a['gate'], b['f'] - a['f'])
        frames = int(round(self.end_frame_f)) + lead + tail
        return dict(title=self.title, frames=frames, chans=ch, dmc_kit=self.spec.get('dmc_kit', 'std'), dac=self.spec.get('dac', 64), lead=lead,
                    marks=[(self.frame(t) + lead, nm) for t, nm, b, bpm in self.marks])

    @staticmethod
    def self_echo(evs):
        """1チャンネルエコー: 音の切れ目（ゲートの終わり〜次の音）に，N フレーム前の自分の音を小さく鳴らす"""
        if not any(e['echo'] for e in evs):
            return evs
        out = list(evs)
        for k, e in enumerate(evs):
            if not e['echo']:
                continue
            d, v = e['echo']
            g0 = e['f'] + e['gate'] + 1
            g1 = evs[k + 1]['f'] if k + 1 < len(evs) else e['end'] + d
            if g1 - g0 < 3:
                continue
            for s in evs[max(0, k - 8):k + 1]:
                a, b = max(g0, s['f'] + d), min(g1, s['f'] + d + s['gate'])
                if b - a >= 2:
                    out.append(dict(f=a, gate=b - a, midi=s['midi'], inst='ech%d' % INS.sustain_duty(s['inst']), vol=max(1, v * s['vol'] // 15), slur=False, det=s['det'], end=b, echo=None))
        out.sort(key=lambda x: x['f'])
        return out

    # ---- 診断用の中間表現（tools/ir.py と同じ形）
    def ir(self):
        sp = self.spec
        roles = sp.get('roles') or (dict(lead='key', sub='p1', bass='tri') if self.tracks['key'] else dict(lead='p1', sub='p2', bass='tri'))

        def conv(trk):
            evs = self.tracks.get(trk, [])
            if trk == 'key':                    # 和音は最高音を旋律とみなす
                top = {}
                for e in evs:
                    if e.get('kind', 'p') != 'p':
                        continue
                    if e['t'] not in top or e['midi'] > top[e['t']]['midi']:
                        top[e['t']] = e
                evs = sorted(top.values(), key=lambda e: e['t'])
            return [dict(t=e['t'] / 12.0, d=e['dur'] / 12.0, midi=e['midi'], inst=e['inst'], q=e['q']) for e in evs if not e.get('grace') and e.get('midi') is not None]
        tr = {r: conv(t) for r, t in roles.items()}
        for t in ('p1', 'p2', 'm1', 'm2'):
            if t not in roles.values() and self.tracks[t]:
                tr['x_' + t] = conv(t)
        beats = sp.get('beats', 4)
        noi = [(t / 12.0, INS.NOISE_CLASS[nm]) for t, nm in self.tracks['noi']]
        dmc = [(t / 12.0, DPCM.DMC_CLASS[nm]) for t, nm in self.tracks['dmc']] + [(t / 12.0, INS.TRIDRUM_CLASS[nm]) for t, nm in self.tracks['tk']]
        echo_t = sum(ec['t1'] - ec['t0'] for ec in self.echoes if ec['dst'] == roles.get('sub'))
        return dict(name=self.title, src='lab', arp_exempt=bool(sp.get('arp_exempt')), bpm=sp['bpm'], swing=sp.get('swing', 0.5), bars=self.total_ticks / float(beats * TPQ), beats_per_bar=beats, loop=True, intro_bars=0,
                    tracks=tr, drums=dict(noi=noi, dmc=dmc), roles=dict(sub_echo=echo_t / float(self.total_ticks or 1)))


def load_spec(path):
    d = os.path.dirname(os.path.abspath(path))          # FamilyBird3 で追加: 曲ファイルと同じフォルダの common.py を import できるようにする
    if d not in sys.path:
        sys.path.insert(0, d)
    sp = importlib.util.spec_from_file_location('song_' + os.path.basename(path)[:-3], path)
    m = importlib.util.module_from_spec(sp)
    sp.loader.exec_module(m)
    if 'fpb' in m.SONG:                                  # FamilyBird3 で追加: fpb（1拍のフレーム数）から bpm を入れる
        m.SONG['bpm'] = round(60.0 * FPS / m.SONG['fpb'], 1)
    return m.SONG


def load_ir(path):
    return Song(load_spec(path)).ir()
