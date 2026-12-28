#!/usr/bin/env python3
"""曲コンパイラ: songs/*.py（MML 風の記述）→ build/song_N.asm, build/songlist.asm, build/inst.asm, build/songs.json

時間はすべて NTSC フレーム（60.0988Hz）へ丸めて出力する（伴奏と譜面が同じ時間軸）．
1拍 = 48 tick．先頭に LEAD フレームの助走を置く．

MML（自作書式）:
  c d e f g a b (+/- 半音) [長さ(1,2,4,8,16,32,3連は 12,24 等)][.]  r=休符  ^=タイ
  oN > <  lN  qN(ゲート 1-8)  @名前(音色，後ろに空白)  [ceg]4=和音  | は無視
 キー音トラックのみ:
  ~音=長押し  !音=ゴースト(自動で鳴る)  ?音=お手本(オートプレイ時のみ鳴る)  {..}=スライド  =N音=レーン指定
  S=円盤(向き自由) U=円盤↑ D=円盤↓ Z=円盤回し続け(長さ)  K=キック N=スネア T=タム高 Y=タム低

2026-12-27 追加（音色の列・ピッチ列などの拡張）:
  SONG の項目: swing=0.5（8分の跳ね．0.667 で三連）, kit='lab'（ドラムのステップ文字を fcm_instruments.DEFAULT_KIT で解釈），
               dmc_kit='std'|'punch'|'band'（DPCM キット．キー音ドラムにも効く．band は k s t m l），swing_unit=8|16，transpose（曲全体の移調．セクションの指定が優先）
  max_silence=秒（曲の中の意図した全休止の長さの上限．検査がこの長さまでの無音を許す．既定 0）
  セクションの項目に beats（1小節の拍数．既定 4．2/4 や 5/4 の小節を挟める）
  セクションの項目: tk（三角波へ割り込む打楽器．noi と同じストリームに混ぜて出力），steps（ステップ記法の1小節の分割数），transpose（半音）
  音色: 旧来の10種（LEGACY）＋ fcm_instruments.PULSE（名前が重なるものは旧来を優先）．使われた音色だけを ROM に入れる
  三角波: tri トラックで @tri @tstac @tpop @tscoop @tfall @tvib が使える
"""
import os, sys, json, importlib.util, glob, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fcm_instruments as LAB
import fcm_dpcm

ROOT = os.path.join(os.path.dirname(__file__), '..')
B = os.path.join(ROOT, 'build')
FPS = 60.0988
TPQ = 48
LEAD = 150
MINGAP = 12          # 同一レーンの最小間隔（フレーム）: 速度x1 で 24px
TAIL = 150
QWIN = 135           # 速度x1 での先読み（27行=108フレーム）＋判定の猶予．この区間に同一レーン16件まで

# ---- 音色（パルス系）: env は (音量, デューティ, ピッチ修飾 0/1=+12/2=+7/3=+24) の列．最後の値で保持
LEGACY = {
    'lead':  dict(env=[(12, 2, 0), (15, 2, 0), (14, 2, 0), (13, 2, 0), (12, 2, 0), (11, 2, 0), (10, 2, 0)], rel=2, vib=1),
    'pluck': dict(env=[(15, 1, 0), (13, 1, 0), (11, 1, 0), (9, 1, 0), (8, 1, 0), (7, 1, 0), (6, 1, 0), (5, 1, 0), (4, 1, 0), (4, 1, 0), (3, 1, 0), (3, 1, 0), (2, 1, 0), (2, 1, 0), (1, 1, 0), (1, 1, 0), (0, 1, 0)], rel=1, vib=0),
    'bell':  dict(env=[(15, 0, 1), (14, 0, 0), (12, 0, 1), (11, 0, 0), (10, 0, 0), (9, 0, 0), (8, 0, 0), (7, 0, 0), (6, 0, 0), (6, 0, 0), (5, 0, 0), (5, 0, 0), (4, 0, 0), (4, 0, 0), (3, 0, 0), (3, 0, 0), (2, 0, 0), (2, 0, 0), (1, 0, 0), (1, 0, 0), (0, 0, 0)], rel=1, vib=0),
    'organ': dict(env=[(9, 2, 0), (12, 2, 0), (12, 2, 0), (11, 2, 0)], rel=1, vib=0),
    'brass': dict(env=[(6, 1, 0), (9, 1, 0), (12, 1, 0), (14, 1, 0), (13, 1, 0), (12, 1, 0), (11, 1, 0)], rel=2, vib=1),
    'stab':  dict(env=[(15, 2, 0), (14, 2, 0), (12, 1, 0), (9, 1, 0), (6, 1, 0), (3, 1, 0), (0, 1, 0)], rel=1, vib=0),
    'pad':   dict(env=[(4, 2, 0), (5, 2, 0), (6, 2, 0), (6, 2, 0), (5, 2, 0)], rel=3, vib=0),
    'arp':   dict(env=[(8, 0, 0), (7, 0, 0), (5, 0, 0), (4, 0, 0), (3, 0, 0), (2, 0, 0), (2, 0, 0), (1, 0, 0), (0, 0, 0)], rel=1, vib=0),
    'chip':  dict(env=[(13, 3, 3), (12, 1, 0), (11, 1, 0), (10, 1, 0), (9, 1, 0), (8, 1, 0)], rel=2, vib=1),
    'echo':  dict(env=[(5, 1, 0), (5, 1, 0), (4, 1, 0), (3, 1, 0), (2, 1, 0), (1, 1, 0), (0, 1, 0)], rel=1, vib=0),
}
PMOD = (0, 12, 7, 24)
INST = {}
for _n, _v in LEGACY.items():       # 旧来の音色を新しい形（音量, デューティ, 半音）へ．旧ビブラート（±2 周期・16フレーム周期）は (14, 16, 2) で近似
    # デューティ 75% は 25% の反転で同じ音色なので 25% にする
    INST[_n] = dict(env=[(v, 1 if d == 3 else d, PMOD[p]) for v, d, p in _v['env']], loop=None, rel=_v['rel'], pitch=None, vib=(14, 16, 2) if _v['vib'] else None)
