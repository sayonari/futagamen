#!/usr/bin/env python3
"""バンド編成の書き方の部品: コード進行（小節ごとの和音名）から，内声2声（MMC5 の m1・m2）とベース（三角波）の MML を作る．

ファミコンは同時に3和音を1声で鳴らせない．高速アルペジオで代用せず，**声部を分けて書く**ための配置:
    ベース（三角波） = 根音（分数コードなら分母の音）
    内声2声          = 3度と7度（7度の無い和音は3度と5度，sus4 は4度と5度）．前の和音からなるべく動かさない（共通音は保持，他は順次進行）
    旋律             = 残りの音・テンション（9th, 11th, 13th）．5度は省いてよい
  → 4つの音（ベース・内声2・旋律）で和音の性格（長短・7度・テンション）が決まる．

和音名はハ長調で書く（曲全体・セクション単位の移調は SONG / セクションの transpose で行う）．1小節に2つなら 'F G' のように空白で区切る（半分ずつ）．
VOICING[和音名] = (内声の上, 内声の下, ベース)．音は 'o4 g' のようにオクターブつきで書く．
"""

VOICING = {
    # 主要三和音・七の和音（ハ長調）
    'C':     ('o4 g', 'o4 e', 'o2 c'),   'CM7':   ('o4 b', 'o4 e', 'o2 c'),   'C7':    ('o4 b-', 'o4 e', 'o2 c'),
    'Cadd9': ('o5 d', 'o4 e', 'o2 c'),   'Csus4': ('o4 g', 'o4 f', 'o2 c'),   'C6':    ('o4 a', 'o4 e', 'o2 c'),
    'Caug':  ('o4 g+', 'o4 e', 'o2 c'),  'C/E':   ('o4 g', 'o4 c', 'o2 e'),   'C/G':   ('o4 g', 'o4 e', 'o2 g'),
    'Dm':    ('o4 a', 'o4 f', 'o2 d'),   'Dm7':   ('o5 c', 'o4 f', 'o2 d'),   'D7':    ('o5 c', 'o4 f+', 'o2 d'),
    'Em':    ('o4 b', 'o4 g', 'o2 e'),   'Em7':   ('o5 d', 'o4 g', 'o2 e'),   'E7':    ('o5 d', 'o4 g+', 'o2 e'),
    'Em/G':  ('o4 e', 'o3 b', 'o2 g'),
    'F':     ('o5 c', 'o4 a', 'o2 f'),   'FM7':   ('o4 a', 'o4 e', 'o2 f'),   'Fm':    ('o5 c', 'o4 a-', 'o2 f'),
    'Fm6':   ('o5 d', 'o4 a-', 'o2 f'),  'Fm7':   ('o5 e-', 'o4 a-', 'o2 f'), 'F/C':   ('o4 a', 'o4 f', 'o2 c'),
    'F/G':   ('o5 c', 'o4 a', 'o2 g'),   'F#m7-5': ('o4 a', 'o4 e', 'o2 f+'),
    'G':     ('o5 d', 'o4 b', 'o2 g'),   'G7':    ('o4 b', 'o4 f', 'o2 g'),   'Gsus4': ('o5 d', 'o5 c', 'o2 g'),
    'G/B':   ('o4 g', 'o4 d', 'o2 b'),   'G/F':   ('o5 d', 'o4 g', 'o2 f'),   'Gm7':   ('o4 b-', 'o4 f', 'o2 g'),   'G7sus4': ('o5 c', 'o4 f', 'o2 g'),
    'Am':    ('o4 e', 'o4 c', 'o2 a'),   'Am7':   ('o4 g', 'o4 c', 'o2 a'),   'A7':    ('o5 c+', 'o4 g', 'o2 a'),
    'AmM7/G#': ('o4 e', 'o4 c', 'o2 g+'), 'Am7/G': ('o4 e', 'o4 c', 'o2 g'),
    'Ab':    ('o5 c', 'o4 a-', 'o2 a-'), 'Ab7':   ('o5 c', 'o4 g-', 'o2 a-'), 'Bb':    ('o5 d', 'o4 b-', 'o2 b-'),
    'Db7':   ('o4 b', 'o4 f', 'o2 d-'),  'Eb7':   ('o5 d-', 'o4 g', 'o2 e-'),
    'Bb7':   ('o5 d', 'o4 a-', 'o2 b-'), 'Bdim':  ('o4 f', 'o4 d', 'o2 b'),   'C#dim': ('o4 g', 'o4 e', 'o2 c+'),
}

