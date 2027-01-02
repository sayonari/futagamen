#!/usr/bin/env python3
"""曲コンパイラ: songs/*.py（MML 風の記述）→ build/song_N.asm, build/songlist.asm, build/inst.asm, build/songs.json

時間はすべて NTSC フレーム（60.0988Hz）へ丸めて出力する（伴奏と譜面が同じ時間軸）．
1拍 = 48 tick．先頭に LEAD フレームの助走を置く．

MML（自作書式）:
  c d e f g a b (+/- 半音) [長さ(1,2,4,8,16,32,3連は 12,24 等)][.]  r=休符  ^=タイ
  oN > <  lN  qN(ゲート 1-8)  @名前(音色，後ろに空白)  [ceg]4=和音  | は無視
 キー音トラックのみ:
  ~音=長押し  !音=ゴースト(自動で鳴る)  ?音=お手本(オートプレイ時のみ鳴る)  {..}=スライド  =N音=レーン指定
  S U D Z=円盤（4鍵の版では区別なく「1回押す」．SELECT には向きが無く，押し続けるとその手の鍵が弾けないので，保つ音も1回押すだけにする）  K=キック N=スネア T=タム高 Y=タム低

譜面（4鍵＋円盤）: SONG['chart'] = {セクション: (やさしい, ふつう, むずかしい)}．chart の無い曲は組み込まない
  key の音（円盤・お手本・ゴーストを除く）を時刻の順に，空白で区切った1語ずつで書く．| は小節の区切りで，小節ごとに数を確かめる（音の無い小節は書かない）
    1=左 2=下 3=B 4=A   -=見えない（自動で鳴る）   和音は低いほうから並べる（音より数字が少なければ，低い音は自動で鳴る．多ければ，ゴースト ! のハモリも弾かせる）
  やさしい・ふつうは，小節ごとに「@残す16分の位置」でも書ける（例 @0,6,12）．列は「むずかしい」の指づかいに合わせ，間隔の決まりに触れる所だけ，
  旋律の上がり下がりを保てる一番近い列へずらす．@0,6=3 のように列を指定，@8* で和音を2つとも残せる
  円盤は SCR の行から，下の DISC_* を守れるものだけを自動で見せる．守れないものは自動で鳴る
  鍵の置き方が LANE_GAP・HAND_GAP に反していたら，組み立てを止める

2026-12-27 追加（音色の列・ピッチ列などの拡張）:
  SONG の項目: swing=0.5（8分の跳ね．0.667 で三連）, kit='lab'（ドラムのステップ文字を fcm_instruments.DEFAULT_KIT で解釈），
               dmc_kit='std'|'punch'|'band'（DPCM キット．キー音ドラムにも効く．band は k s t m l），swing_unit=8|16，transpose（曲全体の移調．セクションの指定が優先）
  max_silence=秒（曲の中の意図した全休止の長さの上限．検査がこの長さまでの無音を許す．既定 0）
  セクションの項目に beats（1小節の拍数．既定 4．2/4 や 5/4 の小節を挟める）
  セクションの項目: tk（三角波へ割り込む打楽器．noi と同じストリームに混ぜて出力），steps（ステップ記法の1小節の分割数），transpose（半音）
  7つのパートを聞き分けられるようにする項目（2027-01-02）:
    sparkle=dict(inst=音色, pat=[0,1,2,3], div=24, low=76)  きらきら（p1b）を，その場の和音の分散へ書き換える．リズムは p1b のまま，div tick より長い音は割る．keep=1 なら音はそのままで音色だけ
    pad=音色   和音（p1a）の音色．和音・きらきらが空で低音がある区間には，その場の和音から補う
    hat / snare / kick = 数   ハイハット・スネア・バスドラムのノイズの音量に足す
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
# 手の都合の仮定（フレーム，60 で1秒．やさしい・ふつう・むずかしい）．左の親指=左・下，右の親指=B・A，SELECT はどちらかの親指が行って戻る
LANE_GAP = (22, 12, 12)      # 同じ鍵をもう一度押すまで（長押しは離してから）
HAND_GAP = (22, 11, 5)       # 同じ親指で別の鍵へ移るまで
DISC_GAP = (33, 22, 16)      # SELECT を押す親指が，前後に何も弾かない時間（0.55 / 0.37 / 0.27 秒）
DISC_OTHER = (33, 11, 0)     # そのとき反対の手が空けておく時間（0=鍵と SELECT の同時押しがある）
DISC_REP = (180, 90, 22)     # 円盤から次の円盤まで
STAR_FULL = 0.4              # 譜面の音のこの割合を SHINE で弾くと，星が7つともる
SLIP = 1                     # フレームへの丸めで縮む分は許す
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
                k = part_of(nm)
                g = sp.get({1: 'hat', 2: 'kick', 4: 'snare'}[k], 0)
                if g:                              # 音量を足した変種を作る（名前に +n を付ける）
                    nn = '%s+%d' % (nm, g)
                    LAB.NOISE.setdefault(nn, dict(seq=[(min(15, v + g) if v > 2 else v, pd, md) for v, pd, md in LAB.NOISE[nm]['seq']]))
                    nm = nn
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
        self.secs = []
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
            self.secs.append((name, tick, tick + L))
            tick += L
        self.total_ticks = tick
        for k in tracks:
            tracks[k].sort(key=lambda e: e['t'])
        self.tracks = tracks
        self.enrich()
        # tick → frame
        self._seg = []
        f = float(LEAD)
        for i, (t0, b) in enumerate(self.tempo):
            self._seg.append((t0, f, 3600.0 * FPS / 60.0 / (b * TPQ)))
            t1 = self.tempo[i + 1][0] if i + 1 < len(self.tempo) else tick
            f += (t1 - t0) * self._seg[-1][2]
        self.end_frame = int(round(f)) + TAIL

    def chords(self):
        """半小節ごとの和音の推定: 低音・和音・旋律に出る音を長さで数え，いちばん合う三和音（長・短・sus4）を選ぶ → [(始め, 終わり, 構成音 [根音から])]"""
        out = []
        for name, t0, t1 in self.secs:
            t = t0
            while t < t1:
                e1 = min(t1, t + 96)
                w = [0.0] * 12
                bass = None
                for trk, k in (('tri', 1.0), ('p1a', 1.2), ('p1b', 0.8), ('key', 0.7)):
                    for e in self.tracks[trk]:
                        d = min(e1, e['t'] + e['dur']) - max(t, e['t'])
                        if d > 0 and e.get('midi') is not None and e['inst'] not in ():
                            w[e['midi'] % 12] += k * d
                            if trk == 'tri' and bass is None:
                                bass = e['midi'] % 12
                if bass is None:
                    out.append((t, e1, None))
                else:
                    best = None
                    for r in range(12):
                        for tones, pen in (((0, 4, 7), 0), ((0, 3, 7), 0), ((0, 5, 7), 10)):
                            pcs = [(r + x) % 12 for x in tones]
                            sc = sum(w[x] for x in pcs) - 0.5 * sum(w[x] for x in range(12) if x not in pcs) + (30 if r == bass else 8 if bass in pcs else -30) - pen
                            if best is None or sc > best[0]:
                                best = (sc, pcs)
                    out.append((t, e1, best[1]))
                t = e1
        return out

    def enrich(self):
        """きらきら・和音のパートを，ほかのパートと聞き分けられる形にする（旋律には触らない）"""
        sp, T = self.spec, self.tracks
        if sp.get('menu') or not ('sparkle' in sp or 'pad' in sp):
            return
        ch = self.chords()
        at = lambda t: next(c for a, b, c in ch if a <= t < b)
        sk = sp.get('sparkle', {})
        proto = dict(gate=None, kind='p', hold=False, ghost=False, demo=False, slide=False, lane=None, chord=1)
        # 和音の無い区間を補う
        for name, t0, t1 in self.secs:
            if not any(t0 <= e['t'] < t1 for e in T['tri']):
                continue
            if not any(t0 <= e['t'] < t1 for e in T['p1a']):
                last = 64
                for a, b, c in ch:
                    if t0 <= a < t1 and c:
                        last = min((m for m in range(57, 73) if m % 12 in c[1:]), key=lambda m: abs(m - last))
                        T['p1a'].append(dict(proto, t=a, dur=b - a, midi=last, inst='pad', q=8))
            if not any(t0 <= e['t'] < t1 for e in T['p1b']):
                for a, b, c in ch:
                    if t0 <= a < t1 and c:
                        T['p1b'].append(dict(proto, t=a, dur=b - a, midi=72, inst='pluck', q=6, fill=True))
        if 'pad' in sp:
            for e in T['p1a']:
                e['inst'] = sp['pad']
        out = []
        for e in sorted(T['p1b'], key=lambda e: e['t']):
            if not sk or sk.get('keep') and not e.get('fill'):
                out.append(dict(e, inst=sk.get('inst', e['inst'])))
                continue
            div = sk.get('div', 24)
            n = max(1, int(e['dur'] // div))
            for i in range(n):
                t = e['t'] + i * (e['dur'] // n)
                c = at(t)
                if not c:
                    continue
                low = sk.get('low', 76)
                lad = [m for m in range(low, low + 26) if m % 12 in c]
                r = next(i for i, m in enumerate(lad) if m % 12 in (c[0], c[1]))         # 根音か3度から
                pat = sk.get('pat', [0, 1, 2, 3])
                sec0 = max(a for nm, a, b in self.secs if a <= t)
                out.append(dict(e, t=t, dur=e['dur'] // n, midi=lad[r + pat[((t - sec0) // div) % len(pat)]], inst=sk.get('inst', 'pluck'), q=max(e['q'], 6)))
        T['p1b'] = out
        T['p1a'].sort(key=lambda e: e['t'])
        T['p1b'].sort(key=lambda e: e['t'])

    def level(self, diff):
        """難しさの数字 1-9（全曲同じ物差し）: 5秒の窓ごとに，音の数＋同じ手の素早い動き＋16分の続き＋円盤＋2つ押し を足し，忙しいほうから3割の平均を区切る"""
        last, prev, w = {}, None, []
        for f, l in sorted((x['f'], x['lanei']) for x in self.charts[diff] if x['typ'] in (T_TAP, T_HOLD, T_SLIDE)):
            v = 1.0
            if l:
                h = (l - 1) // 2
                p = last.get(h)
                if p and 0 < f - p[0] < 14:
                    v += .6 if p[1] != l else .4
                if p and p[0] == f:
                    v += .2
                last[h] = (f, l)
                if prev == f:
                    v -= .5
            else:
                v += .9
            if prev is not None and 0 < f - prev < 8:
                v += .25
            prev = f
            w.append((f, v))
        ws = sorted((sum(v for f, v in w if a <= f < a + 300) / 5 for a in range(LEAD, self.end_frame - 300, 60)), reverse=True)
        k = max(1, len(ws) * 3 // 10)
        x = sum(ws[:k]) / k
        return 1 + sum(x >= c for c in (1.8, 2.25, 2.95, 3.5, 3.9, 4.6, 5.4, 6.2))

    def base_ticks(self, trk):
        """星が全部消えていても鳴らす「土台」の音の tick．tri=1・3拍の頭から1拍の中の最初の音，noi=拍の頭"""
        out = set()
        for name, t0, t1 in self.secs:
            step = TPQ
            if trk == 'tri':                 # 低音がまばらな区間では1拍目だけ（ベースの星をともしたときに違いが出るように）
                n = sum(1 for e in self.tracks[trk] if t0 <= e['t'] < t1)
                step = 96 if n * 96 > (t1 - t0) * 1.01 else 192
            t = t0
            while t < t1:
                c = [e['t'] for e in self.tracks[trk] if t <= e['t'] < t + TPQ and (trk == 'tri' or e['t'] == t)]
                out |= set(c[:1])
                t += step
        return out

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
        base = self.base_ticks('tri') if tri else set()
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
            emit(fr, idx | (0x80 if e['t'] in base else 0), gate)
            log.append((fr, e['midi'], gate))
        out.extend([0, 0xFF, 0])
        return out, log

    def drum_stream(self, trk):
        out = []
        prev = 0
        log = []
        base = self.base_ticks(trk) if trk == 'noi' else set()
        for e in self.tracks[trk]:
            fr = self.frame(e['t'])
            dt = fr - prev
            while dt > 255:
                out.extend([255, 0xFD])
                dt -= 255
            out.extend([dt, e['id'] | (0x80 if e['t'] in base and e['id'] < 0x40 else 0)])
            prev = fr
            log.append((fr, e['id']))
        out.extend([0, 0xFF])
        return out, log

    # ---- 譜面
    def build_charts(self):
        sp = self.spec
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
            sc = [j['scale'][k] for k in (0, 2, 3, 5)]          # 7音のうち4音（根音・3度・5度・オクターブ．どれを続けて押しても濁らない）
            self.jamtab.append([ks(KIND_PULSE | INST_ID[j['inst']], m - 33) for m in sc + sc[:3]])
        charts = []
        for diff in range(3):
            notes = []
            keyev = self.tracks['key']
            lanes = self.read_chart(diff)
            for e in keyev:
                fr = self.frame(e['t'])
                fe = self.frame(e['t'] + e['dur'])
                kind = e['kind']
                disc = kind in 'SUDZ'
                lane = 0 if disc else lanes.get(id(e))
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
                    if kind == 'Z':            # 鳴る長さは前のまま．見せ方だけ1回押しにする
                        gate = min(255, fe - fr)
                else:
                    snd = ks(KIND_DMC, self.keydrum[kind])
                    gate = 8
                if e['demo']:
                    typ = T_DEMO
                elif lane is None or disc and e['ghost']:
                    typ = T_GHOST
                notes.append(dict(f=fr, typ=typ, snd=snd, len=gate, kind=kind, midi=e['midi'], lane=lane, tick=e['t'],
                                  hold_end=fr + gate if typ == T_HOLD else fr))
            notes.sort(key=lambda x: (x['f'], x['midi'] or 0))
            self.place(notes, diff)
            for zi, j in enumerate(self.jams):
                notes.append(dict(f=self.frame(j['t0']), typ=T_JAMON, snd=zi, len=0, lanei=0, kind='j', midi=None))
                notes.append(dict(f=self.frame(j['t1']), typ=T_JAMOFF, snd=0, len=0, lanei=0, kind='j', midi=None))
            order = {T_JAMOFF: 0, T_JAMON: 1}
            notes.sort(key=lambda x: (x['f'], order.get(x['typ'], 2), x['lanei']))
            charts.append(notes)
        self.charts = charts
        assert len(self.kstab) <= 255, len(self.kstab)

    def read_chart(self, diff):
        """手書きの譜面 → {音の id: レーン}（見えない音は入れない）"""
        out, soft = {}, []
        hard = self.read_chart(2) if diff < 2 else None
        for name, t0, t1 in self.secs:
            bar = int(round(self.spec['sections'][name].get('beats', 4) * TPQ))
            groups, ghosts = {}, {}
            for e in self.tracks['key']:
                if t0 <= e['t'] < t1 and e['kind'] not in 'SUDZ' and not e['demo']:
                    if e['ghost']:
                        ghosts.setdefault(e['t'], []).append(e)
                    else:
                        groups.setdefault((e['t'] - t0) // bar, {}).setdefault(e['t'], []).append(e)
            if not groups:
                continue
            rows = [r.split() for r in self.spec['chart'][name][diff].split('|')]
            where = '%s / %s / 難しさ %d' % (self.title, name, diff)
            if len(rows) != len(groups):
                raise SystemExit('%s: 譜面 %d 小節 ≠ 音のある小節 %d' % (where, len(rows), len(groups)))
            for toks, b in zip(rows, sorted(groups)):
                gs, w = groups[b], '%s %d小節目' % (where, b + 1)
                ts = sorted(gs)
                if toks and toks[0][0] == '@':
                    keep = {}
                    for x in toks[0][1:].split(','):
                        x, _, ln = x.partition('=')
                        both = x.endswith('*')
                        at = [t for t in ts if abs((t - t0 - b * bar) / 12.0 - float(x.rstrip('*'))) < 0.1]
                        if not at:
                            raise SystemExit('%s: 位置 %s に音が無い' % (w, x))
                        keep[at[0]] = (both, int(ln or 0))
                    for t, (both, ln) in keep.items():
                        g = sorted(gs[t], key=lambda e: e['midi'] or 0)
                        h = [e for e in g if id(e) in hard]
                        for e in (h[-2:] if both else h[-1:]):
                            soft.append((e, hard[id(e)], ln))
                    continue
                if len(toks) != len(ts):
                    raise SystemExit('%s: 譜面 %d 語 ≠ 音 %d 個' % (w, len(toks), len(ts)))
                for tok, t in zip(toks, ts):
                    if tok == '-':
                        continue
                    g = gs[t] + (ghosts.get(t, [])[:1] if len(tok) > len(gs[t]) else [])        # 数字が多ければ，ゴーストのハモリも弾かせる
                    g = sorted(g, key=lambda e: e['midi'] or 0)
                    if not (set(tok) <= set('1234') and len(tok) <= len(g) and list(tok) == sorted(set(tok))):
                        raise SystemExit('%s: %r（音 %d 個）' % (w, tok, len(g)))
                    for c, e in zip(tok, g[-len(tok):]):
                        out[id(e)] = int(c)
                        if diff < 2:
                            soft.append((e, int(c), int(c)))
        if diff < 2:
            out = self.fit(soft, diff)
        return out

    def fit(self, notes, diff):
        """列の割り当て：望みの列（むずかしいの指づかい）からのずれと，旋律の向きの食い違いが最も小さい並びを，間隔の決まりの中で探す"""
        groups = {}
        for e, want, fix in notes:
            groups.setdefault(e['t'], []).append((e, want, fix))
        beams = [(0.0, (-999,) * 4, None, None, ())]          # 費用，列ごとに空くフレーム，前の音の高さ，前の列，選んだ列
        for t in sorted(groups):
            g = sorted(groups[t], key=lambda x: x[0]['midi'] or 0)
            f = self.frame(t)
            new = {}
            for cost, free, pp, pl, hist in beams:
                cands = [(a,) for a in range(4)] if len(g) == 1 else [(a, b) for a in range(4) for b in range(a + 1, 4)]
                for c in cands:
                    if any(fix and fix - 1 != l for (e, w, fix), l in zip(g, c)):
                        continue
                    bad = False
                    for l in c:
                        m = l ^ 1                                    # 同じ手のもう1つの鍵
                        if f - free[l] < LANE_GAP[diff] - SLIP * (diff == 0) or f - free[m] < HAND_GAP[diff] - SLIP * (diff == 0):
                            bad = True
                    if bad:
                        continue
                    k = cost + sum(abs(l + 1 - w) * (1.0 if (l > 1) == (w > 2) else 1.15) for (e, w, fix), l in zip(g, c))
                    p = g[-1][0]['midi']
                    if p and pp:
                        d = c[-1] - pl
                        k += 1.2 * ((p > pp and d <= 0) or (p < pp and d >= 0)) + 0.4 * (p == pp and d != 0)
                    fr = list(free)
                    for (e, w, fix), l in zip(g, c):
                        fr[l] = self.frame(e['t'] + e['dur']) if e['hold'] else f
                    key = (tuple(fr), c[-1])
                    if key not in new or new[key][0] > k:
                        new[key] = (k, tuple(fr), p, c[-1], hist + (c,))
            if not new:
                raise SystemExit('%s / 難しさ %d: %s の音を置ける列が無い（前の音 %s）' % (self.title, diff, self.where(t), [self.where(x) for x in sorted(groups) if x < t][-3:]))
            beams = sorted(new.values(), key=lambda x: x[0])[:400]
        out = {}
        for t, c in zip(sorted(groups), beams[0][4] if groups else ()):
            for (e, w, fix), l in zip(sorted(groups[t], key=lambda x: x[0]['midi'] or 0), c):
                out[id(e)] = l + 1
        return out

    def where(self, tick):
        for name, t0, t1 in self.secs:
            if t0 <= tick < t1:
                b = int(round(self.spec['sections'][name].get('beats', 4) * TPQ))
                return '%s-%d:%g' % (name, (tick - t0) // b + 1, round((tick - t0) % b / 12.0, 2))

    def place(self, notes, diff):
        """レーンを決め，手の都合の規則を守っているか調べる．見えない音はレーン 5-7（画面に無い）へ"""
        auto = (T_GHOST, T_DEMO)
        keys = [x for x in notes if x['kind'] not in 'SUDZ' and x['typ'] not in auto]
        hand = lambda l: (l - 1) // 2
        bad = []
        for a in range(len(keys)):
            for b in range(a + 1, len(keys)):
                x, y = keys[a], keys[b]
                if y['f'] - x['f'] > 300:
                    break
                d = y['f'] - x['hold_end']
                same = x['lane'] == y['lane']
                if same and d < LANE_GAP[diff] - SLIP * (diff == 0) or not same and hand(x['lane']) == hand(y['lane']) and y['f'] != x['f'] and d < HAND_GAP[diff] - SLIP * (diff == 0):
                    bad.append('%s %d→%d %dF' % (self.where(x['tick']), x['lane'], y['lane'], d))
        if bad:
            raise SystemExit('%s / 難しさ %d: 弾けない並び %s' % (self.title, diff, bad))
        last = -9999
        shown = hidden = 0
        for x in notes:
            if x['kind'] not in 'SUDZ' or x['typ'] in auto:
                continue

            def clear(h, gap):          # 手 h が，この円盤の前後 gap フレームに何もしていないか（長押しの間も「している」に数える）
                return all(y['hold_end'] + gap - SLIP <= x['f'] or y['f'] - gap + SLIP >= x['f'] for y in keys if hand(y['lane']) == h)

            def quiet(h, gap):          # 反対の手：押し始めだけを見る（長押しは続けていてよい）
                return gap == 0 or all(abs(y['f'] - x['f']) >= gap - SLIP for y in keys if hand(y['lane']) == h)
            free = [h for h in (0, 1) if clear(h, DISC_GAP[diff]) and (clear if diff == 0 else quiet)(1 - h, DISC_OTHER[diff])]
            if free and x['f'] - last >= DISC_REP[diff] - SLIP:
                x['lanei'] = 0
                last = x['f']
                shown += 1
            else:
                x['typ'] = T_GHOST
                hidden += 1
        self.disc = getattr(self, 'disc', []) + ['%d/%d' % (shown, shown + hidden)]
        hist = [[] for _ in range(8)]
        for x in notes:
            if x['typ'] in auto:
                x['lanei'] = min((5, 6, 7), key=lambda l: (x['f'] in hist[l][-1:], sum(1 for t in hist[l] if x['f'] - t < QWIN), l))
                hist[x['lanei']].append(x['f'])
            elif x['kind'] not in 'SUDZ':
                x['lanei'] = x['lane']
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

    def first_note(self):
        """旋律が始まるフレーム（円盤・お手本・ゴーストは数えない）．ここまでは星に関係なく全パートを鳴らす"""
        return self.frame(min(e['t'] for e in self.tracks['key'] if e['kind'] not in 'SUDZ' and not e['demo'] and not e['ghost'])) - 1

    def stars(self):
        """七つの区間（SONG['parts']）が終わるフレーム x7"""
        t, out = 0, []
        for nm, bars in self.spec['parts']:
            t += bars * 4 * TPQ
            out.append(self.frame(t - 1e-6))
        assert len(out) == 7 and abs(t - self.total_ticks) < 1, (self.title, '区間の合計 %g 小節 ≠ 曲 %g 小節' % (t / 192.0, self.total_ticks / 192.0))
        return out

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


def part_of(nm):
    """打楽器の名前 → パート（1 ハイハット 2 バスドラム 4 スネア・タム）"""
    return 2 if 'kick' in nm else 4 if any(w in nm for w in ('snare', 'tom', 'rim', 'clap', 'zap')) else 1


def db(b, per=16):
    return '\n'.join('\t.db ' + ','.join('$%02X' % x for x in b[i:i + per]) for i in range(0, len(b), per))


# 曲えらびの並び（ファイル名の頭）：入門の曲から，LV の低い順
ORDER = ['s1', 's9', 's7', 'sa', 'sc', 's8', 's4', 's2', 'sb', 's6', 's3', 's5']


def load_specs():
    specs = []
    for path in sorted(glob.glob(os.path.join(ROOT, 'songs', '*.py'))):
        sp = importlib.util.spec_from_file_location(os.path.basename(path)[:-3], path)
        m = importlib.util.module_from_spec(sp)
        sp.loader.exec_module(m)
        specs.append((os.path.basename(path), m.SONG))
    return sorted(specs, key=lambda x: ORDER.index(x[0][:2]) if x[0][:2] in ORDER else -1)


def main():
    os.makedirs(B, exist_ok=True)
    specs = load_specs()
    songs = [(fn, s) for fn, s in specs if not s.get('menu')]
    menus = [(fn, s) for fn, s in specs if s.get('menu')]
    wait = [fn for fn, s in songs if 'chart' not in s]
    songs = [(fn, s) for fn, s in songs if 'chart' in s]
    specs = [(fn, s) for fn, s in specs if fn not in wait]
    print('4鍵の譜面がまだ無い曲（組み込まない）:', ' '.join(wait))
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
        counts = [sum(1 for x in c if x['typ'] in (T_TAP, T_HOLD, T_SLIDE)) for c in s.charts]
        H = ['; 自動生成: %s (%s)' % (spec['title'], fn),
             '\t.dw %sp1a,%sp1b,%stri,%snoi,%sdmc' % ((pfx,) * 5),
             '\t.dw %sch0,%sch1,%sch2' % ((pfx,) * 3),
             '\t.dw %skskind,%sksval,%sjamtab' % ((pfx,) * 3),
             '\t.dw %d' % s.end_frame, '\t.dw %d' % beat, '\t.db %d' % spec.get('stage', idx),
             '\t.dw %d,%d,%d' % tuple(counts),
             '\t.dw ' + ','.join(str(f) for f in s.stars()),
             '\t.dw ' + ','.join(str(int(round(63 * 256 / (STAR_FULL * c)))) for c in counts), '\t.db %d' % spec.get('echo', int(round(beat / 256.0 * 0.75))), '\t.dw %d' % s.first_note()]
        blocks = [(pfx + t, streams[t]) for t in ('p1a', 'p1b', 'tri', 'noi', 'dmc')]
        blocks += [(pfx + 'ch%d' % d, s.chart_bytes(s.charts[d])) for d in range(3)]
        blocks += [(pfx + 'kskind', [k for k, v in s.kstab]), (pfx + 'ksval', [v for k, v in s.kstab]),
                   (pfx + 'jamtab', [v for z in s.jamtab for v in z] or [0])]
        parts = [H, []]
        used = [56, 0]
        for nm, data in blocks:
            w = 0 if used[0] + len(data) <= 8100 else 1
            used[w] += len(data)
            assert used[w] <= 8100, (spec['title'], nm, used)
            parts[w].append('%s:\n%s' % (nm, db(data)))
        open(os.path.join(B, 'song_%da.asm' % idx), 'w').write('\n'.join(parts[0]) + '\n')
        open(os.path.join(B, 'song_%db.asm' % idx), 'w').write('\n'.join(parts[1]) + '\n')
        size = sum(used)
        title = spec['title'].upper()[:15]
        lv = [s.level(d) for d in range(3)]
        lst.append((title, lv, counts, s.end_frame))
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
        print('LV %s ' % '/'.join(map(str, lv)) + '%-16s frames=%5d (%.1fs) notes E/N/H=%s ghosts=%s disc=%s kstab=%d poly=%d size=%d' % (title, s.end_frame, s.end_frame / FPS, counts, hidden, s.disc, len(s.kstab), poly, size))
        meta['songs'].append(dict(title=title, max_silence=spec.get('max_silence', 0), end=s.end_frame, kstab=s.kstab, jamtab=s.jamtab,
                                  charts=[[dict(f=x['f'], typ=x['typ'], lane=x['lanei'], snd=x['snd'], len=x['len']) for x in c] for c in s.charts],
                                  backing=logs, marks=[(s.frame(t), n) for t, n in s.marks], stars=s.stars(), first=s.first_note(), parts=[p[0] for p in spec['parts']], lv=lv, file=fn[:2], disc=s.disc))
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
    L += tab('nz_part', [1, 1, 4, 1, 1, 1] + [part_of(k) for k in ln])
    L += tab('tk_part', [part_of(k) for k in dn])
    L += tab('dmc_part', [2, 4, 4, 4, 2, 4, 4, 4, 2, 4, 4, 4, 4])
    L += tab('nzx_mode', [0x80 if LAB.NOISE[k]['seq'][0][2] else 0 for k in ln] + [0])
    for i, k in enumerate(ln):
        L.append('nzx_%d:\t; %s\n' % (i, k) + db([(v << 4) | pd for v, pd, md in LAB.NOISE[k]['seq']] + [0xFF]))
    open(os.path.join(B, 'inst.asm'), 'w').write('\n'.join(L) + '\n')
    print('音色: パルス %d 種（%s） / ノイズ追加 %d 種' % (n, ' '.join(names[10:]), len(ln)))
    meta['inst'] = {n: dict(id=i, env=INST[n]['env']) for n, i in INST_ID.items()}
    json.dump(meta, open(os.path.join(B, 'songs.json'), 'w'))


if __name__ == '__main__':
    main()
