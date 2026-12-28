#!/usr/bin/env python3
"""FamilyBird3 の曲ファイル（songs/NN_名前.py）を読んで，コンパイル済みの発音列にする共通部品．

曲ファイルは 曲の書式（tools/fcm/compiler.py の冒頭）に，このゲーム用の項目を足したもの:
  name='title'      曲の定数名（SONG_TITLE）．省略時はファイル名から
  fpb=20            1拍のフレーム数（整数）．テンポ = 3605.9 / fpb BPM．bpm は自動で入る
  noloop=True       ジングル（最後で止まる）
  loop_from='A'     ループで戻るセクション（省略時は先頭）
  victim='m2'       効果音に譲る声部．この声部が 2A03 パルス2（$4004）に載り，効果音の間だけ黙る．
                    p1 は常に 2A03 パルス1（$4000）．残りの2声部は MMC5 の2本（$5000, $5004）に載る

ハード上の並び（参照ドライバの名前で）: p1=$4000, p2=$4004, m1=$5000, m2=$5004．
remap() が論理声部をこの並びへ入れ替えるので，参照ドライバで鳴らした音・レジスタ値がそのまま実 ROM と比べられる．
"""
import os, sys, glob
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
sys.path.insert(0, os.path.join(ROOT, 'songs'))          # 曲ファイルが common.py を import できるように
from fcm import compiler, driver, instruments as INS, dpcm as DPCM

FPS = 60.0988


def song_files():
    return sorted(glob.glob(os.path.join(ROOT, 'songs', '[0-9]*.py')))


def load(path):
    sp = compiler.load_spec(path)
    base = os.path.basename(path)[:-3]
    sp.setdefault('name', base.split('_', 1)[1])
    if 'fpb' in sp:
        sp['bpm'] = round(60.0 * FPS / sp['fpb'], 1)
    sp.setdefault('victim', 'm2')
    return sp


def hw_order(sp):
    """論理声部 → ハードの並び (p1, p2, m1, m2 の順に載せる論理声部名)"""
    v = sp.get('victim', 'm2')
    assert v in ('p2', 'm1', 'm2'), 'victim は p2 / m1 / m2'
    rest = [t for t in ('p2', 'm1', 'm2') if t != v]
    return ['p1', v] + rest


def remap(sp, comp):
    order = hw_order(sp)
    ch = dict(comp['chans'])
    for hw, lg in zip(('p1', 'p2', 'm1', 'm2'), order):
        ch[hw] = comp['chans'][lg]
    out = dict(comp)
    out['chans'] = ch
    return out


def compile_song(path, lead=0, tail=0):
    """戻り値: (spec, Song, ハードの並びに直した発音列)"""
    sp = load(path)
    song = compiler.Song(sp)
    comp = song.compile(lead=lead, tail=tail)
    end = int(round(song.end_frame_f)) + lead
    for k in ('p1', 'p2', 'm1', 'm2', 'tri'):           # 曲の終わりをまたぐ音は終わりで切る（実 ROM はループのジャンプで切れる）
        comp['chans'][k] = [e for e in comp['chans'][k] if e['f'] < end]
        for e in comp['chans'][k]:
            e['gate'] = min(e['gate'], end - e['f'])
    for k in ('noi', 'dmc', 'tk'):
        comp['chans'][k] = [e for e in comp['chans'][k] if e[0] < end]
    return sp, song, remap(sp, comp)


def loop_frame(sp, song, lead=0):
    name = sp.get('loop_from')
    if not name:
        return lead
    for t, nm, b, bpm in song.marks:
        if nm == name:
            return song.frame(t) + lead
    raise SystemExit('%s: loop_from=%r のセクションが無い' % (sp['title'], name))


def reference_log(path, loops=1, tail=90):
    """参照ドライバで鳴らしたレジスタ書き込み列．ループ曲は loop_from から loops 回ぶんつなげる．
    戻り値: (events, total_cycles, dpcm_bytes, comp)"""
    sp, song, comp = compile_song(path, lead=0, tail=0)
    end = int(round(song.end_frame_f))
    lf = loop_frame(sp, song)
    if not sp.get('noloop') and loops > 1:
        ch = {}
        for k, evs in comp['chans'].items():
            out = list(evs)
            for n in range(1, loops):
                off = (end - lf) * n
                for e in evs:
                    f = e['f'] if isinstance(e, dict) else e[0]
                    if f < lf:
                        continue
                    if isinstance(e, dict):
                        e2 = dict(e)
                        e2['f'] += off
                        e2['end'] += off
                        out.append(e2)
                    else:
                        out.append((e[0] + off, e[1]))
            ch[k] = out
        comp = dict(comp)
        comp['chans'] = ch
        comp['frames'] = end + (end - lf) * (loops - 1) + tail
    else:
        comp = dict(comp)
        comp['frames'] = end + tail
    ev, total, dp = driver.run(comp)
    return ev, total, dp, comp
