#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""FamilyBird3 音楽コンパイラ 第2版: songs/NN_名前.py -> build/music.s, build/sound.inc, build/songs_meta.json

曲は 曲の書式（tools/fcm/compiler.py の冒頭．このゲーム用の追加項目は tools/fb3song.py の冒頭）．
ファイル名の番号順に SONG_名前 が割り当てられる．効果音は songs/sfx.mml（MML．tools/songc_v1.py の記法）．

やること:
  1. 曲をフレーム単位の発音列へ（スウィング・移調・エコー・装飾音はここで展開済み）
  2. 声部ごとのバイト列（src/sound.s の先頭コメントの形式）にして，くり返しをフレーズ呼び出しへ畳む
  3. 使われた音色だけを音色表（tools/fcm/export.py の形）に出す
  4. 使われた DPCM の打楽器だけを合成して $E000 以降へ並べる
"""
import sys, os, re, json, hashlib
from fractions import Fraction

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import fb3song
import songc_v1 as V1
from fcm import instruments as INS, dpcm as DPCM, export as EXPORT

B = os.path.join(ROOT, 'build')
BANKS = list(range(6, 14))          # 曲データを置く PRG バンク（$A000 に出す）
BANK_BYTES = 8192
STREAMS = ('p1', 'p2', 'm1', 'm2', 'tri', 'noi', 'dmc', 'tk')


class SongError(Exception):
    pass


# ---------------------------------------------------------------- 発音列 → 命令列
def chunks(n, lim):
    while n > 0:
        k = min(n, lim)
        yield k
        n -= k


def voice_prims(evs, end, is_tri):
    """発音列 → [(フレーム, 'on'|'off', 長さ, 発音)]"""
    last = {}
    for e in evs:
        last[e['f']] = e
    evs = [last[f] for f in sorted(last)]
    prims = []
    t = 0
    for i, e in enumerate(evs):
        f = e['f']
        nxt = evs[i + 1]['f'] if i + 1 < len(evs) else end
        if f > t:
            prims.append([t, 'off', f - t, None])
        g = min(e['gate'], nxt - f)
        if is_tri:
            ml = INS.TRI[e['inst'] or 'tri']['maxlen']
            if ml:
                g = min(g, ml)
        g = max(1, g)
        prims.append([f, 'on', g, e])
        if nxt - f - g > 0:
            prims.append([f + g, 'off', nxt - f - g, None])
        t = nxt
    if t < end:
        prims.append([t, 'off', end - t, None])
    return prims


def drum_prims(evs, end):
    last = {}
    for f, nm in evs:
        last[f] = nm
    fs = sorted(last)
    prims = []
    if fs and fs[0] > 0:
        prims.append([0, 'off', fs[0], None])
    for i, f in enumerate(fs):
        nxt = fs[i + 1] if i + 1 < len(fs) else end
        prims.append([f, 'hit', nxt - f, last[f]])
    return prims


def split_at(prims, lf):
    """ループ位置 lf をまたぐものを2つに割り，(前, 後) に分ける"""
    a, b = [], []
    for f, kind, d, e in prims:
        if f + d <= lf:
            a.append([f, kind, d, e])
        elif f >= lf:
            b.append([f, kind, d, e])
        else:
            a.append([f, kind, lf - f, e])
            b.append([lf, 'tie' if kind in ('on', 'hit') else 'off', f + d - lf, None])
    return a, b


def encode(prims, kind, ids, title):
    """命令（バイトのタプル）の列にする．kind = 'pulse' | 'tri' | 'noi' | 'dmc' | 'tk'"""
    out = []
    st = dict(inst=None, vol=None, det=None)
    i = 0
    while i < len(prims):
        f, k, d, e = prims[i]
        i += 1
        if k == 'off':
            out += [(0x80, c) for c in chunks(d, 255)]
        elif k == 'tie':
            out += [(0x87, c) for c in chunks(d, 255)]
        elif k == 'hit':
            if e not in ids:
                raise SongError('%s: %s に %r は無い' % (title, kind, e))
            out.append((ids[e], min(d, 127)))
            out += [(0x87, c) for c in chunks(d - min(d, 127), 255)]
        else:
            if kind == 'pulse':
                note = e['midi'] - 33
                if not (3 <= note < 0x60):
                    raise SongError('%s: パルスの音域外（MIDI %d）' % (title, e['midi']))
                want = dict(inst=ids[e['inst']], vol=e['vol'], det=e['det'] & 255)
                for key, op in (('inst', 0x81), ('vol', 0x84), ('det', 0x89)):
                    if st[key] != want[key]:
                        st[key] = want[key]
                        out.append((op, want[key]))
            else:
                note = e['midi'] - 21
                if not (0 <= note < 0x60):
                    raise SongError('%s: 三角波の音域外（MIDI %d）' % (title, e['midi']))
                w = ids[e['inst'] or 'tri']
                if st['inst'] != w:
                    st['inst'] = w
                    out.append((0x81, w))
            if d <= 127 and i < len(prims) and prims[i][1] == 'off':
                r = prims[i][2]
                i += 1
                out.append((note, d | 0x80, min(r, 255)))
                out += [(0x80, c) for c in chunks(r - min(r, 255), 255)]
            else:
                out.append((note, min(d, 127)))
                out += [(0x87, c) for c in chunks(d - min(d, 127), 255)]
    return out


def compress(chans):
    """声部ごとの命令列から，くり返し出てくる並びをフレーズ（サブルーチン）に切り出す（呼び出しは1段だけ）"""
    subs = []

    def size(seq):
        return sum(len(c) for c in seq)
    while True:
        best = None
        for L in (64, 48, 32, 24, 16, 12, 8, 6, 5, 4, 3, 2):
            table = {}
            for ci, seq in enumerate(chans):
                for i in range(0, len(seq) - L + 1):
                    w = tuple(seq[i:i + L])
                    table.setdefault(w, []).append((ci, i))
            for w, occ in table.items():
                if len(occ) < 2 or any(c[0] in ('loop', 'call') for c in w):
                    continue
                cnt = 0
                last = {}
                picked = []
                for ci, i in occ:
                    if ci in last and i < last[ci] + L:
                        continue
                    last[ci] = i
                    cnt += 1
                    picked.append((ci, i))
                if cnt < 2:
                    continue
                b = size(w)
                saving = cnt * b - (cnt * 3 + b + 1)
                if saving > 0 and (best is None or saving > best[0]):
                    best = (saving, w, picked)
            if best and best[0] > 60:
                break
        if not best:
            break
        _, w, picked = best
        sid = len(subs)
        subs.append(list(w))
        for ci, i in sorted(picked, key=lambda t: -t[1]):
            chans[ci][i:i + len(w)] = [('call', sid)]
    return subs


def compile_song(path, inst_ids, dmc_ids):
    sp, song, comp = fb3song.compile_song(path)
    end = int(round(song.end_frame_f))
    lf = fb3song.loop_frame(sp, song)
    title = sp['title']
    tri_ids = {n: i for i, n in enumerate(INS.TRI)}
    noi_ids = {n: i for i, n in enumerate(INS.NOISE)}
    tk_ids = {n: i for i, n in enumerate(INS.TRIDRUM)}
    kit = comp.get('dmc_kit', 'std')
    d_ids = {n: dmc_ids[(kit, n)] for (k, n) in dmc_ids if k == kit}
    chans = []
    crossing = []
    for s in STREAMS:
        evs = comp['chans'][s]
        if not evs:
            chans.append(None)
            continue
        if s in ('p1', 'p2', 'm1', 'm2', 'tri'):
            prims = voice_prims(evs, end, s == 'tri')
            kind, ids = ('tri', tri_ids) if s == 'tri' else ('pulse', inst_ids)
        else:
            prims = drum_prims(evs, end)
            kind, ids = s, {'noi': noi_ids, 'dmc': d_ids, 'tk': tk_ids}[s]
        a, b = split_at(prims, lf)
        if b and b[0][1] == 'tie' and s in ('p1', 'p2', 'm1', 'm2', 'tri'):
            crossing.append(s)
        cmds = encode(a, kind, ids, title) + [('loop',)] + encode(b, kind, ids, title)
        chans.append(cmds)
    if crossing and not sp.get('noloop'):
        print('  注意: %s のループ位置をまたぐ音がある（%s）．2周目以降その音は鳴り直さない' % (title, ' '.join(crossing)))
    return sp, song, comp, chans, end, lf


def emit_song(prefix, noloop, chans, cache_key):
    cache = os.path.join(B, 'songcache', cache_key + '.json')
    live = [c for c in chans if c is not None]
    if os.path.exists(cache):
        d = json.load(open(cache))
        subs = [[tuple(c) for c in s] for s in d['subs']]
        it = iter([[tuple(c) for c in s] for s in d['chans']])
        chans = [next(it) if c is not None else None for c in chans]
    else:
        subs = compress(live)
        os.makedirs(os.path.dirname(cache), exist_ok=True)
        json.dump(dict(subs=subs, chans=live), open(cache, 'w'))
    lines = []
    total = 16
    lines.append('%s:' % prefix)
    lines.append('  .word ' + ','.join(('%s_c%d' % (prefix, i)) if c is not None else '0' for i, c in enumerate(chans)))

    def emit_seq(seq):
        nonlocal total
        for c in seq:
            if c[0] == 'loop':
                continue
            if c[0] == 'call':
                lines.append('  .byte $85, <%s_s%d, >%s_s%d' % (prefix, c[1], prefix, c[1]))
                total += 3
            else:
                lines.append('  .byte ' + ','.join('$%02X' % b for b in c))
                total += len(c)
    for i, c in enumerate(chans):
        if c is None:
            continue
        lines.append('%s_c%d:' % (prefix, i))
        k = [x[0] for x in c].index('loop')
        emit_seq(c[:k])
        lines.append('%s_l%d:' % (prefix, i))
        emit_seq(c[k + 1:])
        if noloop:
            lines.append('  .byte $83')
            total += 1
        else:
            lines.append('  .byte $82, <%s_l%d, >%s_l%d' % (prefix, i, prefix, i))
            total += 3
    for si, s in enumerate(subs):
        lines.append('%s_s%d:' % (prefix, si))
        emit_seq(s)
        lines.append('  .byte $86')
        total += 1
    return lines, total


# ---------------------------------------------------------------- 効果音
def emit_sfx(out, inc):
    sfx_path = os.path.join(ROOT, 'songs', 'sfx.mml')
    sfx = []
    cur = None
    for raw in open(sfx_path, encoding='utf-8'):
        line = V1.strip_comment(raw).strip()
        if not line:
            continue
        if line.startswith('sfx '):
            cur = {'name': line.split()[1], 'sq': '', 'noi': ''}
            sfx.append(cur)
        elif line.startswith('@sq:'):
            cur['sq'] += ' ' + line[4:]
        elif line.startswith('@noi:'):
            cur['noi'] += ' ' + line[5:]
        else:
            raise SongError('sfx.mml: cannot parse: ' + line)
    parsed = []
    used = []
    for i, s in enumerate(sfx):
        inc.append('SFX_%s = %d' % (s['name'].upper(), i))
        row = {}
        for k in ('sq', 'noi'):
            if not s[k].strip():
                continue
            ch = V1.Chan(k, Fraction(1))
            ch.o = 5
            ch.l = Fraction(16)
            ch.parse(s[k])
            row[k] = ch.ev
            for e in ch.ev:
                if e[0] == 'inst' and e[1] not in used:
                    used.append(e[1])
        parsed.append(row)
    used.sort()
    remap = {old: new for new, old in enumerate(used)}
    out.append('sfx_tab:')
    body = []
    for i, row in enumerate(parsed):
        ptrs = []
        for k in ('sq', 'noi'):
            if k not in row:
                ptrs.append('0')
                continue
            lab = 'sfx_%d_%s' % (i, k)
            ptrs.append(lab)
            body.append(lab + ':')
            ev = [('inst', remap[e[1]]) if e[0] == 'inst' else e for e in row[k]]
            for c in V1.to_cmds(ev):
                body.append('  .byte ' + ','.join('$%02X' % b for b in c))
            body.append('  .byte $83')
        out.append('  .word ' + ','.join(ptrs))
    out += body
    # 効果音の音色表（効果音で使うものだけ）・音程表・ビブラート表
    lo, hi = [], []
    import math
    for n in range(0x60 + 16):
        f = 440.0 * 2 ** ((n + 24 - 69) / 12.0)
        p = int(round(1789773.0 / (16 * f) - 1))
        p = max(8, min(2047, p))
        lo.append(p & 255)
        hi.append(p >> 8)
    out.append('sfx_ptab_lo: .byte ' + ','.join(map(str, lo)))
    out.append('sfx_ptab_hi: .byte ' + ','.join(map(str, hi)))
    vib = []
    for d in (1, 2, 3):
        vib += [(x * d) & 255 for x in (0, 1, 2, 1, 0, -1, -2, -1)]
    out.append('sfx_vibtab: .byte ' + ','.join(map(str, vib)))
    out.append('sfx_inst:')
    envs = {}
    for old in used:
        name, duty, env, arp, vd, vdel, slide, dseq = V1.INSTRUMENTS[old]
        key = tuple(env)
        if key not in envs:
            envs[key] = 'sfx_env_%d' % len(envs)
        out.append('  .byte $%02X, <%s, >%s, %d, %d, %d, $%02X, %d   ; %s' % (duty << 6, envs[key], envs[key], V1.ARP_ID.get(arp, 0), vd, vdel, slide & 255, V1.DUTY_ID.get(dseq, 0), name))
    for key, lab in envs.items():
        if key[-1] == 'L':
            out.append('%s: .byte %s,$FE' % (lab, ','.join(map(str, key[:-1]))))
        else:
            out.append('%s: .byte %s,$FF' % (lab, ','.join(map(str, key))))
    out.append('sfx_arp_lo: .byte ' + ','.join('<sfx_arp_%d' % i for i in range(len(V1.ARPS))))
    out.append('sfx_arp_hi: .byte ' + ','.join('>sfx_arp_%d' % i for i in range(len(V1.ARPS))))
    for i, (n, a, hold) in enumerate(V1.ARPS):
        out.append('sfx_arp_%d: .byte %s,%s' % (i, ','.join(str(x & 255) for x in a), '$81' if hold else '$80'))
    out.append('sfx_duty_lo: .byte ' + ','.join('<sfx_duty_%d' % i for i in range(len(V1.DUTYSEQ))))
    out.append('sfx_duty_hi: .byte ' + ','.join('>sfx_duty_%d' % i for i in range(len(V1.DUTYSEQ))))
    for i, (n, d, loop) in enumerate(V1.DUTYSEQ):
        out.append('sfx_duty_%d: .byte %s,%s' % (i, ','.join('$%02X' % (x << 6) for x in d), '$FE' if loop else '$FF'))
    return [s['name'] for s in sfx]


# ---------------------------------------------------------------- メイン
def main():
    os.makedirs(B, exist_ok=True)
    files = fb3song.song_files()
    if not files:
        raise SongError('songs/NN_名前.py が無い')
    # 1 回目: 使われる音色と DPCM を集める
    pre = []
    used_inst, used_dmc = set(), []
    for path in files:
        sp, song, comp = fb3song.compile_song(path)
        pre.append((path, sp))
        for k in ('p1', 'p2', 'm1', 'm2'):
            for e in comp['chans'][k]:
                used_inst.add(e['inst'])
        kit = comp.get('dmc_kit', 'std')
        for f, nm in comp['chans']['dmc']:
            if (kit, nm) not in used_dmc:
                used_dmc.append((kit, nm))
    names = [n for n in INS.PULSE if n in used_inst]
    if len(names) > 64:
        raise SongError('音色が 64 種を超えた')
    for n in names:
        if INS.PULSE[n]['rel'] < 1:
            raise SongError('音色 %s: rel=0 は未対応' % n)
    inst_ids = {n: i for i, n in enumerate(names)}
    used_dmc.sort()
    dmc_ids = {k: i for i, k in enumerate(used_dmc)}

    out = ['; tools/songc.py が生成 (手で編集しない)']
    inc = []
    out.append('.segment "B02"')
    vt = []
    for s in range(16):
        for v in range(16):
            vt.append(0 if (v == 0 or s == 0) else max(1, (v * s + 7) // 15))
    out.append('voltab: .byte ' + ','.join(map(str, vt)))
    sfx_names = emit_sfx(out, inc)
    out.append('; ---- 音色表 (tools/fcm/export.py)')
    out.append(EXPORT.export(names, ca65=True))
    for n, v in INS.NOISE.items():
        assert all(not (vol == 15 and p == 15) for vol, p, m in v['seq']), n

    # ---- DPCM
    out.append('.segment "DPCM"')
    dsize = 0
    lens = []
    for i, (kit, nm) in enumerate(used_dmc):
        sig = DPCM._synth(nm, kit)
        if sig is None:
            raise SongError('DPCM キット %s に %s は無い' % (kit, nm))
        data = DPCM.encode(sig)
        out.append('.align 64')
        out.append('dmc_s%d: .byte %s   ; %s/%s' % (i, ','.join(map(str, data)), kit, nm))
        lens.append((len(data) - 1) // 16)
        dsize = (dsize + 63) // 64 * 64 + len(data)
    out.append('.segment "B02"')
    out.append('dmc_addr: .byte ' + (','.join('<((dmc_s%d - $C000) / 64)' % i for i in range(len(used_dmc))) or '0'))
    out.append('dmc_len: .byte ' + (','.join(str(L) for L in lens) or '0'))

    # ---- 曲
    meta = dict(instruments=names, dmc=['%s/%s' % k for k in used_dmc], dmc_bytes=dsize, songs=[], sfx=sfx_names)
    bank_used = {b: 0 for b in BANKS}
    bank_lines = {b: [] for b in BANKS}
    tabs = []
    for si, (path, sp) in enumerate(pre):
        sp, song, comp, chans, end, lf = compile_song(path, inst_ids, dmc_ids)
        key = hashlib.sha1(json.dumps([chans, bool(sp.get('noloop'))], sort_keys=True).encode()).hexdigest()[:20]
        lines, size = emit_song('sg%d' % si, bool(sp.get('noloop')), chans, key)
        bank = next((b for b in BANKS if bank_used[b] + size <= BANK_BYTES - 8), None)
        if bank is None:
            raise SongError('曲データが入りきらない（%s: %d バイト）' % (sp['name'], size))
        bank_used[bank] += size
        bank_lines[bank] += lines
        tabs.append((si, bank))
        inc.append('SONG_%s = %d' % (sp['name'].upper(), si))
        marks = [(song.frame(t), nm, b, round(bpm, 1)) for t, nm, b, bpm in song.marks]
        meta['songs'].append(dict(no=si, name=sp['name'], title=sp['title'], file=os.path.basename(path), bytes=size, bank=bank, frames=end, loop_frame=lf,
                                  noloop=bool(sp.get('noloop')), bpm=sp['bpm'], marks=marks, hw=fb3song.hw_order(sp), dmc_kit=comp.get('dmc_kit', 'std')))
        print('song %2d %-9s %5d bytes  %5.1f s%s  bank %d  (%s)' % (si, sp['name'], size, end / fb3song.FPS, ' (1回)' if sp.get('noloop') else ' (ループ %.1f s〜)' % (lf / fb3song.FPS), bank, sp['title']))
    for b in BANKS:
        if bank_lines[b]:
            out.append('.segment "B%02d"' % b)
            out += bank_lines[b]
    out.append('.segment "B02"')
    out.append('song_bank: .byte ' + ','.join(str(b) for _, b in tabs))
    out.append('song_lo: .byte ' + ','.join('<sg%d' % i for i, _ in tabs))
    out.append('song_hi: .byte ' + ','.join('>sg%d' % i for i, _ in tabs))
    inc.append('NUM_SONGS = %d' % len(tabs))
    meta['bank_used'] = {str(b): u for b, u in bank_used.items() if u}
    open(os.path.join(B, 'music.s'), 'w').write('\n'.join(out) + '\n')
    open(os.path.join(B, 'sound.inc'), 'w').write('\n'.join(inc) + '\n')
    json.dump(meta, open(os.path.join(B, 'songs_meta.json'), 'w'), ensure_ascii=False, indent=1)
    print('音色 %d 種 / DPCM %d 個 %d バイト / 曲データ %s' % (len(names), len(used_dmc), dsize, ' '.join('bank%s=%d' % kv for kv in meta['bank_used'].items())))


if __name__ == '__main__':
    try:
        main()
    except (SongError, V1.MMLError) as e:
        print('曲のエラー:', e)
        sys.exit(1)