# 内声のリズム型: (1小節ぶん, 半小節ぶん, 1拍ぶん)．X が音名に置き換わる
INNER = {
    'pad':   ('X1 ', 'X2 ', 'X4 '),                                         # 白玉
    'off':   ('r8 X8 r8 X8 r8 X8 r8 X8 ', 'r8 X8 r8 X8 ', 'r8 X8 '),        # 裏打ち
    'cut':   ('X8 r16 X16 r8 X8 r16 X16 X8 r8 X8 ', 'X8 r16 X16 r8 X8 ', 'X16 r16 X8 '),   # 16分のカッティング
    'cut16': ('X16 X16 r16 X16 r16 X16 X16 r16 X16 r16 X16 X16 r16 X16 X16 r16 ', 'X16 X16 r16 X16 r16 X16 X16 r16 ', 'X16 r16 X16 X16 '),   # 細かい16分のカッティング
    'push':  ('X8 r4 X8 r4 X8 r8 ', 'X8 r4 X8 ', 'X8 r8 '),                 # 3-3-2 の位置で突く
    'pulse': ('X8 X8 X8 X8 X8 X8 X8 X8 ', 'X8 X8 X8 X8 ', 'X8 X8 '),        # 8分の刻み
    'two':   ('X2 X2 ', 'X2 ', 'X4 '),                                      # 2分で弾き直す
    'four':  ('X4 X4 X4 X4 ', 'X4 X4 ', 'X4 '),                             # 4分で弾き直す
    'kui':   ('X4. X8 ^4 X4 ', 'X4. X8 ', 'X4 '),                           # 2拍目の裏で食う
    'hit':   ('X4 r2. ', 'X4 r4 ', 'X8 r8 '),                               # 頭だけ
    'rest':  ('r1 ', 'r2 ', 'r4 '),
}
# ベースの型．X=根音（分数コードは分母） O=オクターブ上 F=5度上 S=短7度上
BASS = {
    'eight': ('X4 X8 X8 r8 X8 X8 X8 ', 'X4 X8 X8 ', 'X8 X8 '),              # 根音の8分（休符で息をつく）
    'drive': ('X8 X8 X8 X8 X8 X8 X8 O8 ', 'X8 X8 X8 O8 ', 'X8 X8 '),        # サビの推進．最後だけオクターブ上
    'long':  ('X2. r8 X8 ', 'X2 ', 'X4 '),
    'ballad': ('X4. X8 ^4 r8 X8 ', 'X4. X8 ', 'X4 '),
    'whole': ('X1 ', 'X2 ', 'X4 '),
    'hit':   ('X4 r2. ', 'X4 r4 ', 'X8 r8 '),
    'rest':  ('r1 ', 'r2 ', 'r4 '),
    'slap':  ('X8 r16 X16 O16 r16 X8 r16 X16 F8 O16 X16 r16 S16 ', 'X8 r16 X16 O16 r16 X8 ', 'X8 O16 X16 '),      # スラップ風: 親指（低い音）と引っぱる音（オクターブ上）の16分
    'move':  ('X8 X8 F8 O8 S8 O8 F8 X8 ', 'X8 F8 O8 F8 ', 'X8 F8 '),        # 動くベース（根音→5度→オクターブ→7度）
    # スラップ風を2声に分ける: slapT = 親指で叩く低い音（三角波），slapP = 引っぱる高い音（パルスの短い音．1オクターブ上の16分の裏）
    'slapT': ('X8 r16 X16 r16 X16 r8 X8 r16 X16 F8 S8 ', 'X8 r16 X16 r16 X16 r8 ', 'X8 r16 X16 '),
    'slapP': ('r4 O16 r16 r16 O16 r4 r8 O16 r16 ', 'r4 O16 r16 r16 O16 ', 'r8 O16 r16 '),
    'synco': ('X8. X8. X8 ^8 X8 r8 X8 ', 'X8. X8. X8 ', 'X8 X8 '),          # 付点で食うベース
}
_NOTE = ['c', 'c+', 'd', 'e-', 'e', 'f', 'f+', 'g', 'a-', 'a', 'b-', 'b']
_SEMI = {'c': 0, 'd': 2, 'e': 4, 'f': 5, 'g': 7, 'a': 9, 'b': 11}
_QUAL = {  # 和音の種類 → (内声に置く2音の根音からの半音, 説明)
    '': (4, 7), 'm': (3, 7), '7': (4, 10), 'M7': (4, 11), 'm7': (3, 10), 'm7-5': (3, 10), 'dim': (3, 6), 'dim7': (3, 9), 'aug': (4, 8), 'sus4': (5, 7), '7sus4': (5, 10),
    '6': (4, 9), 'm6': (3, 9), 'add9': (4, 14), 'M9': (4, 11), '9': (4, 10), 'm9': (3, 10), '7b9': (4, 10), '7#9': (4, 10), 'mM7': (3, 11), 'aug7': (4, 10), '7#5': (4, 10),
    '69': (4, 9), 'madd9': (3, 14), '5': (7, 12),
}