for _n, _v in LAB.PULSE.items():
    if _n not in INST:
        INST[_n] = _v
INST_ID = {}                        # 使われた音色だけに番号を振る（main で決める）
TRI_ID = {n: i for i, n in enumerate(LAB.TRI)}
TRIDRUM_ID = {n: i for i, n in enumerate(LAB.TRIDRUM)}
LEGACY_NOISE = {'h': 0, 'o': 1, 's': 2, 'c': 3}
LABNOISE_ID = {}                    # fcm_instruments.NOISE のうち使われたもの → 効果番号（6 から）
NOISE_ID = LEGACY_NOISE                            # 伴奏ノイズ（旧来の文字）
DMC_ID = {'k': 0, 's': 1, 't': 2, 'l': 3}          # 伴奏 DMC
KEYDRUM = {'K': 0, 'N': 1, 'T': 2, 'Y': 3}         # キー音ドラム（DMC サンプル番号）
SEMI = {'c': 0, 'd': 2, 'e': 4, 'f': 5, 'g': 7, 'a': 9, 'b': 11}

KIND_PULSE, KIND_DMC, KIND_NOISE = 0x00, 0x40, 0x80
T_TAP, T_HOLD, T_UP, T_DN, T_DEMO, T_SLIDE, T_GHOST, T_JAMON, T_JAMOFF, T_NOP, T_END = 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 15


class MMLError(Exception):
    pass


def parse_mml(s, key=False):
    """戻り値: (events, total_ticks)．event = dict(t, dur, midi|None, inst, gate, kind, flags...)"""
    i, n = 0, len(s)
    octave, deflen, q, inst = 4, 24, 7, None
    pos = 0
    ev = []
    hold = ghost = demo = slide = False
    lane = None
    last = None

    def read_len():
        nonlocal i
        j = i
        while j < n and s[j].isdigit():
            j += 1
        if j > i:
            d = int(s[i:j])
            if 192 % d:
                raise MMLError('bad length %d' % d)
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
        while i < n and s[i] in '<>':
            octave += 1 if s[i] == '>' else -1
            i += 1
        c = s[i]
        if c not in SEMI:
            raise MMLError('note expected at %d: %r' % (i, s[max(0, i - 10):i + 10]))
        m = 12 * (octave + 1) + SEMI[c]
        i += 1
        while i < n and s[i] in '+-#':
            m += -1 if s[i] == '-' else 1
            i += 1
        return m

    while i < n:
        c = s[i]
        if c in ' \t\n|':
            i += 1
        elif c == 'o':
            i += 1
            octave = int(s[i])
            i += 1
        elif c == '>':
            octave += 1
            i += 1
        elif c == '<':
            octave -= 1
            i += 1
        elif c == 'l':
            i += 1
            deflen = read_len()
        elif c == 'q':
            i += 1
            q = int(s[i])
            i += 1
        elif c == '@':
            j = i + 1
            while j < n and (s[j].isalnum() or s[j] == '_'):
                j += 1
            inst = s[i + 1:j]
            if inst not in INST and inst not in LAB.TRI:
                raise MMLError('unknown inst ' + inst)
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
        elif c == '~':
            hold = True
            i += 1
        elif c == '!':
            ghost = True
            i += 1
        elif c == '?':
            demo = True
            i += 1
        elif c == '{':
            slide = True
            i += 1
        elif c == '}':
            slide = False
            i += 1
        elif c == '=':
            lane = int(s[i + 1])
            i += 2
        elif c in SEMI or c == '[' or (key and c in 'SUDZKNTY'):
            mids = []
            kind = 'p'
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
            d = read_len()
            grp = []
            for m in mids:
                e = dict(t=pos, dur=d, midi=m, inst=inst, q=q, kind=kind, hold=hold or kind == 'Z', ghost=ghost, demo=demo,
                         slide=slide and kind == 'p', lane=lane, chord=len(mids))
                ev.append(e)
                grp.append(e)
            last = grp
            pos += d
            hold = ghost = demo = False
            lane = None
        else:
            raise MMLError('bad char %r at %d: %r' % (c, i, s[max(0, i - 12):i + 12]))
    return ev, pos


