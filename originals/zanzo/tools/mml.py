#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""ZANZO DRIVE 楽曲コンパイラ: songs/*.mml -> build/songs.inc (src/sound.s が読み込む)

曲ファイル:
  song <名前> [noloop]     曲 (noloop = 最後で止まるジングル)
  sfx <名前> <優先度>      効果音 (songs/sfx.mml)
  speed <n>                16 分音符 1 つのフレーム数 (整数. 6 = 150BPM, 5 = 180BPM, 7 = 129BPM)
  @A: @B:  MMC5 矩形波 1/2 (主旋律・ハモリ)    @C: 本体矩形波 1 (和音)    @T: 三角波    @N: ノイズ (ドラム)
  @S: 本体矩形波 2 (効果音)    @X: ノイズ (効果音)
  !名前: <MML>             マクロ. {名前} で呼ぶ (ドライバのサブルーチンになるのでデータが小さくなる)
MML: c d e f g a b (+ # -), 長さ 1 2 4 8 16 32 と付点, %n = n フレーム, ^ タイ, r 休符, o<n>, > <, l<n>,
     @<音色>, v<0-15>, q<1-8> ゲート, K<n> 移調, D<n> デチューン, S<n> スライド (周期を毎フレーム n 加算), [ ... ]n 繰り返し, L ループ位置
ノイズ: k キック, s スネア, S 長いスネア, h ハット, m 金属的なハット, O オープンハット, c クラッシュ, t タム, x リム, n<0-15> 周期を直接指定
"""
import sys, os, re, glob
from fractions import Fraction

SEMI = {'c': 0, 'd': 2, 'e': 4, 'f': 5, 'g': 7, 'a': 9, 'b': 11}
CH = {'A': 0, 'B': 1, 'C': 2, 'T': 3, 'N': 4, 'S': 5, 'X': 6}

# デューティ列 (発音からのフレームごと, 16 個．0=12.5% 1=25% 2=50% 3=75%)．名前の頭が * なら繰り返す
DSEQ = {
    'atk25':  [1, 1, 2, 2] + [2] * 12,                # 立ち上がりだけ細く
    'atk12':  [0, 0, 1, 1, 2, 2] + [2] * 10,          # 12.5 -> 25 -> 50 と開く (金管風)
    'close':  [2, 2, 2, 1, 1, 1, 0, 0] + [0] * 8,     # 減衰とともに細くなる (撥弦風)
    '*pwm':   [0, 0, 0, 1, 1, 1, 2, 2, 2, 2, 1, 1, 1, 0, 0, 0],   # 揺れ続ける
    '*pwmf':  [1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 2],   # 細かく揺れる
    'blip':   [3, 0] + [1] * 14,
}
# ピッチ列 (周期への加算．正 = 低く，負 = 高く)
PSEQ = {
    'scoop':  [9, 6, 3, 1] + [0] * 12,                # 下からしゃくり上げる
    'fall':   [-6, -3, -1] + [0] * 13,                # 上から落ちて収まる
    'bend':   [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4],   # 伸ばすと下がっていく
    'kick':   [0, 30, 70, 120, 127, 127, 127, 127] + [127] * 8,   # 三角波キック: 急降下
    'tom':    [0, 6, 12, 20, 28, 36, 44, 52] + [60] * 8,
}
# 音色: 名前 -> (音量エンベロープ, デューティ, ビブラート 0-2, アルペジオ名, デューティ列, ピッチ列)
INST = {
    # 旋律
    'lead':   ([12, 15, 14, 13, 12, 12, 11, 11, 10], 2, 1, None, 'atk25', None),
    'brass':  ([8, 11, 13, 15, 14, 13, 13, 12, 12, 11], 2, 1, None, 'atk12', 'scoop'),
    'flute':  ([3, 6, 9, 11, 12, 12, 11, 11, 10], 2, 2, None, None, None),
    'bell':   ([15, 13, 11, 10, 9, 8, 7, 7, 6, 6, 5, 5, 4, 4, 3, 3, 2, 2, 1, 1, 0], 0, 0, None, None, 'fall'),
    'reed':   ([10, 12, 12, 11, 11, 10], 1, 1, None, None, None),
    'thin':   ([12, 14, 13, 12, 11, 10, 10, 9], 0, 1, None, '*pwm', None),
    'pwm':    ([11, 12, 12, 11, 11, 10], 1, 1, None, '*pwm', None),
    'soft':   ([4, 7, 9, 11, 12, 12, 11, 11, 10], 2, 2, None, None, None),
    'lead25': ([13, 15, 14, 13, 12, 11, 11, 10, 10], 1, 1, None, None, None),
    # 伴奏
    'pluck':  ([15, 13, 11, 9, 8, 7, 6, 5, 4, 3, 3, 2, 2, 1, 1, 0], 2, 0, None, 'close', None),
    'harp':   ([13, 11, 9, 8, 7, 6, 5, 5, 4, 4, 3, 3, 2, 2, 1, 1, 0], 1, 0, None, None, None),
    'stab':   ([15, 14, 12, 10, 8, 6, 4, 2, 0], 1, 0, None, 'blip', None),
    'echo':   ([8, 7, 6, 5, 4, 3, 3, 2, 2, 1], 1, 0, None, None, None),
    'pad':    ([5, 7, 8, 9, 9, 9, 8, 8], 1, 2, None, '*pwm', None),
    'drone':  ([4, 5, 6, 7, 7, 7, 6], 2, 0, None, '*pwmf', None),
    'amaj':   ([11, 10, 10, 9, 9, 8, 8, 7], 1, 0, 'maj', None, None),
    'amin':   ([11, 10, 10, 9, 9, 8, 8, 7], 1, 0, 'min', None, None),
    'asus':   ([11, 10, 10, 9, 9, 8, 8, 7], 1, 0, 'sus', None, None),
    'adim':   ([11, 10, 10, 9, 9, 8, 8, 7], 1, 0, 'dim', None, None),
    'a7':     ([11, 10, 10, 9, 9, 8, 8, 7], 1, 0, 'dom7', None, None),
    'am7':    ([11, 10, 10, 9, 9, 8, 8, 7], 1, 0, 'min7', None, None),
    'pmaj':   ([14, 12, 10, 8, 6, 5, 4, 3, 2, 1, 0], 2, 0, 'maj', None, None),
    'pmin':   ([14, 12, 10, 8, 6, 5, 4, 3, 2, 1, 0], 2, 0, 'min', None, None),
    'p7':     ([14, 12, 10, 8, 6, 5, 4, 3, 2, 1, 0], 2, 0, 'dom7', None, None),
    'psus':   ([14, 12, 10, 8, 6, 5, 4, 3, 2, 1, 0], 2, 0, 'sus', None, None),
    'pdim':   ([14, 12, 10, 8, 6, 5, 4, 3, 2, 1, 0], 2, 0, 'dim', None, None),
    'aoct':   ([12, 11, 10, 9, 8, 7, 6, 5, 4], 2, 0, 'oct', None, None),
    # 三角波
    'tri':    ([15], 0, 0, None, None, None),
    'tkick':  ([15, 15, 15, 15, 15, 15, 0], 0, 0, 'kick', None, None),
    'ttom':   ([15, 15, 15, 15, 15, 15, 15, 15, 0], 0, 0, 'tom', None, None),
    # ドラム (ノイズ)
    'nk':     ([15, 12, 8, 4, 0], 0, 0, None, None, None),
    'ns':     ([15, 13, 11, 9, 7, 5, 4, 3, 2, 1, 0], 0, 0, None, None, None),
    'nsl':    ([15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 4, 3, 3, 2, 2, 1, 1, 0], 0, 0, None, None, None),
    'nh':     ([7, 3, 1, 0], 0, 0, None, None, None),
    'nm':     ([6, 4, 2, 1, 0], 0, 0, None, None, None),
    'no':     ([8, 7, 6, 5, 4, 4, 3, 3, 2, 2, 1, 1, 0], 0, 0, None, None, None),
    'nc':     ([15, 14, 13, 12, 11, 10, 9, 9, 8, 8, 7, 7, 6, 6, 5, 5, 4, 4, 3, 3, 2, 2, 1, 1, 0], 0, 0, None, None, None),
    'nt':     ([14, 12, 10, 8, 6, 4, 2, 0], 0, 0, None, None, None),
    'nr':     ([10, 5, 2, 0], 0, 0, None, None, None),
    # 効果音
    'fx':     ([15], 2, 0, None, None, None),
    'fx25':   ([15], 1, 0, None, None, None),
    'fxdec':  ([15, 13, 11, 9, 7, 5, 3, 1, 0], 1, 0, None, None, None),
    'fxlong': ([15, 15, 14, 14, 13, 13, 12, 12, 11, 11, 10, 10, 9, 9, 8, 8, 7, 7, 6, 6, 5, 5, 4, 4, 3, 3, 2, 2, 1, 1, 0], 2, 0, None, '*pwmf', None),
    'nfx':    ([15], 0, 0, None, None, None),
    'nfxdec': ([15, 14, 12, 11, 9, 8, 6, 5, 4, 3, 2, 1, 0], 0, 0, None, None, None),
    'nfxlong': ([15, 15, 14, 14, 13, 13, 12, 12, 11, 11, 10, 10, 9, 9, 8, 8, 7, 7, 6, 6, 5, 5, 4, 4, 3, 3, 2, 2, 1, 1, 0], 0, 0, None, None, None),
}
ARPS = {'maj': [0, 0, 4, 4, 7, 7, 0x80], 'min': [0, 0, 3, 3, 7, 7, 0x80], 'sus': [0, 0, 5, 5, 7, 7, 0x80],
        'dim': [0, 0, 3, 3, 6, 6, 0x80], 'dom7': [0, 4, 7, 10, 0x80], 'min7': [0, 3, 7, 10, 0x80],
        'oct': [0, 0, 12, 12, 0x80], 'kick': [12, 6, 0, -6, -12, -18, 0x81], 'tom': [4, 2, 0, -2, -4, -6, 0x81]}
# ドラム: 文字 -> (音色, ノイズ周期．+16 で金属的な短周期ノイズ)
DRUMS = {'k': ('nk', 0x0D), 's': ('ns', 0x06), 'S': ('nsl', 0x07), 'h': ('nh', 0x01), 'O': ('no', 0x01), 'c': ('nc', 0x03),
         't': ('nt', 0x0A), 'm': ('nm', 0x12), 'x': ('nr', 0x04)}
USED = []; ANAMES = list(ARPS.keys()); DNAMES = list(DSEQ.keys()); PNAMES = list(PSEQ.keys())


def use(nm):
    """音色の番号．本体は番号×6 を 8 ビットで計算するので，表には使う音色だけを入れる（43 個目からは表の外を読んでしまう）"""
    if nm not in USED: USED.append(nm); assert len(USED) <= 42, "音色が多すぎる"
    return USED.index(nm)



class Err(Exception):
    pass


def tokenize(s, noise=False):
    if noise:
        return re.findall(r'\{[A-Za-z0-9_]+\}|@[A-Za-z0-9_]+|[ksShOctmxr](?:%\d+|\d*)\.*|\^(?:%\d+|\d*)\.*|n\d+(?:%\d+)?|[lvq]\d+|[\[\]L|]|\d+', s)
    return re.findall(r'\{[A-Za-z0-9_]+\}|@[A-Za-z0-9_]+|[a-gr][+-]?(?:%\d+|\d*)\.*|\^(?:%\d+|\d*)\.*|[olvqKDS][+-]?\d+|[<>\[\]L|]|\d+', s)


class Comp:
    def __init__(self):
        self.lines = []; self.uid = 0
        self.subs = {}              # (macro, ch, oct, deflen, speed) -> label

    def label(self, base):
        self.uid += 1
        return '%s_%d' % (base, self.uid)

    def compile_stream(self, text, ch, macros, speed, loop=True, top=True, oct_=4, deflen=4):
        """-> (行のリスト, ループ位置ラベル or None)"""
        toks = tokenize(text, ch in (4, 6))
        # 繰り返しを展開
        def expand(i):
            out = []
            while i < len(toks):
                t = toks[i]
                if t == '[':
                    body, i = expand(i + 1)
                    n = 2
                    if i < len(toks) and toks[i].isdigit():
                        n = int(toks[i]); i += 1
                    out += body * n
                elif t == ']':
                    return out, i + 1
                elif t.startswith(']'):
                    return out * 1, i      # (使わない形式)
                else:
                    out.append(t); i += 1
            return out, i
        toks, _ = expand(0)
        ev = []                      # ('note', n, frames) ('rest', frames) ('cmd', bytes) ('call', label) ('loop',)
        st = {'oct': oct_, 'len': deflen}
        pos = Fraction(0); fpos = 0

        def dur(spec):
            nonlocal pos, fpos
            if spec.startswith('%'):
                fr = int(spec[1:].rstrip('.'))
                pos += Fraction(fr, speed); fpos2 = fpos + fr
            else:
                m = re.match(r'(\d*)(\.*)', spec)
                n = int(m.group(1)) if m.group(1) else st['len']
                d = Fraction(16, n); add = d
                for _ in m.group(2):
                    add /= 2; d += add
                pos += d; fpos2 = int(round(pos * speed))
            f = fpos2 - fpos; fpos = fpos2
            return f
        for t in toks:
            c = t[0]
            if c == '{':
                name = t[1:-1]
                if name not in macros: raise Err('未定義のマクロ ' + name)
                if not top:
                    sub, _ = self.compile_events(macros[name], ch, macros, speed, st)
                    ev += sub
                    continue
                key = (name, ch, st['oct'], st['len'], speed)
                if key not in self.subs:
                    lab = self.label('sub')
                    self.subs[key] = lab
                    body, _ = self.compile_stream(macros[name], ch, macros, speed, loop=False, top=False, oct_=st['oct'], deflen=st['len'])
                    self.lines.append('%s:' % lab); self.lines += body; self.lines.append('  .byte $67')
                    self.sublen = getattr(self, 'sublen', {}); self.sublen[lab] = self._last_frames
                ev.append(('call', self.subs[key]))
                fpos += self.sublen[self.subs[key]]; pos = Fraction(fpos, speed)
            elif c == '@':
                nm = t[1:]
                if nm not in INST: raise Err('未定義の音色 ' + nm)
                ev.append(('cmd', [0x62, use(nm)]))
            elif c in 'abcdefg' and ch not in (4, 6) or (c == 'c' and False):
                m = re.match(r'([a-g])([+#-]?)(.*)', t)
                n = SEMI[m.group(1)] + (1 if m.group(2) in ('+', '#') else -1 if m.group(2) == '-' else 0)
                base = 1 if ch == 3 else 2
                idx = (st['oct'] - base) * 12 + n
                if not 0 <= idx < 72: raise Err('音域外 %s (o%d)' % (t, st['oct']))
                ev.append(('note', idx, dur(m.group(3))))
            elif ch in (4, 6) and c in DRUMS:
                inst, per = DRUMS[c]
                ev.append(('cmd', [0x62, use(inst)]))
                ev.append(('note', per, dur(t[1:])))
            elif c == 'n' and ch in (4, 6):
                m = re.match(r'n(\d+)(.*)', t); v = int(m.group(1))
                ev.append(('note', v if v < 16 else (v - 16) | 0x10, dur(m.group(2))))
            elif c == 'r':
                ev.append(('rest', dur(t[1:])))
            elif c == '^':
                f = dur(t[1:])
                for k in range(len(ev) - 1, -1, -1):
                    if ev[k][0] == 'note': ev[k] = ('note', ev[k][1], ev[k][2] + f); break
                    if ev[k][0] == 'rest': ev[k] = ('rest', ev[k][1] + f); break
            elif c == 'o': st['oct'] = int(t[1:])
            elif c == '>': st['oct'] += 1
            elif c == '<': st['oct'] -= 1
            elif c == 'l': st['len'] = int(t[1:])
            elif c == 'v': ev.append(('cmd', [0x63, int(t[1:])]))
            elif c == 'q': ev.append(('cmd', [0x6B, int(t[1:])]))
            elif c == 'K': ev.append(('cmd', [0x68, int(t[1:]) & 255]))
            elif c == 'D': ev.append(('cmd', [0x69, int(t[1:]) & 255]))
            elif c == 'S': ev.append(('cmd', [0x6A, int(t[1:]) & 255]))
            elif c == 'L': ev.append(('loop',)); self._loopf = fpos
            elif c == '|': pass
            else: raise Err('解釈できない ' + t)
        self._last_frames = fpos
        if top: self._last_frames = fpos - getattr(self, '_loopf', 0); self._loopf = 0
        out = []; looplab = None
        for e in ev:
            if e[0] == 'note' or e[0] == 'rest':
                f = e[-1]
                if f <= 0: continue
                first = min(f, 255)
                out.append('  .byte $%02X,%d' % (e[1] if e[0] == 'note' else 0x60, first))
                f -= first
                while f > 0:
                    k = min(f, 255); out.append('  .byte $%02X,%d' % (0x61 if e[0] == 'note' else 0x60, k)); f -= k
            elif e[0] == 'cmd':
                out.append('  .byte ' + ','.join('$%02X' % b for b in e[1]))
            elif e[0] == 'call':
                out.append('  .byte $66\n  .word %s' % e[1])
            elif e[0] == 'loop':
                looplab = self.label('loop'); out.append('%s:' % looplab)
        return out, looplab

    def compile_events(self, text, ch, macros, speed, st):
        raise Err('マクロの入れ子は 1 段まで')


def parse_file(path):
    items = []; cur = None
    for raw in open(path, encoding='utf-8'):
        line = re.sub(r'\s#.*$', '', raw.rstrip()) if not raw.lstrip().startswith('#') else ''
        if not line.strip(): continue
        w = line.split()
        if w[0] in ('song', 'sfx'):
            cur = {'kind': w[0], 'name': w[1], 'arg': w[2] if len(w) > 2 else '', 'speed': 6, 'ch': {}, 'mac': {}}
            items.append(cur)
        elif w[0] == 'speed': cur['speed'] = int(w[1])
        elif line.startswith('@') and line[2:3] == ':' and line[1] in CH:
            cur['ch'][CH[line[1]]] = cur['ch'].get(CH[line[1]], '') + ' ' + line[3:]
        elif line.startswith('!'):
            nm, body = line[1:].split(':', 1)
            cur['mac'][nm.strip()] = cur['mac'].get(nm.strip(), '') + ' ' + body
        else: raise Err('%s: 解釈できない行: %s' % (path, line))
    return items


def nbytes(lines):
    n = 0
    for l in lines:
        for part in l.split('\n'):
            part = part.strip()
            if part.startswith('.byte'): n += part.count(',') + 1
            elif part.startswith('.word'): n += 2 * (part.count(',') + 1)
    return n


def main():
    items = []
    for p in sorted(glob.glob('songs/*.mml')):
        items += parse_file(p)
    songs = [i for i in items if i['kind'] == 'song']; sfxs = [i for i in items if i['kind'] == 'sfx']
    comp = Comp(); F = ['; 自動生成 (tools/mml.py): 固定バンクに置く表と効果音', 'SONG_NONE = 0']
    stbl = ['  .word 0,0,0,0,0']; sbank = [0x8C]
    banks = [[], []]; used = [0, 0]; BANKNO = [0x8C, 0x8B]
    for si, s in enumerate(songs):
        F.append('SONG_%s = %d' % (s['name'].upper(), si + 1))
        comp.subs = {}; comp.lines = []; comp._loopf = 0
        ptrs = []; body = []
        for ch in range(5):
            if ch not in s['ch']: ptrs.append('0'); continue
            lab = 'sng_%s_%d' % (s['name'], ch)
            try:
                out, loop = comp.compile_stream(s['ch'][ch], ch, s['mac'], s['speed'])
            except Err as e:
                sys.exit('MML エラー (%s ch%d): %s' % (s['name'], ch, e))
            s.setdefault('frames', {})[ch] = comp._last_frames
            body.append('%s:' % lab); body += out
            if s['arg'] == 'noloop': body.append('  .byte $65')
            else:
                if loop is None:
                    body.insert(len(body) - len(out), 'lp_%s:' % lab); loop = 'lp_%s' % lab
                body.append('  .byte $64\n  .word %s' % loop)
            ptrs.append(lab)
        body = comp.lines + body
        n = nbytes(body)
        bi = 0 if used[0] + n <= 0x2000 else 1
        assert used[bi] + n <= 0x2000, '曲データがバンクに入らない'
        used[bi] += n; banks[bi] += body
        stbl.append('  .word ' + ','.join(ptrs)); sbank.append(BANKNO[bi])
        fr = s.get('frames', {})
        if len(set(fr.values())) > 1: print('  注意: %s のチャンネル長が不揃い %s' % (s['name'], fr))
        print('  song %-10s 1 周 %5.1f 秒  %4d バイト  %s' % (s['name'], max(fr.values()) / 60.0, n, s['arg']))
    comp.subs = {}; comp.lines = []
    ftbl = []; fpri = []; fbody = []
    for fi, s in enumerate(sfxs):
        F.append('SFX_%s = %d' % (s['name'].upper(), fi + 1))
        ptrs = []
        for ch in (5, 6):
            if ch not in s['ch']: ptrs.append('0'); continue
            lab = 'sfx_%s_%d' % (s['name'], ch)
            try:
                out, _ = comp.compile_stream(s['ch'][ch], ch, s['mac'], s['speed'])
            except Err as e:
                sys.exit('MML エラー (sfx %s): %s' % (s['name'], e))
            fbody.append('%s:' % lab); fbody += out; fbody.append('  .byte $65')
            ptrs.append(lab)
        ftbl.append('  .word ' + ','.join(ptrs)); fpri.append(int(s['arg'] or 1))
    F.append('song_tbl:'); F += stbl
    F.append('song_bank: .byte ' + ','.join('$%02X' % b for b in sbank))
    F.append('sfx_tbl:'); F += ftbl
    F.append('sfx_pri: .byte ' + ','.join(str(p) for p in fpri))
    F.append('inst_tbl:')
    for i, nm in enumerate(USED):
        env, duty, vib, arp, ds, ps = INST[nm]
        dv = 0 if ds is None else (DNAMES.index(ds) + 1) | (0x80 if ds.startswith('*') else 0)
        pv = 0 if ps is None else PNAMES.index(ps) + 1
        F.append('  .word env_%d\n  .byte $%02X,$%02X,$%02X,$%02X' % (i, duty << 6, (vib << 4) | (ANAMES.index(arp) + 1 if arp else 0), dv, pv))
    for i, nm in enumerate(USED):
        F.append('env_%d: .byte ' % i + ','.join(str(v) for v in INST[nm][0]) + ',$FF')
    F.append('dseq_tbl:')
    for nm in DNAMES: F.append('  .byte ' + ','.join('$%02X' % (v << 6) for v in DSEQ[nm]))
    F.append('pseq_tbl:')
    for nm in PNAMES: F.append('  .byte ' + ','.join('$%02X' % (v & 255) for v in PSEQ[nm]))
    F.append('arp_lo: .lobytes ' + ','.join('arp_%d' % i for i in range(len(ANAMES))))
    F.append('arp_hi: .hibytes ' + ','.join('arp_%d' % i for i in range(len(ANAMES))))
    for i, nm in enumerate(ANAMES):
        F.append('arp_%d: .byte ' % i + ','.join('$%02X' % (v & 255) for v in ARPS[nm]))
    per = [int(round(1789773.0 / (16 * 440.0 * 2 ** ((n - 33) / 12.0)))) - 1 for n in range(72)]
    F.append('per_lo: .byte ' + ','.join('$%02X' % (p & 255) for p in per))
    F.append('per_hi: .byte ' + ','.join('$%02X' % (p >> 8) for p in per))
    vt = [0 if (e == 0 or v == 0) else max(1, int(round(e * v / 15.0))) for e in range(16) for v in range(16)]
    for i in range(0, 256, 16):
        F.append(('voltab: ' if i == 0 else '  ') + '.byte ' + ','.join(str(v) for v in vt[i:i + 16]))
    F += comp.lines + fbody
    open('build/songs_fixed.inc', 'w').write('\n'.join(F) + '\n')
    print('  songs: %d (バンク使用 %d / %d バイト), sfx: %d' % (len(songs), used[0], used[1], len(sfxs)))


if __name__ == '__main__':
    main()