def _midi(tok):
    o, n = tok.split()
    m = 12 * (int(o[1:]) + 1) + _SEMI[n[0]]
    for c in n[1:]:
        m += 1 if c in '+#' else -1
    return m


def _tok(m):
    return 'o%d %s' % (m // 12 - 1, _NOTE[m % 12])


_prev = [67, 62]


def tones(ch):
    """和音名 → (内声の上, 内声の下, ベース)．VOICING に無い和音は自動で配置する（3度と7度を優先し，前の和音から近い高さへ）"""
    if ch in VOICING:
        v = VOICING[ch]
        _prev[0], _prev[1] = _midi(v[0]), _midi(v[1])
        return v
    base, _, bs = ch.partition('/')
    r, q = _split(base)
    if q not in _QUAL:
        raise ValueError('和音の種類 %r は未定義（band._QUAL に足す）: %s' % (q, ch))
    a, b = _QUAL[q]
    br = _split(bs)[0] if bs else r
    best = None
    for x, y in ((a, b), (b, a)):                  # どちらを上の声にするか
        for ox in range(4, 7):
            for oy in range(3, 6):
                u, l = 12 * ox + (r + x) % 12, 12 * oy + (r + y) % 12
                if not (57 <= l < u <= 77 and u - l <= 10 and u - l >= 2):
                    continue
                cost = abs(u - _prev[0]) + abs(l - _prev[1])
                if best is None or cost < best[0]:
                    best = (cost, u, l)
    if best is None:
        raise ValueError('配置できない: ' + ch)
    _prev[0], _prev[1] = best[1], best[2]
    return _tok(best[1]), _tok(best[2]), _tok(36 + br % 12)


def _fill(tmpl, tok):
    base = _midi(tok)
    rel = {'X': 0, 'O': 12, 'F': 7, 'S': 10}
    out = ''
    i = 0
    while i < len(tmpl):
        ch = tmpl[i]
        i += 1
        if ch in rel:
            j = i
            while j < len(tmpl) and (tmpl[j].isdigit() or tmpl[j] == '.'):
                j += 1
            out += _tok(base + rel[ch]) + tmpl[i:j]
            i = j
        else:
            out += ch
    return out + ' '


def split_bar(bar, beats=4):
    """'F G' → [('F', 2), ('G', 2)]．'F:3 G:1' のように拍数を書ける．N.C. は和音なし"""
    cs = bar.split()
    out = []
    for c in cs:
        if ':' in c:
            n, b = c.split(':')
            out.append((n, int(b)))
        else:
            out.append((c, None))
    free = [k for k, (n, b) in enumerate(out) if b is None]
    if free:
        rest = beats - sum(b for n, b in out if b)
        if rest % len(free):
            raise ValueError('拍数が割り切れない: %r（F:3 G:1 のように書く）' % bar)
        for k in free:
            out[k] = (out[k][0], rest // len(free))
    if sum(b for n, b in out) != beats:
        raise ValueError('拍数の合計が %d でない: %r' % (beats, bar))
    return out


def _bars(chords, patterns, table, part, head, beats=4):
    """chords = 小節ごとの和音名のリスト，patterns = 型の名前（1つ，または小節ごとのリスト．リストの要素を X 入りの生のひな形のリストにすると和音ごとに自由なリズムを書ける）"""
    out = head + ' '
    for k, bar in enumerate(chords):
        pat = patterns if isinstance(patterns, str) else patterns[k]
        for j, (c, b) in enumerate(split_bar(bar, beats)):
            if isinstance(pat, (list, tuple)):
                tm = [pat[j]]
            else:
                full, half, quarter = table[pat]
                tm = {4: [full], 3: [half, quarter], 2: [half], 1: [quarter]}[b]
            if c == 'N.C.':
                out += 'r%s ' % {4: '1', 3: '2.', 2: '2', 1: '4'}[b]
                continue
            t = tones(c)[part]
            for x in tm:
                out += _fill(x, t)
        out += '| '
    return out


def inner(chords, patterns, inst='ep', vol=(10, 9), q=7, beats=4):
    """戻り値: (m1 の MML, m2 の MML)"""
    _prev[0], _prev[1] = 67, 62
    a = _bars(chords, patterns, INNER, 0, '@%s l8 q%d v%d' % (inst, q, vol[0]), beats)
    _prev[0], _prev[1] = 67, 62
    b = _bars(chords, patterns, INNER, 1, '@%s l8 q%d v%d' % (inst, q, vol[1]), beats)
    return a, b


def bass(chords, patterns, inst='tri', q=7, beats=4, octave=0, vol=None):
    s = _bars(chords, patterns, BASS, 2, '@%s l8 q%d%s' % (inst, q, ' v%d' % vol if vol else ''), beats)
    if octave:
        import re
        s = re.sub(r'o(\d)', lambda m: 'o%d' % (int(m.group(1)) + octave), s)
    return s


def section(chords, p1=None, p2=None, inner='pad', iinst='ep', ivol=(10, 9), bass='eight', binst='tri', drums=None, tr=0, beats=4, bars=None, q=None, **extra):
    """1セクションを作る（曲ファイルの定型をまとめたもの）．chords = 小節ごとの和音名．
    p1・p2 = 歌などの MML（p2 を省くと何も鳴らさない）．inner = 内声の型，bass = ベースの型（None で無し）．drums = dict(noi=..., dmc=..., tk=...)"""
    n = bars or len(chords)
    m1, m2 = inner_(chords, inner, iinst, ivol, q if q is not None else (5 if iinst == 'cut' else 8), beats)
    d = dict(bars=n, m1=m1, m2=m2, transpose=tr, **(drums or {}))
    if bass:
        d['tri'] = bass_(chords, bass, binst, beats=beats)
    if beats != 4:
        d['beats'] = beats
        d['steps'] = int(beats * 4)
    if p1:
        d['p1'] = p1
    if p2:
        d['p2'] = p2
    d.update(extra)
    return d


# ---- コード進行表（聴き比べページ用）: 和音名 → 度数表記，移調後の実音
_PC = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
_DEG = ['I', '♭II', 'II', '♭III', 'III', 'IV', '#IV', 'V', '♭VI', 'VI', '♭VII', 'VII']
_NAME = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B']
_NAME_SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']


def _split(ch):
    """'F#m7-5' → (根音のピッチクラス, 残り)"""
    r = _PC[ch[0]]
    i = 1
    while i < len(ch) and ch[i] in '#b':
        r += 1 if ch[i] == '#' else -1
        i += 1
    return r % 12, ch[i:]


def _conv(ch, f):
    if '/' in ch:
        a, b = ch.split('/')
        return _conv(a, f) + '/' + f(_split(b)[0], '', True)
    r, q = _split(ch)
    return f(r, q, False)


def degree(ch):
    def one(name, bassonly):
        r, q = _split(name)
        sharp = '#' in name[1:2]
        d = ('#' + _DEG[(r - 1) % 12]) if sharp and _DEG[r][0] in '♭#' else _DEG[r]
        if bassonly:
            return d
        if q.startswith('m7-5'):
            return d.lower() + 'ø'
        if q.startswith('dim'):
            return d.lower() + '°' + q[3:]
        if q.startswith('m') and not q.startswith('maj'):
            return d.lower() + q[1:]
        return d + q
    if '/' in ch:
        a, b = ch.split('/')
        return one(a, False) + '/' + one(b, True)
    return one(ch, False)


def real(ch, tr):
    sharp_key = tr % 12 in (2, 4, 7, 9, 11)      # シャープ系の調（D E G A B）ではシャープで書く
    def one(name, bassonly):
        r, q = _split(name)
        acc = name[1:2]
        use_sharp = acc == '#' or (sharp_key and acc != 'b')     # 和音名に # / b が付いていればそれに従う
        return (_NAME_SHARP if use_sharp else _NAME)[(r + tr) % 12] + ('' if bassonly else q)
    if '/' in ch:
        x, y = ch.split('/')
        return one(x, False) + '/' + one(y, True)
    return one(ch, False)


inner_, bass_ = inner, bass


def chart(chords, tr=0, beats=4):
    """戻り値: [(度数表記, 実音)] を小節ごとに"""
    out = []
    for bar in chords:
        cs = [c for c, b in split_bar(bar, beats)]
        out.append((' '.join('N.C.' if c == 'N.C.' else degree(c) for c in cs), ' '.join('N.C.' if c == 'N.C.' else real(c, tr) for c in cs)))
    return out