def parse_steps(s, table, step=12):
    ev = []
    pos = 0
    for c in s:
        if c in ' |\n\t':
            continue
        if c != '.':
            if c not in table:
                raise MMLError('bad step %r' % c)
            ev.append(dict(t=pos, id=table[c]))
        pos += step
    return ev, pos


class _Lazy:
    """文字 → 番号の表（使われた時に番号を振る）"""
    def __init__(self, fn, keys):
        self.fn, self.keys = fn, keys

    def __contains__(self, c):
        return c in self.keys

    def __getitem__(self, c):
        return self.fn(c)


class Song:
    def __init__(self, spec, index):
        self.spec = spec
        self.index = index
        self.title = spec['title']
        self.build_timeline()

    def build_timeline(self):
        sp = self.spec
        tick = 0
        self.tempo = []            # (tick, bpm)
        bpm = sp['bpm']
        tracks = {k: [] for k in ('key', 'p1a', 'p1b', 'tri', 'noi', 'dmc')}
        self.swing = sp.get('swing', 0.5)
        lab = sp.get('kit') == 'lab'
        kitname = sp.get('dmc_kit', 'std')
        dk = {'std': 0, 'punch': 4, 'band': 8}[kitname]
        self.dmc_base = dk
        self.keydrum = {'K': 8, 'N': 9, 'T': 10, 'Y': 12} if kitname == 'band' else {k: v + dk for k, v in KEYDRUM.items()}
        if lab:
            def noise_tab(c):
                nm = LAB.DEFAULT_KIT['noi'][c]
                return LABNOISE_ID.setdefault(nm, 6 + len(LABNOISE_ID))
            ntab = _Lazy(noise_tab, LAB.DEFAULT_KIT['noi'])
            ttab = {c: 0x40 + TRIDRUM_ID[nm] for c, nm in LAB.DEFAULT_KIT['tk'].items()}
        else:
            ntab, ttab = NOISE_ID, {}
        dtab = {'k': 8, 's': 9, 't': 10, 'm': 11, 'l': 12} if kitname == 'band' else {c: v + dk for c, v in DMC_ID.items()}
        base_tr = sp.get('transpose', 0)
        self.swing_pair = TPQ if sp.get('swing_unit', 8) == 8 else TPQ // 2
        self.jams = []
        self.marks = []
        for name in sp['seq'].split():
            sec = sp['sections'][name]
            bpm = sec.get('bpm', bpm)
            self.tempo.append((tick, bpm))
            beats = sec.get('beats', 4)
            L = int(round(sec['bars'] * beats * TPQ))
            self.marks.append((tick, name))

            def add(trk, src, parser, **kw):
                if not src:
                    return
                for part in (src if isinstance(src, (list, tuple)) else [src]):
                    try:
                        ev, ln = parser(part, **kw)
                    except MMLError as e:
                        raise SystemExit('%s / section %s / %s: %s' % (self.title, name, trk, e))
                    if ln != L:
                        raise SystemExit('%s / section %s / %s: 長さ %d tick（%.2f 小節）≠ %d 小節' % (self.title, name, trk, ln, ln / float(beats * TPQ), sec['bars']))
                    for e in ev:
                        e = dict(e)
                        e['t'] += tick
                        if trn and e.get('midi') is not None:
                            e['midi'] += trn
                        tracks[trk].append(e)
            trn = sec.get('transpose', base_tr)
            st = int(beats * TPQ) // sec.get('steps', int(beats * 4))
            add('key', sec.get('key'), parse_mml, key=True)
            add('p1a', sec.get('p1a'), parse_mml)
            add('p1b', sec.get('p1b', sec.get('p1a')), parse_mml)
            add('tri', sec.get('tri'), parse_mml)
            add('noi', sec.get('noi'), lambda s: parse_steps(s, ntab, st))
            add('noi', sec.get('tk'), lambda s: parse_steps(s, ttab, st))
            add('dmc', sec.get('dmc'), lambda s: parse_steps(s, dtab, st))
            if 'jam' in sec:
                j = sec['jam']
                sc, _ = parse_mml(j['scale'])
                assert len(sc) == 7, 'jam scale は7音'
                self.jams.append(dict(t0=tick + int(j['beat'] * TPQ), t1=tick + int((j['beat'] + j['beats']) * TPQ),
                                      scale=[e['midi'] for e in sc], inst=j.get('inst', 'bell')))
            tick += L
        self.total_ticks = tick
        for k in tracks:
            tracks[k].sort(key=lambda e: e['t'])
        self.tracks = tracks
        # tick → frame
        self._seg = []
        f = float(LEAD)
        for i, (t0, b) in enumerate(self.tempo):
            self._seg.append((t0, f, 3600.0 * FPS / 60.0 / (b * TPQ)))
            t1 = self.tempo[i + 1][0] if i + 1 < len(self.tempo) else tick
            f += (t1 - t0) * self._seg[-1][2]
        self.end_frame = int(round(f)) + TAIL

    def frame(self, tick):
        seg = self._seg[0]
        for s in self._seg:
            if s[0] <= tick:
                seg = s
        rel = tick - seg[0]
        if self.swing != 0.5:                 # 1拍（48 tick．swing_unit=16 なら半拍）の中で，裏を後ろへずらす
            PR = self.swing_pair
            base = rel // PR * PR
            p = (rel - base) / float(PR)
            p = p * (self.swing / 0.5) if p < 0.5 else self.swing + (p - 0.5) * ((1 - self.swing) / 0.5)
            rel = base + p * PR
        return int(round(seg[1] + rel * seg[2]))

    # ---- 伴奏
    def tonal_stream(self, trk, tri=False):
        out = []
        prev = 0
        cur_inst = None

        def emit(fr, a, b):
            nonlocal prev
            dt = fr - prev
            while dt > 255:
                out.extend([255, 0xFD, 0])
                dt -= 255
            out.extend([dt, a, b])
            prev = fr
        evs = self.tracks[trk]
        log = []
        for k, e in enumerate(evs):
            fr = self.frame(e['t'])
            fe = self.frame(e['t'] + e['dur'])
            gate = max(1, int((fe - fr) * e['q'] / 8.0))
            if k + 1 < len(evs):
                gate = min(gate, max(1, self.frame(evs[k + 1]['t']) - fr)) if evs[k + 1]['t'] > e['t'] else gate
            gate = min(gate, 255)
            if not tri:
                ins = e['inst'] if e['inst'] in INST else 'pad'
                if ins != cur_inst:
                    emit(fr, 0xFE, INST_ID[ins])
                    cur_inst = ins
                idx = e['midi'] - 33
            else:
                ins = e['inst'] if e['inst'] in LAB.TRI else 'tri'
                if ins != cur_inst:
                    emit(fr, 0xFE, TRI_ID[ins])
                    cur_inst = ins
                if LAB.TRI[ins]['maxlen']:
                    gate = min(gate, LAB.TRI[ins]['maxlen'])
                idx = e['midi'] - 21
            assert 0 <= idx < 88, (self.title, trk, e)
            emit(fr, idx, gate)
            log.append((fr, e['midi'], gate))
        out.extend([0, 0xFF, 0])
        return out, log

    def drum_stream(self, trk):
        out = []
        prev = 0
        log = []
        for e in self.tracks[trk]:
            fr = self.frame(e['t'])
            dt = fr - prev
            while dt > 255:
                out.extend([255, 0xFD])
                dt -= 255
            out.extend([dt, e['id']])
            prev = fr
            log.append((fr, e['id']))
        out.extend([0, 0xFF])
        return out, log

    # ---- 譜面
    def build_charts(self):
        sp = self.spec
        grids = sp.get('grid', (48, 24))          # EASY, NORMAL で残す格子（tick）
        self.kstab = []
        ksidx = {}

        def ks(kind, val):
            k = (kind, val)
            if k not in ksidx:
                ksidx[k] = len(self.kstab)
                self.kstab.append(k)
            return ksidx[k]
        # ジャムの音階
        self.jamtab = []
        for j in self.jams:
            self.jamtab.append([ks(KIND_PULSE | INST_ID[j['inst']], m - 33) for m in j['scale']])
        charts = []
        for diff in range(3):
            notes = []
            keyev = self.tracks['key']
            # 和音グループ
            groups = {}
            for e in keyev:
                groups.setdefault((e['t'], e['kind'] == 'p'), []).append(e)
            for e in keyev:
                fr = self.frame(e['t'])
                fe = self.frame(e['t'] + e['dur'])
                kind = e['kind']
                keep = True
                if diff < 2 and not e['demo']:
                    g = grids[diff]
                    if e['t'] % g:
                        keep = False
                    if kind == 'p' and e['chord'] > 1:
                        grp = sorted(groups[(e['t'], True)], key=lambda x: -x['midi'])
                        maxn = 1 if diff == 0 else 2
                        if grp.index(e) >= maxn:
                            keep = False
                    if e['hold'] and kind != 'Z':
                        keep = True if e['t'] % 24 == 0 else keep
                    if kind == 'Z':
                        keep = True
                typ = T_TAP
                if kind == 'p':
                    snd = ks(KIND_PULSE | INST_ID[e['inst'] or 'lead'], e['midi'] - 33)
                    gate = max(2, min(255, int((fe - fr) * e['q'] / 8.0)))
                    if e['hold']:
                        typ = T_HOLD
                        gate = min(255, fe - fr)
                    elif e['slide'] and diff == 2:
                        typ = T_SLIDE
                elif kind in 'SUDZ':
                    snd = ks(KIND_NOISE, 0)
                    gate = 8
                    if kind == 'U':
                        typ = T_UP if diff > 0 else T_TAP
                    elif kind == 'D':
                        typ = T_DN if diff > 0 else T_TAP
                    elif kind == 'Z':
                        typ = T_HOLD
                        gate = min(255, fe - fr)
                else:
                    snd = ks(KIND_DMC, self.keydrum[kind])
                    gate = 8
                if e['demo']:
                    typ = T_DEMO
                elif e['ghost'] or not keep:
                    typ = T_GHOST
                    if e['hold'] and kind == 'Z':
                        typ = T_GHOST
                notes.append(dict(f=fr, typ=typ, snd=snd, len=gate, kind=kind, midi=e['midi'], lane=e['lane'], tick=e['t'],
                                  hold_end=fr + gate if typ == T_HOLD else fr))
            notes.sort(key=lambda x: (x['f'], x['midi'] or 0))
            self.assign_lanes(notes)
            for zi, j in enumerate(self.jams):
                notes.append(dict(f=self.frame(j['t0']), typ=T_JAMON, snd=zi, len=0, lanei=0, kind='j', midi=None))
                notes.append(dict(f=self.frame(j['t1']), typ=T_JAMOFF, snd=0, len=0, lanei=0, kind='j', midi=None))
            order = {T_JAMOFF: 0, T_JAMON: 1}
            notes.sort(key=lambda x: (x['f'], order.get(x['typ'], 2), x['lanei']))
            charts.append(notes)
        self.charts = charts
        assert len(self.kstab) <= 255, len(self.kstab)

    def assign_lanes(self, notes):
        last = [-999] * 8          # レーンごとの最終使用フレーム（見えるノートのみ）
        hist = [[] for _ in range(8)]   # レーンごとの全イベント時刻（待ち行列 16 件のあふれ防止）

        def load(l, f):
            return sum(1 for t in hist[l] if f - t < QWIN)
        ref = None
        prev_p, prev_lane = None, 4
        i = 0
        problems = 0
        while i < len(notes):
            j = i
            grp = []
            while j < len(notes) and notes[j]['f'] == notes[i]['f']:
                grp.append(notes[j])
                j += 1
            i = j
            used = set()
            mel = [x for x in grp if x['kind'] == 'p']
            for x in grp:
                if x['kind'] in 'SUDZ':
                    x['lanei'] = 0
                    if x['typ'] not in (T_GHOST, T_DEMO):
                        if x['f'] - last[0] < MINGAP:
                            x['typ'] = T_GHOST
                            problems += 1
                        else:
                            last[0] = x['hold_end']
            for x in sorted(grp, key=lambda x: (x['midi'] or 0)):
                if x['kind'] in 'SUDZ':
                    continue
                if x['kind'] == 'p':
                    p = x['midi']
                    if ref is None:
                        ref = p
                    tgt = 4 + (p - ref) / 2.0
                    if prev_p is not None and len(mel) == 1:
                        if p > prev_p and tgt <= prev_lane:
                            tgt = prev_lane + 1
                        elif p < prev_p and tgt >= prev_lane:
                            tgt = prev_lane - 1
                        elif p == prev_p:
                            tgt = prev_lane
                    tgt = int(round(min(7, max(1, tgt))))
                else:
                    tgt = {'K': 1, 'N': 7, 'T': 5, 'Y': 3}[x['kind']]
                if x['lane']:
                    tgt = x['lane']
                visible = x['typ'] not in (T_GHOST, T_DEMO)
                if not visible:
                    # 見えない音（自動で鳴る）も，同時刻の他の音や長押し中のレーンとは別のレーン番号にする
                    c0 = [l for l in range(1, 8) if l not in used and x['f'] >= last[l]] or [l for l in range(1, 8) if l not in used] or [tgt]
                    x['lanei'] = min(c0, key=lambda l: (load(l, x['f']) >= 10, abs(l - tgt), l))
                    used.add(x['lanei'])
                    hist[x['lanei']].append(x['f'])
                    continue
                cand = [l for l in range(1, 8) if l not in used and x['f'] - last[l] >= MINGAP]
                if len(mel) > 1 and x['kind'] == 'p':
                    lo = max(used) if used else 0
                    c2 = [l for l in cand if l > lo]
                    cand = c2 or cand
                if not cand:
                    x['typ'] = T_GHOST
                    x['lanei'] = tgt
                    problems += 1
                    continue
                l = min(cand, key=lambda l: (abs(l - tgt), l))
                x['lanei'] = l
                used.add(l)
                hist[l].append(x['f'])
                last[l] = x['hold_end']
                if x['kind'] == 'p':
                    prev_lane = l
            if mel:
                top = max(x['midi'] for x in mel)
                prev_p = top if len(mel) == 1 else None
                ref = ref + (sum(x['midi'] for x in mel) / len(mel) - ref) * 0.12
                # 基準が離れすぎたら寄せる
                if abs(top - ref) > 9:
                    ref += (top - ref) * 0.3
        # 待ち行列（1レーン16件）に収まるか: 最も遅い速度での先読み区間に入る件数を数える
        worst = 0
        for l in range(8):
            ev = sorted(y['f'] for y in notes if y.get('lanei') == l)
            j0 = 0
            for k, f in enumerate(ev):
                while f - ev[j0] >= QWIN:
                    j0 += 1
                worst = max(worst, k - j0 + 1)
        assert worst <= 15, ('待ち行列あふれ', self.title, worst)
        return problems

    def chart_bytes(self, notes):
        out = []
        prev = 0
        for x in notes:
            dt = x['f'] - prev
            assert dt >= 0
            while dt > 255:
                out.extend([255, T_NOP << 4, 0, 0])
                dt -= 255
            out.extend([dt, (x['typ'] << 4) | x['lanei'], x['snd'], x['len']])
            prev = x['f']
        out.extend([0, T_END << 4, 0, 0])
        return out


