#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""FamilyBird3 音楽コンパイラ: songs/*.mml -> build/music.s, build/sound.inc

曲ファイル (songs/NN_名前.mml) … 1 ファイル 1 曲．ファイル名の番号順に SONG_名前 が割り当てられる
  song <名前> [noloop]        noloop = ジングル (最後で止まる)
  speed <n>                   16 分音符のフレーム数 (小数可. 5 なら 180BPM)
  !NAME: <MML>                マクロ定義 (複数行で追記)．{NAME} で展開
  @sq1: @sq2: @tri: @noi: @dpc: @m5a: @m5b: <MML>   チャンネル (複数行で追記)
      sq1/sq2 = 2A03 矩形波, tri = 三角波, noi = ノイズ, dpc = DPCM, m5a/m5b = MMC5 矩形波

効果音ファイル (songs/sfx.mml)
  sfx <名前>   … 以降の @sq: / @noi: がその効果音．speed は 1 (16 分音符 = 1 フレーム) が基準

MML:
  c d e f g a b (+ # -)  音符.  長さ 1,2,4,8,16,32 と付点.  ^長さ でタイ.  r 休符.  w<n> n フレームの休符
  o<n> オクターブ / > 上げる / < 下げる / l<n> 既定の長さ (l2. のように付点も可) / @名前 音色 / v<n> 音量 0-15
  q<n> ゲート 1-8 (8 = 切らない) / K<n> 移調 (半音) / D<n> デチューン (周期に足す. 重ねて厚みを出す)
  [ ... ]n  くり返し (n 省略時は 1 回) / L ループ位置 / | 小節線 (無視) / 行中の「空白 + #」以降はコメント
  E<n>( ... )  n フレーム遅らせる (頭に休符を入れ，末尾を同じだけ削る．エコー用)
  ノイズ ch: n<周期>:<長さ> で周期 (0-15, +16 で金属音) を直接指定.  h=ハット閉 H=ハット開 s=スネア S=強スネア b=キック c=クラッシュ x=チック
             m=金属ハット z=シェイカー p=しずく
  DPCM ch : k=キック s=スネア t=タム高 T=タム低
  三角波 ch: @trik (キック) @trit (タム) をベースの合間に挟める．@triv は旋律用 (ビブラートつき)
  音色の一覧と作り (デューティ列・エンベロープ・アルペジオ) はこのファイルの INSTRUMENTS / ARPS / DUTYSEQ

差し替え: songs/ の MML を同じファイル名で置き換えて ./build.sh すれば，その曲だけ入れ替わる．
"""
import sys, os, re, glob, math
from fractions import Fraction

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
B = os.path.join(ROOT, 'build')
CHANNELS = ['sq1', 'sq2', 'tri', 'noi', 'dpc', 'm5a', 'm5b']
NOTE_SEMI = {'c': 0, 'd': 2, 'e': 4, 'f': 5, 'g': 7, 'a': 9, 'b': 11}

# アルペジオ表 (半音の列. 1 フレームごとに進む). 3 番目が True なら最後の値で止まる (装飾音・アタック用)
ARPS = [
    ('M', [0, 0, 4, 4, 7, 7], False), ('m', [0, 0, 3, 3, 7, 7], False), ('7', [0, 0, 4, 4, 7, 7, 10, 10], False),
    ('m7', [0, 0, 3, 3, 7, 7, 10, 10], False), ('s', [0, 0, 5, 5, 7, 7], False), ('o', [0, 0, 12, 12], False),
    ('d', [0, 0, 3, 3, 6, 6], False), ('M7', [0, 0, 4, 4, 7, 7, 11, 11], False), ('5', [0, 0, 7, 7], False),
    # 1 フレーム刻みの高速アルペジオ (和音に聞こえる)
    ('fM', [0, 4, 7, 12], False), ('fm', [0, 3, 7, 12], False), ('f7', [0, 4, 7, 10], False), ('fm7', [0, 3, 7, 10], False),
    ('fs', [0, 5, 7, 12], False), ('fM7', [0, 4, 7, 11], False), ('f6', [0, 4, 7, 9], False), ('fd', [0, 3, 6, 9], False),
    # 止まる型: 上からのオクターブ打ち, 下からのしゃくり, 上からの装飾音, 5 度落ち
    ('blip', [12, 12, 0], True), ('scoop', [-2, -1, -1, 0], True), ('grace', [2, 2, 0], True), ('fall5', [7, 7, 4, 0], True),
    ('kickdrop', [12, 7, 3, 0, -4, -8], True),
]
ARP_ID = {n: i + 1 for i, (n, _, _) in enumerate(ARPS)}

# デューティ列 (0=12.5% 1=25% 2=50% 3=75%). 2 番目が True ならくり返す (うねる音色), False なら最後の値で止まる
DUTYSEQ = [
    ('pwm', [2, 2, 2, 2, 1, 1, 1, 1, 0, 0, 0, 0, 1, 1, 1, 1], True),      # ゆっくりうねる
    ('pwmfast', [2, 2, 1, 1, 0, 0, 1, 1], True),                           # 速くうねる
    ('open', [0, 0, 1, 1, 2], False),                                      # 細い音から開く (金管風)
    ('close', [2, 2, 1, 1, 0], False),                                     # 太い音から細く (はじく音)
    ('wah', [0, 0, 0, 1, 1, 2, 2, 2, 1, 1], True),                         # ワウ
    ('snap', [3, 2], False),                                               # アタックだけ 75%
]
DUTY_ID = {n: i + 1 for i, (n, _, _) in enumerate(DUTYSEQ)}

# 音色: 名前, duty, 音量エンベロープ (末尾が 'L' ならくり返し = トレモロ. なければ最後の値を保つ),
#       アルペジオ, ビブラート深さ(0-3), ビブラート開始, スライド(周期/フレーム), デューティ列
INSTRUMENTS = [
    # ---- リード ----
    ('lead',   2, [11, 13, 12, 11, 10, 10, 9, 9, 8, 8, 8, 7], None, 0, 0, 0, None),
    ('lead25', 1, [11, 13, 12, 11, 10, 10, 9, 9, 8, 8, 8, 7], None, 0, 0, 0, None),
    ('nasal',  0, [12, 13, 12, 11, 10, 10, 9, 9, 8, 8], None, 1, 18, 0, None),
    ('sing',   2, [8, 10, 12, 12, 11, 11, 10, 10, 10, 9, 9, 9, 8], None, 2, 14, 0, None),
    ('soft',   2, [4, 6, 8, 9, 10, 10, 9, 9, 9, 8], None, 1, 12, 0, None),
    ('pwm',    2, [10, 12, 12, 11, 11, 10, 10, 10, 9], None, 1, 20, 0, 'pwm'),
    ('pwmf',   2, [11, 12, 11, 10, 10, 9, 9, 8], None, 0, 0, 0, 'pwmfast'),
    ('brass',  1, [6, 9, 11, 12, 12, 11, 11, 10, 10, 9], None, 1, 16, 0, 'open'),
    ('scoop',  2, [10, 12, 12, 11, 11, 10, 10, 9, 9], 'scoop', 2, 16, 0, None),
    ('grace',  1, [12, 13, 12, 11, 10, 9, 9, 8, 8, 7], 'grace', 0, 0, 0, None),
    ('stac',   1, [13, 12, 10, 7, 4, 2, 0], None, 0, 0, 0, 'snap'),
    ('wah',    1, [11, 12, 12, 11, 10, 10, 9, 9, 8], None, 0, 0, 0, 'wah'),
    ('hero',   3, [12, 13, 13, 12, 12, 11, 11, 10, 10, 10, 9], None, 2, 12, 0, None),
    ('trem',   2, [9, 9, 8, 6, 5, 6, 8, 'L'], None, 0, 0, 0, None),
    # ---- はじく音・鈴 ----
    ('pluck',  1, [13, 10, 8, 6, 5, 4, 3, 2, 1, 0], None, 0, 0, 0, 'close'),
    ('bell',   0, [14, 11, 9, 7, 6, 5, 4, 4, 3, 3, 2, 2, 1, 1, 0], None, 0, 0, 0, None),
    ('mbox',   1, [13, 10, 8, 7, 6, 5, 4, 4, 3, 3, 2, 2, 2, 1, 1, 1, 0], 'blip', 0, 0, 0, None),
    ('harp',   2, [12, 10, 8, 7, 6, 5, 5, 4, 4, 3, 3, 2, 2, 1, 0], None, 0, 0, 0, 'close'),
    ('stab',   1, [13, 11, 8, 5, 3, 1, 0], None, 0, 0, 0, None),
    # ---- 持続音 ----
    ('pad',    1, [3, 4, 5, 6, 6, 6, 5], None, 1, 20, 0, None),
    ('padw',   2, [2, 3, 4, 5, 5, 5, 4], None, 1, 24, 0, 'pwm'),
    ('echo',   2, [5, 5, 4, 4, 3, 3, 3, 2], None, 0, 0, 0, None),
    ('echo25', 1, [5, 5, 4, 4, 3, 3, 3, 2], None, 0, 0, 0, None),
    # ---- ベース (矩形波) ----
    ('bassp',  2, [11, 10, 9, 8, 7, 6, 5, 5, 4], None, 0, 0, 0, None),
    ('slap',   0, [14, 11, 8, 6, 5, 4, 3, 2, 0], 'blip', 0, 0, 0, 'close'),
    # ---- 和音 (2 フレーム刻み) ----
    ('arpM',   1, [10, 9, 9, 8, 8, 8, 7, 7, 7, 6], 'M', 0, 0, 0, None),
    ('arpm',   1, [10, 9, 9, 8, 8, 8, 7, 7, 7, 6], 'm', 0, 0, 0, None),
    ('arp7',   1, [10, 9, 9, 8, 8, 8, 7, 7, 7, 6], '7', 0, 0, 0, None),
    ('arpm7',  1, [10, 9, 9, 8, 8, 8, 7, 7, 7, 6], 'm7', 0, 0, 0, None),
    ('arpM7',  1, [10, 9, 9, 8, 8, 8, 7, 7, 7, 6], 'M7', 0, 0, 0, None),
    ('arps',   1, [10, 9, 9, 8, 8, 8, 7, 7, 7, 6], 's', 0, 0, 0, None),
    ('arpd',   1, [10, 9, 9, 8, 8, 8, 7, 7, 7, 6], 'd', 0, 0, 0, None),
    ('arp5',   1, [10, 9, 9, 8, 8, 8, 7, 7, 7, 6], '5', 0, 0, 0, None),
    ('arpo',   2, [11, 10, 9, 8, 8, 7, 7, 6], 'o', 0, 0, 0, None),
    # ---- 和音 (1 フレーム刻み・短く切る) ----
    ('fM',     2, [11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0], 'fM', 0, 0, 0, None),
    ('fm',     2, [11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0], 'fm', 0, 0, 0, None),
    ('f7',     2, [11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0], 'f7', 0, 0, 0, None),
    ('fm7',    2, [11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0], 'fm7', 0, 0, 0, None),
    ('fs',     2, [11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0], 'fs', 0, 0, 0, None),
    ('fM7',    2, [11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0], 'fM7', 0, 0, 0, None),
    ('f6',     2, [11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0], 'f6', 0, 0, 0, None),
    ('fd',     2, [11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0], 'fd', 0, 0, 0, None),
    # ---- 三角波 ----
    ('tri',    0, [15], None, 0, 0, 0, None),
    ('trip',   0, [15, 15, 15, 15, 15, 15, 15, 0], None, 0, 0, 0, None),
    ('trik',   0, [15, 15, 15, 15, 15, 0], 'kickdrop', 0, 0, 30, None),      # 三角波キック
    ('trit',   0, [15, 15, 15, 15, 15, 15, 15, 15, 0], None, 0, 0, 14, None),  # 三角波タム
    ('triv',   0, [15], None, 1, 18, 0, None),                                # 旋律用 (ビブラート)
    # ---- ノイズ ----
    ('nz_hat',  0, [8, 4, 2, 0], None, 0, 0, 0, None),
    ('nz_ohat', 0, [7, 6, 5, 4, 4, 3, 3, 2, 2, 1, 1, 0], None, 0, 0, 0, None),
    ('nz_snare', 0, [13, 11, 9, 7, 5, 4, 3, 2, 1, 0], None, 0, 0, 0, None),
    ('nz_snare2', 0, [15, 13, 11, 9, 7, 6, 5, 4, 3, 2, 1, 0], None, 0, 0, 0, None),
    ('nz_kick', 0, [14, 10, 6, 3, 0], None, 0, 0, 2, None),
    ('nz_crash', 0, [12, 11, 10, 9, 8, 8, 7, 7, 6, 6, 5, 5, 4, 4, 3, 3, 2, 2, 1, 1, 0], None, 0, 0, 0, None),
    ('nz_tick', 0, [6, 2, 0], None, 0, 0, 0, None),
    ('nz_shaker', 0, [3, 5, 6, 4, 2, 1, 0], None, 0, 0, 0, None),
    ('nz_drip', 0, [10, 6, 3, 1, 0], None, 0, 0, -1, None),
    # ---- 効果音用 ----
    ('fx_up',   1, [12, 12, 11, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0], None, 0, 0, -6, None),
    ('fx_down', 2, [13, 13, 12, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0], None, 0, 0, 10, None),
    ('fx_blip', 2, [13, 11, 8, 5, 2, 0], None, 0, 0, 0, None),
    ('fx_fall', 0, [13, 12, 11, 10, 10, 9, 9, 8, 8, 7, 7, 6, 6, 5, 4, 3, 2, 1, 0], None, 0, 0, 24, None),
    ('fx_rise', 2, [10, 11, 12, 12, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0], None, 0, 0, -12, 'pwmfast'),
    ('fx_nz',   0, [14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0], None, 0, 0, 0, None),
    ('fx_nzup', 0, [10, 10, 9, 9, 8, 8, 7, 6, 5, 4, 3, 2, 1, 0], None, 0, 0, -1, None),
]
INST_ID = {t[0]: i for i, t in enumerate(INSTRUMENTS)}
assert len(INSTRUMENTS) <= 64

# ノイズ: h=ハット閉 H=ハット開 s=スネア S=強スネア b=キック c=クラッシュ x=チック m=金属ハット z=シェイカー p=しずく
NOISE_DRUMS = {'h': (1, 'nz_hat'), 'H': (2, 'nz_ohat'), 'x': (0, 'nz_tick'), 's': (6, 'nz_snare'),
               'S': (5, 'nz_snare2'), 'b': (9, 'nz_kick'), 'c': (3, 'nz_crash'),
               'm': (16 + 2, 'nz_hat'), 'z': (1, 'nz_shaker'), 'p': (16 + 4, 'nz_drip')}
DPCM_DRUMS = {'k': 0, 's': 1, 't': 2, 'T': 3}

class MMLError(Exception): pass

def strip_comment(line):
    m = re.search(r'(^|\s)#', line)
    return line[:m.start()] if m else line

def expand(text, macros, depth=0):
    if depth > 20: raise MMLError('macro recursion')
    def rep(m):
        if m.group(1) not in macros: raise MMLError('unknown macro ' + m.group(1))
        return ' ' + expand(macros[m.group(1)], macros, depth + 1) + ' '
    return re.sub(r'\{(\w+)\}', rep, text)

class Chan:
    def __init__(self, kind, speed):
        self.kind = kind; self.speed = Fraction(speed)
        self.o = 4; self.l = Fraction(4); self.q = 8; self.K = 0
        self.pos = Fraction(0)          # 16 分音符単位
        self.ev = []                    # ('note', n, frames) / ('rest', frames) / ('inst', i) / ('vol', v) / ('det', d) / ('loop',)
        self.cur_inst = None

    def frames(self, length16):
        a = round(self.pos * self.speed); self.pos += length16
        return round(self.pos * self.speed) - a

    def add_rest(self, fr):
        if fr <= 0: return
        if self.ev and self.ev[-1][0] == 'rest': self.ev[-1] = ('rest', self.ev[-1][1] + fr)
        else: self.ev.append(('rest', fr))

    def set_inst(self, name):
        if name not in INST_ID: raise MMLError('unknown instrument @' + name)
        if self.cur_inst != name:
            self.cur_inst = name; self.ev.append(('inst', INST_ID[name]))

    def parse(self, s):
        i = 0; n = len(s)
        def num(default=None, signed=False):
            nonlocal i
            m = re.match(r'[+-]?\d+' if signed else r'\d+', s[i:])
            if not m:
                if default is None: raise MMLError('number expected at: ' + s[i:i+20])
                return default
            i += m.end(); return int(m.group())
        def length():
            nonlocal i
            m = re.match(r'\d+', s[i:])
            if m:
                i += m.end(); L = Fraction(16, int(m.group()))
            else: L = Fraction(16) / self.l
            d = L
            while i < n and s[i] == '.':
                d /= 2; L += d; i += 1
            while i < n and s[i] == '^':
                i += 1; L += length()
            return L
        while i < n:
            ch = s[i]
            if ch in ' \t|\n': i += 1; continue
            if ch == '[':
                depth = 1; j = i + 1
                while j < n and depth:
                    if s[j] == '[': depth += 1
                    elif s[j] == ']': depth -= 1
                    j += 1
                body = s[i+1:j-1]; i = j
                cnt = num(1)
                for _ in range(cnt): self.parse(body)
                continue
            if ch == 'E':
                i += 1; d = num()
                if s[i] != '(': raise MMLError('E<n>( expected')
                depth = 1; j = i + 1
                while j < n and depth:
                    if s[j] == '(': depth += 1
                    elif s[j] == ')': depth -= 1
                    j += 1
                body = s[i+1:j-1]; i = j
                start = len(self.ev)
                self.add_rest(d); mark = len(self.ev)
                self.parse(body)
                # 末尾を d フレーム削る
                rem = d
                while rem > 0 and len(self.ev) > mark:
                    e = self.ev[-1]
                    if e[0] in ('note', 'rest'):
                        fr = e[-1]
                        if fr > rem:
                            self.ev[-1] = e[:-1] + (fr - rem,); rem = 0
                        else:
                            self.ev.pop(); rem -= fr
                    else: self.ev.pop()
                continue
            i += 1
            if ch in 'cdefgab' and self.kind in ('sq', 'tri'):
                semi = NOTE_SEMI[ch]
                while i < n and s[i] in '+#-':
                    semi += -1 if s[i] == '-' else 1; i += 1
                fr = self.frames(length())
                note = (self.o - 1) * 12 + semi + self.K + (12 if self.kind == 'tri' else 0)
                if not 0 <= note < 0x60: raise MMLError('note out of range (o%d %s)' % (self.o, ch))
                on = fr if self.q >= 8 or fr < 2 else max(1, fr * self.q // 8)
                self.ev.append(('note', note, on)); self.add_rest(fr - on)
            elif ch == 'r': self.add_rest(self.frames(length()))
            elif ch == 'w':
                fr = num(); self.pos += Fraction(fr) / self.speed; self.add_rest(fr)
            elif self.kind == 'noi' and ch in NOISE_DRUMS:
                per, inst = NOISE_DRUMS[ch]
                fr = self.frames(length()); self.set_inst(inst); self.ev.append(('note', per, fr))
            elif self.kind == 'noi' and ch == 'n':       # n<周期> 直接指定
                per = num()
                if i < n and s[i] == ':': i += 1
                fr = self.frames(length()); self.ev.append(('note', per, fr))
            elif self.kind == 'dpc' and ch in DPCM_DRUMS:
                fr = self.frames(length()); self.ev.append(('note', DPCM_DRUMS[ch], fr))
            elif ch == 'o': self.o = num()
            elif ch == '>': self.o += 1
            elif ch == '<': self.o -= 1
            elif ch == 'l':
                L = Fraction(16, num()); d = L
                while i < n and s[i] == '.':
                    d /= 2; L += d; i += 1
                self.l = Fraction(16) / L
            elif ch == 'q': self.q = num()
            elif ch == 'v': self.ev.append(('vol', num()))
            elif ch == 'K': self.K = num(signed=True)
            elif ch == 'D': self.ev.append(('det', num(signed=True) & 0xFF))
            elif ch == 'L': self.ev.append(('loop',))
            elif ch == '@':
                m = re.match(r'\w+', s[i:]); i += m.end(); self.set_inst(m.group())
            else:
                raise MMLError('unexpected "%s" in %s channel near: %s' % (ch, self.kind, s[max(0, i-10):i+10]))

def to_cmds(ev):
    """イベント列 -> コマンド (バイト列のタプル) の列. ('loop',) はそのまま残す"""
    out = []
    for e in ev:
        if e[0] == 'note':
            fr = e[2]; first = min(fr, 255)
            out.append((e[1], first)); fr -= first
            while fr > 0:
                k = min(fr, 255); out.append((0x87, k)); fr -= k
        elif e[0] == 'rest':
            fr = e[1]
            while fr > 0:
                k = min(fr, 255); out.append((0x80, k)); fr -= k
        elif e[0] == 'inst': out.append((0x81, e[1]))
        elif e[0] == 'vol': out.append((0x84, e[1]))
        elif e[0] == 'det': out.append((0x89, e[1]))
        elif e[0] == 'loop': out.append(('loop',))
    return out

def compress(chans):
    """チャンネルごとのコマンド列から，くり返し出てくる並びをフレーズ (サブルーチン) に切り出す"""
    subs = []
    def size(seq): return sum(len(c) for c in seq)
    for _ in range(60):
        best = None
        for L in (48, 32, 24, 16, 12, 8, 6, 4, 3):
            table = {}
            for ci, seq in enumerate(chans):
                for i in range(0, len(seq) - L + 1):
                    w = tuple(seq[i:i+L])
                    if any(c[0] in ('loop', 'call') for c in w): continue
                    table.setdefault(w, []).append((ci, i))
            for w, occ in table.items():
                # 重ならない出現を数える
                cnt = 0; last = {}
                picked = []
                for ci, i in occ:
                    if ci in last and i < last[ci] + L: continue
                    last[ci] = i; cnt += 1; picked.append((ci, i))
                if cnt < 2: continue
                b = size(w)
                saving = cnt * b - (cnt * 3 + b + 1)
                if saving > 0 and (best is None or saving > best[0]):
                    best = (saving, w, picked)
            if best and best[0] > 40: break
        if not best: break
        _, w, picked = best
        sid = len(subs); subs.append(list(w))
        for ci, i in sorted(picked, key=lambda t: -t[1]):
            chans[ci][i:i+len(w)] = [('call', sid)]
    return subs

def compile_song(path):
    name = None; noloop = False; speed = 6.0
    macros = {}; chtext = {c: '' for c in CHANNELS}
    for ln, raw in enumerate(open(path, encoding='utf-8'), 1):
        line = strip_comment(raw).strip()
        if not line: continue
        if line.startswith('song '):
            p = line.split(); name = p[1]; noloop = 'noloop' in p[2:]
        elif line.startswith('speed '): speed = float(line.split()[1])
        elif line.startswith('!'):
            k, v = line[1:].split(':', 1); macros[k.strip()] = macros.get(k.strip(), '') + ' ' + v
        elif line.startswith('@') and ':' in line and line[1:line.index(':')] in CHANNELS:
            c = line[1:line.index(':')]; chtext[c] += ' ' + line[line.index(':')+1:]
        else: raise MMLError('%s:%d: cannot parse: %s' % (path, ln, line))
    chans = []
    lens = {}
    for c in CHANNELS:
        if not chtext[c].strip(): chans.append(None); continue
        kind = {'tri': 'tri', 'noi': 'noi', 'dpc': 'dpc'}.get(c, 'sq')
        ch = Chan(kind, Fraction(speed).limit_denominator(64))
        if kind == 'tri': ch.set_inst('tri')
        try: ch.parse(expand(chtext[c], macros))
        except MMLError as e: raise MMLError('%s @%s: %s' % (os.path.basename(path), c, e))
        chans.append(to_cmds(ch.ev)); lens[c] = sum(e[-1] for e in ch.ev if e[0] in ('note', 'rest'))
    if len(set(lens.values())) > 1:
        print('  注意: %s のチャンネル長が揃っていません %s' % (os.path.basename(path), lens))
    return name, noloop, chans, max(lens.values()) if lens else 0

def emit_song(prefix, noloop, chans):
    """アセンブリ行の列とバイト数を返す"""
    live = [c for c in chans if c is not None]
    subs = compress(live)
    lines = []; total = 14
    lines.append('%s:' % prefix)
    lines.append('  .word ' + ','.join(('%s_c%d' % (prefix, i)) if c is not None else '0' for i, c in enumerate(chans)))
    def emit_seq(seq):
        nonlocal total
        for c in seq:
            if c[0] == 'loop': continue
            if c[0] == 'call':
                lines.append('  .byte $85, <%s_s%d, >%s_s%d' % (prefix, c[1], prefix, c[1])); total += 3
            else:
                lines.append('  .byte ' + ','.join('$%02X' % b for b in c)); total += len(c)
    for i, c in enumerate(chans):
        if c is None: continue
        lines.append('%s_c%d:' % (prefix, i))
        if any(x[0] == 'loop' for x in c):
            k = [x[0] for x in c].index('loop')
            emit_seq(c[:k]); lines.append('%s_l%d:' % (prefix, i)); emit_seq(c[k+1:])
        else:
            lines.append('%s_l%d:' % (prefix, i)); emit_seq(c)
        if noloop: lines.append('  .byte $83'); total += 1
        else: lines.append('  .byte $82, <%s_l%d, >%s_l%d' % (prefix, i, prefix, i)); total += 3
    for si, s in enumerate(subs):
        lines.append('%s_s%d:' % (prefix, si)); emit_seq(s); lines.append('  .byte $86'); total += 1
    return lines, total

# ---------------------------------------------------------------- DPCM (合成ドラム)
def dpcm_encode(samples):
    """-1..1 の波形 -> DPCM バイト列 (1 ビット = +-2)．長さは 16n+1 バイトに揃える"""
    level = 32.0; bits = []
    for s in samples:
        target = 32 + s * 30
        if target > level: bits.append(1); level = min(63, level + 1)
        else: bits.append(0); level = max(0, level - 1)
    nbytes = (len(bits) + 7) // 8
    L = max(1, math.ceil((nbytes - 1) / 16)); nbytes = L * 16 + 1
    while len(bits) < nbytes * 8: bits.append(len(bits) & 1)     # 無音 (交互) で埋める
    out = bytearray()
    for i in range(nbytes):
        b = 0
        for k in range(8): b |= bits[i*8+k] << k
        out.append(b)
    return bytes(out), L

def make_dpcm():
    import random
    rnd = random.Random(1)
    FS = 33143.9
    def synth(dur, f0, f1, noise=0.0, decay=18.0, tone=1.0):
        n = int(dur * FS); out = []; ph = 0.0; lp = 0.0
        for i in range(n):
            t = i / FS
            f = f1 + (f0 - f1) * math.exp(-t * 30)
            ph += 2 * math.pi * f / FS
            env = math.exp(-t * decay) * min(1.0, i / 30.0)
            nz = rnd.uniform(-1, 1); lp = lp * 0.6 + nz * 0.4
            out.append(env * (tone * math.sin(ph) + noise * lp))
        return out
    kick = synth(0.11, 170, 48, 0.0, 22)
    snare = synth(0.10, 240, 170, 1.4, 26, 0.5)
    tomh = synth(0.11, 260, 150, 0.0, 18)
    toml = synth(0.12, 180, 95, 0.0, 16)
    return [dpcm_encode(x) for x in (kick, snare, tomh, toml)]

# ---------------------------------------------------------------- メイン
def main():
    os.makedirs(B, exist_ok=True)
    out = []; inc = []
    out.append('; tools/songc.py が生成 (手で編集しない)')
    out.append('.segment "FIXC"')
    # 音程表: 0 = o1 c
    lo = []; hi = []
    for n in range(0x60 + 16):
        f = 440.0 * 2 ** ((n + 24 - 69) / 12.0)
        p = int(round(1789773.0 / (16 * f) - 1)); p = max(8, min(2047, p))
        lo.append(p & 255); hi.append(p >> 8)
    out.append('ptab_lo: .byte ' + ','.join(map(str, lo)))
    out.append('ptab_hi: .byte ' + ','.join(map(str, hi)))
    vt = []
    for v in range(16):
        for e in range(16):
            x = int(round(v * e / 15.0))
            if v and e and x == 0: x = 1
            vt.append(x)
    out.append('voltab: .byte ' + ','.join(map(str, vt)))
    vib = []
    for d in (1, 2, 3):
        vib += [(x * d) & 255 for x in (0, 1, 2, 1, 0, -1, -2, -1)]
    out.append('vibtab: .byte ' + ','.join(map(str, vib)))
    out.append('inst_tab:')
    envs = {}
    for name, duty, env, arp, vd, vdel, slide, dseq in INSTRUMENTS:
        key = tuple(env)
        if key not in envs: envs[key] = 'env_%d' % len(envs)
        out.append('  .byte $%02X, <%s, >%s, %d, %d, %d, $%02X, %d   ; %s' % (duty << 6, envs[key], envs[key], ARP_ID.get(arp, 0), vd, vdel, slide & 255, DUTY_ID.get(dseq, 0), name))
    for key, lab in envs.items():
        if key[-1] == 'L': out.append('%s: .byte %s,$FE' % (lab, ','.join(map(str, key[:-1]))))
        else: out.append('%s: .byte %s,$FF' % (lab, ','.join(map(str, key))))
    out.append('arp_lo: .byte ' + ','.join('<arp_%d' % i for i in range(len(ARPS))))
    out.append('arp_hi: .byte ' + ','.join('>arp_%d' % i for i in range(len(ARPS))))
    for i, (n, a, hold) in enumerate(ARPS):
        out.append('arp_%d: .byte %s,%s' % (i, ','.join(str(x & 255) for x in a), '$81' if hold else '$80'))
    out.append('duty_lo: .byte ' + ','.join('<duty_%d' % i for i in range(len(DUTYSEQ))))
    out.append('duty_hi: .byte ' + ','.join('>duty_%d' % i for i in range(len(DUTYSEQ))))
    for i, (n, d, loop) in enumerate(DUTYSEQ):
        out.append('duty_%d: .byte %s,%s' % (i, ','.join('$%02X' % (x << 6) for x in d), '$FE' if loop else '$FF'))

    # ---- 効果音 ----
    sfx_path = os.path.join(ROOT, 'songs', 'sfx.mml')
    sfx = []
    if os.path.exists(sfx_path):
        cur = None; speed = 1.0
        for raw in open(sfx_path, encoding='utf-8'):
            line = strip_comment(raw).strip()
            if not line: continue
            if line.startswith('sfx '):
                cur = {'name': line.split()[1], 'sq': '', 'noi': ''}; sfx.append(cur)
            elif line.startswith('@sq:'): cur['sq'] += ' ' + line[4:]
            elif line.startswith('@noi:'): cur['noi'] += ' ' + line[5:]
            else: raise MMLError('sfx.mml: cannot parse: ' + line)
    out.append('sfx_tab:')
    body = []
    for i, s in enumerate(sfx):
        inc.append('SFX_%s = %d' % (s['name'].upper(), i))
        ptrs = []
        for k in ('sq', 'noi'):
            if not s[k].strip(): ptrs.append('0'); continue
            ch = Chan(k, Fraction(1)); ch.o = 5; ch.l = Fraction(16)
            ch.parse(s[k])
            lab = 'sfx_%d_%s' % (i, k); ptrs.append(lab)
            body.append(lab + ':')
            for c in to_cmds(ch.ev): body.append('  .byte ' + ','.join('$%02X' % b for b in c))
            body.append('  .byte $83')
        out.append('  .word ' + ','.join(ptrs))
    out += body

    # ---- DPCM ----
    samples = make_dpcm()
    out.append('.segment "DPCM"')
    for i, (data, L) in enumerate(samples):
        out.append('.align 64')
        out.append('dmc_s%d: .byte %s' % (i, ','.join(map(str, data))))
    out.append('.segment "FIXC"')
    out.append('dmc_addr: .byte ' + ','.join('<((dmc_s%d - $C000) / 64)' % i for i in range(len(samples))))
    out.append('dmc_len: .byte ' + ','.join(str(L) for _, L in samples))
    out.append('dmc_rate: .byte ' + ','.join('$0F' for _ in samples))

    # ---- 曲 ----
    files = sorted(glob.glob(os.path.join(ROOT, 'songs', '[0-9]*.mml')))
    bank = 6; used = 0
    out.append('.segment "B%02d"' % bank)
    tabs = []
    for si, path in enumerate(files):
        name, noloop, chans, frames = compile_song(path)
        lines, size = emit_song('sg%d' % si, noloop, chans)
        if used + size > 8192 - 16:
            bank += 1; used = 0; out.append('.segment "B%02d"' % bank)
            assert bank <= 9, 'music overflow'
        used += size
        out += lines
        tabs.append((si, bank))
        inc.append('SONG_%s = %d' % (name.upper(), si))
        print('song %2d %-10s %5d bytes  %5.1f s%s  bank %d' % (si, name, size, frames / 60.0, ' (1回)' if noloop else '', bank))
    out.append('.segment "FIXC"')
    out.append('song_bank: .byte ' + ','.join(str(b) for _, b in tabs))
    out.append('song_lo: .byte ' + ','.join('<sg%d' % i for i, _ in tabs))
    out.append('song_hi: .byte ' + ','.join('>sg%d' % i for i, _ in tabs))
    inc.append('NUM_SONGS = %d' % len(tabs))
    open(os.path.join(B, 'music.s'), 'w').write('\n'.join(out) + '\n')
    open(os.path.join(B, 'sound.inc'), 'w').write('\n'.join(inc) + '\n')

if __name__ == '__main__':
    try: main()
    except MMLError as e:
        print('MML エラー:', e); sys.exit(1)