def db(b, per=16):
    return '\n'.join('\t.db ' + ','.join('$%02X' % x for x in b[i:i + per]) for i in range(0, len(b), per))


def load_specs():
    specs = []
    for path in sorted(glob.glob(os.path.join(ROOT, 'songs', '*.py'))):
        sp = importlib.util.spec_from_file_location(os.path.basename(path)[:-3], path)
        m = importlib.util.module_from_spec(sp)
        sp.loader.exec_module(m)
        specs.append((os.path.basename(path), m.SONG))
    return specs


def main():
    os.makedirs(B, exist_ok=True)
    specs = load_specs()
    songs = [(fn, s) for fn, s in specs if not s.get('menu')]
    menus = [(fn, s) for fn, s in specs if s.get('menu')]
    # 使われている音色を集めて番号を振る（旧来の10種は従来どおり 0-9）
    used = list(LEGACY)
    for fn, spec in specs:
        t = Song(spec, 0)
        for trk in ('key', 'p1a', 'p1b'):
            for e in t.tracks[trk]:
                if e.get('inst') and e['inst'] in INST and e['inst'] not in used:
                    used.append(e['inst'])
        for j in t.jams:
            if j['inst'] not in used:
                used.append(j['inst'])
    assert len(used) <= 64, len(used)
    INST_ID.clear()
    INST_ID.update({n: i for i, n in enumerate(used)})
    meta = {'lead': LEAD, 'fps': FPS, 'songs': []}
    lst = []
    for idx, (fn, spec) in enumerate(songs):
        s = Song(spec, idx)
        s.build_charts()
        pfx = 's%d_' % idx
        streams = {}
        logs = {}
        for trk in ('p1a', 'p1b'):
            streams[trk], logs[trk] = s.tonal_stream(trk)
        streams['tri'], logs['tri'] = s.tonal_stream('tri', tri=True)
        streams['noi'], logs['noi'] = s.drum_stream('noi')
        streams['dmc'], logs['dmc'] = s.drum_stream('dmc')
        beat = int(round(3600.0 * FPS / 60.0 / spec['bpm'] * 256))
        counts = [sum(1 for x in c if x['typ'] in (T_TAP, T_HOLD, T_UP, T_DN, T_SLIDE)) for c in s.charts]
        H = ['; 自動生成: %s (%s)' % (spec['title'], fn),
             '\t.dw %sp1a,%sp1b,%stri,%snoi,%sdmc' % ((pfx,) * 5),
             '\t.dw %sch0,%sch1,%sch2' % ((pfx,) * 3),
             '\t.dw %skskind,%sksval,%sjamtab' % ((pfx,) * 3),
             '\t.dw %d' % s.end_frame, '\t.dw %d' % beat, '\t.db %d' % spec.get('stage', idx),
             '\t.dw %d,%d,%d' % tuple(counts)]
        blocks = [(pfx + t, streams[t]) for t in ('p1a', 'p1b', 'tri', 'noi', 'dmc')]
        blocks += [(pfx + 'ch%d' % d, s.chart_bytes(s.charts[d])) for d in range(3)]
        blocks += [(pfx + 'kskind', [k for k, v in s.kstab]), (pfx + 'ksval', [v for k, v in s.kstab]),
                   (pfx + 'jamtab', [v for z in s.jamtab for v in z] or [0])]
        parts = [H, []]
        used = [33, 0]
        for nm, data in blocks:
            w = 0 if used[0] + len(data) <= 8100 else 1
            used[w] += len(data)
            assert used[w] <= 8100, (spec['title'], nm, used)
            parts[w].append('%s:\n%s' % (nm, db(data)))
        open(os.path.join(B, 'song_%da.asm' % idx), 'w').write('\n'.join(parts[0]) + '\n')
        open(os.path.join(B, 'song_%db.asm' % idx), 'w').write('\n'.join(parts[1]) + '\n')
        size = sum(used)
        title = spec['title'].upper()[:15]
        lst.append((title, spec.get('levels', (1, 4, 7)), counts, s.end_frame))
        # 検査用メタ
        # 同時発音数（パルス系キー音）
        poly = 0
        act = []
        for x in s.charts[2]:
            if x['kind'] == 'p':
                act = [e for e in act if e > x['f']]
                act.append(x['f'] + x['len'])
                poly = max(poly, len(act))
        hidden = [sum(1 for x in c if x['typ'] == T_GHOST) for c in s.charts]
        print('%-16s frames=%5d (%.1fs) notes E/N/H=%s ghosts=%s kstab=%d poly=%d size=%d' % (title, s.end_frame, s.end_frame / FPS, counts, hidden, len(s.kstab), poly, size))
        meta['songs'].append(dict(title=title, max_silence=spec.get('max_silence', 0), end=s.end_frame, kstab=s.kstab, jamtab=s.jamtab,
                                  charts=[[dict(f=x['f'], typ=x['typ'], lane=x['lanei'], snd=x['snd'], len=x['len']) for x in c] for c in s.charts],
                                  backing=logs, marks=[(s.frame(t), n) for t, n in s.marks]))
    L = []
    for i in range(len(songs)):
        L += ['\t.bank %d' % (2 + i * 2), '\t.org $8000', '\t.include "build/song_%da.asm"' % i, '\t.bank %d' % (3 + i * 2), '\t.org $A000', '\t.include "build/song_%db.asm"' % i]
    open(os.path.join(B, 'song_banks.asm'), 'w').write('\n'.join(L) + '\n')
    # メニュー曲（UI バンク）
    L = []
    for fn, spec in menus:
        s = Song(spec, 99)
        nm = spec['name']
        a, _ = s.tonal_stream('p1a')
        t, _ = s.tonal_stream('tri', tri=True)
        nz, _ = s.drum_stream('noi')
        dm, _ = s.drum_stream('dmc')
        L.append('%s_hdr:\n\t.dw %s_p1,%s_p1,%s_tri,%s_noi,%s_dmc' % ((nm,) * 6))
        L.append('%s_p1:\n%s\n%s_tri:\n%s\n%s_noi:\n%s\n%s_dmc:\n%s' % (nm, db(a), nm, db(t), nm, db(nz), nm, db(dm)))
        L.append('%s_loop\t.equ\t%d' % (nm, s.end_frame - TAIL))
    open(os.path.join(B, 'menu_music.asm'), 'w').write('\n'.join(L) + '\n')
    # 曲リスト（UI バンク）
    L = ['NUM_SONGS\t.equ\t%d' % len(lst), 'song_titles:']
    for title, lv, cnt, endf in lst:
        L.append('\t.db "%s"' % title.ljust(15))
    L.append('song_levels:')
    for title, lv, cnt, endf in lst:
        L.append('\t.db %d,%d,%d' % tuple(lv))
    open(os.path.join(B, 'songlist.asm'), 'w').write('\n'.join(L) + '\n')
    # 音色表（固定バンク）
    L = []
    n = len(INST_ID)
    names = list(INST_ID)

    def tab(label, vals):
        return ['%s:' % label, db(list(vals))]
    L += ['inst_env_lo:'] + ['\t.db LOW(ienv_%d)' % i for i in range(n)] + ['inst_env_hi:'] + ['\t.db HIGH(ienv_%d)' % i for i in range(n)]
    L += tab('inst_rel', [INST[k]['rel'] for k in names])
    L += tab('inst_vdel', [INST[k]['vib'][0] if INST[k]['vib'] else 0 for k in names])
    L += tab('inst_vrate', [INST[k]['vib'][1] if INST[k]['vib'] else 0 for k in names])
    L += tab('inst_vdep', [INST[k]['vib'][2] if INST[k]['vib'] else 0 for k in names])
    L += ['inst_pit_lo:'] + ['\t.db %s' % ('LOW(ipit_%d)' % i if INST[k]['pitch'] else '0') for i, k in enumerate(names)]
    L += ['inst_pit_hi:'] + ['\t.db %s' % ('HIGH(ipit_%d)' % i if INST[k]['pitch'] else '0') for i, k in enumerate(names)]
    arps = []
    for i, k in enumerate(names):
        v = INST[k]
        at = sorted(set(x[2] for x in v['env']), key=lambda x: (x != 0, x))
        assert len(at) <= 4, k
        arps += (at + [0, 0, 0])[:4]
        body = [(at.index(a) << 6) | (d << 4) | vol for vol, d, a in v['env']]
        assert all(d < 3 for vol, d, a in v['env']), k      # デューティ 3 は $FE/$FF と紛れるので使わない
        if v['loop'] is None:
            body.append(0xFF)
        else:
            assert v['loop'] >= 1, k                         # 0 へ戻ると「発音し直し」と区別できない（検査も v_step=0 を発音とみなす）
            body += [0xFE, v['loop']]
        L.append('ienv_%d:\t; %s\n' % (i, k) + db(body))
        if v['pitch']:
            pt = (list(v['pitch']) + [v['pitch'][-1]] * 16)[:16]
            assert len(v['pitch']) <= 16, k
            L.append('ipit_%d:\n' % i + db([x & 255 for x in pt]))
    L += tab('inst_arp', arps)
    # 三角波の音色
    tn = list(LAB.TRI)
    L += tab('tinst_arp0', [(LAB.TRI[k]['arp'][0] if len(LAB.TRI[k]['arp']) > 1 else 0) for k in tn])
    for k in tn:
        assert len(LAB.TRI[k]['arp']) <= 2 and LAB.TRI[k]['arp'][-1] == 0, k
    L += tab('tinst_vdel', [LAB.TRI[k]['vib'][0] if LAB.TRI[k]['vib'] else 0 for k in tn])
    L += tab('tinst_vrate', [LAB.TRI[k]['vib'][1] if LAB.TRI[k]['vib'] else 0 for k in tn])
    L += tab('tinst_vdep', [LAB.TRI[k]['vib'][2] if LAB.TRI[k]['vib'] else 0 for k in tn])
    L += ['tinst_pit_lo:'] + ['\t.db %s' % ('LOW(tpit_%d)' % i if LAB.TRI[k]['pitch'] else '0') for i, k in enumerate(tn)]
    L += ['tinst_pit_hi:'] + ['\t.db %s' % ('HIGH(tpit_%d)' % i if LAB.TRI[k]['pitch'] else '0') for i, k in enumerate(tn)]
    for i, k in enumerate(tn):
        if LAB.TRI[k]['pitch']:
            pt = (list(LAB.TRI[k]['pitch']) + [LAB.TRI[k]['pitch'][-1]] * 16)[:16]
            assert len(LAB.TRI[k]['pitch']) <= 16, k
            L.append('tpit_%d:\n' % i + db([x & 255 for x in pt]))
    # 三角波の打楽器: 周期（下位, 上位）の列．上位 $FF で終わり
    per = [min(2047, int(round(1789773.0 / (16 * 55.0 * 2 ** (i / 12.0)))) - 1) for i in range(100)]
    dn = list(LAB.TRIDRUM)
    L += ['tdrum_lo:'] + ['\t.db LOW(tdrum_%d)' % i for i in range(len(dn))] + ['tdrum_hi:'] + ['\t.db HIGH(tdrum_%d)' % i for i in range(len(dn))]
    for i, k in enumerate(dn):
        body = []
        for m in LAB.TRIDRUM[k]['notes']:
            pp = max(2, per[max(0, min(99, m - 21))])
            body += [pp & 255, pp >> 8]
        L.append('tdrum_%d:\t; %s\n' % (i, k) + db(body + [0, 0xFF]))
    # ノイズの打楽器（番号 6 から．0-5 は sound.asm に直接書いてある旧来のもの）
    ln = sorted(LABNOISE_ID, key=LABNOISE_ID.get)
    L += ['nzx_lo:'] + ['\t.db LOW(nzx_%d)' % i for i in range(len(ln))] + ['\t.db 0'] + ['nzx_hi:'] + ['\t.db HIGH(nzx_%d)' % i for i in range(len(ln))] + ['\t.db 0']
    L += tab('nzx_mode', [0x80 if LAB.NOISE[k]['seq'][0][2] else 0 for k in ln] + [0])
    for i, k in enumerate(ln):
        L.append('nzx_%d:\t; %s\n' % (i, k) + db([(v << 4) | pd for v, pd, md in LAB.NOISE[k]['seq']] + [0xFF]))
    open(os.path.join(B, 'inst.asm'), 'w').write('\n'.join(L) + '\n')
    print('音色: パルス %d 種（%s） / ノイズ追加 %d 種' % (n, ' '.join(names[10:]), len(ln)))
    meta['inst'] = {n: dict(id=i, env=INST[n]['env']) for n, i in INST_ID.items()}
    json.dump(meta, open(os.path.join(B, 'songs.json'), 'w'))


if __name__ == '__main__':
    main()
