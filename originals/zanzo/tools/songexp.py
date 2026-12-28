#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""曲の書き出し: songs/*.py（SONG = dict(...)）を fcm.compiler でフレーム単位の発音列にし，
src/music.s のドライバが読む形（声ごとの列）にして PRG バンク 11〜28 へ詰める．

  python3 tools/songexp.py                    songs/ の全曲 → build/music.inc, build/music_banks.s, build/musNN.bin, build/dpcm.inc
  python3 tools/songexp.py --only 曲.py ...   指定した曲だけ（検証用．順に SONG_T1.. の番号が付く）
曲の順番と名前は ORDER で決める（SONG_<名前> の定数になる）．
"""
import os, sys, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fcm import compiler, instruments as INS, dpcm as DPCM, driver as DRV

ORDER = ['title', 'stage1', 'stage2', 'stage3', 'stage4', 'stage5', 'boss', 'last', 'clear', 'gameover', 'ending']
STREAMS = ['p1', 'p2', 'm1', 'm2', 'tri', 'noi', 'dmc', 'tk']
BANK0, BANK1 = 11, 28
KIT = 'band'
DMC_USE = ['kick', 'snare', 'tom_h', 'tom_m', 'tom_l']


class Tables:
    def __init__(self):
        self.pulse = []; self.tri = []; self.noise = []; self.tk = []

    def idx(self, lst, name):
        if name not in lst: lst.append(name)
        return lst.index(name)


def encode_song(comp, T, loop_frame, noloop):
    """-> {stream: (pre_items, body_items)}．item = bytes（途中で切ってはいけない単位）"""
    out = {}
    total = comp['frames']
    for sname in STREAMS:
        evs = comp['chans'].get(sname, [])
        if not evs:
            out[sname] = None
            continue
        mel = sname in ('p1', 'p2', 'm1', 'm2', 'tri')

        def seq(evlist, start, end, force_first):
            items = []; cur = start
            st = dict(inst=None, vol=None, det=None)
            first = True
            for e in evlist:
                f = e['f'] if mel else e[0]
                d = f - cur
                assert d >= 0
                while d > 252:
                    k = min(255, d); items.append(bytes([0xFD, k])); d -= k
                b = bytearray([d])
                if mel:
                    midi = e['midi']
                    assert 0 <= midi < 128
                    if sname == 'tri':
                        ii = T.idx(T.tri, e['inst'] or 'tri')
                    else:
                        ii = T.idx(T.pulse, e['inst'])
                        assert midi >= 33, (sname, midi)
                    vol = int(e.get('vol', 15)); det = int(e.get('det', 0)) & 255
                    fl = 0; extra = bytearray()
                    if ii != st['inst'] or (first and force_first): fl |= 1; extra.append(ii); st['inst'] = ii
                    if sname != 'tri' and (vol != st['vol'] or (first and force_first)): fl |= 2; extra.append(vol); st['vol'] = vol
                    if sname != 'tri' and (det != st['det'] or (first and force_first)): fl |= 4; extra.append(det); st['det'] = det
                    if e.get('slur'): fl |= 8
                    gate = max(1, min(255, int(e['gate'])))
                    if fl: b += bytes([midi | 0x80, gate, fl]) + extra
                    else: b += bytes([midi, gate])
                else:
                    nm = e[1]
                    if sname == 'noi': b.append(T.idx(T.noise, nm))
                    elif sname == 'dmc':
                        assert nm in DMC_USE, 'DPCM に %s は入れていない（ノイズ側で書く）' % nm
                        b.append(DMC_USE.index(nm))
                    else: b.append(T.idx(T.tk, nm))
                items.append(bytes(b)); cur = f; first = False
            rem = end - cur
            while rem > 0:
                k = min(255, rem); items.append(bytes([0xFD, k])); rem -= k
            return items
        fr = lambda e: e['f'] if mel else e[0]
        pre = seq([e for e in evs if fr(e) < loop_frame], 0, loop_frame, False)
        body = seq([e for e in evs if fr(e) >= loop_frame], loop_frame, total, True)
        out[sname] = (pre, body)
    return out


class Packer:
    def __init__(self):
        self.bank = BANK0; self.data = {BANK0: bytearray()}

    def room(self):
        return 0x2000 - len(self.data[self.bank])

    def addr(self):
        return 0x8000 + len(self.data[self.bank])

    def put_stream(self, pre, body, noloop):
        """列を置く．戻り値 (bank, addr)"""
        def place(items):
            for it in items:
                if self.room() < len(it) + 4:
                    nb = self.bank + 1
                    assert nb <= BANK1, '曲データがバンクに入らない'
                    self.data[self.bank] += bytes([0xFF, nb | 0x80, 0x00, 0x80])
                    self.bank = nb; self.data[nb] = bytearray()
                self.data[self.bank] += it
        if self.room() < 32:
            self.bank += 1; self.data[self.bank] = bytearray()
        start = (self.bank, self.addr())
        place(pre)
        if self.room() < 16:                      # ループの戻り先はバンクの途中で切れない位置に置く
            nb = self.bank + 1
            self.data[self.bank] += bytes([0xFF, nb | 0x80, 0x00, 0x80]); self.bank = nb; self.data[nb] = bytearray()
        loop = (self.bank, self.addr())
        place(body)
        if self.room() < 8:
            nb = self.bank + 1
            self.data[self.bank] += bytes([0xFF, nb | 0x80, 0x00, 0x80]); self.bank = nb; self.data[nb] = bytearray()
        if noloop: self.data[self.bank] += bytes([0xFE])
        else: self.data[self.bank] += bytes([0xFF, loop[0] | 0x80, loop[1] & 255, loop[1] >> 8])
        return start


def compile_song(path):
    spec = compiler.load_spec(path)
    song = compiler.Song(spec)
    comp = song.compile(lead=0, tail=0)
    loop_frame = 0
    lf = spec.get('loop_from')
    if lf:
        for f, nm in comp['marks']:
            if nm == lf: loop_frame = f; break
    return spec, comp, loop_frame


def check(path):
    """小節数の点検: 各セクションの p1 / p2 の長さとドラムの桁数が bars と合っているか"""
    spec = compiler.load_spec(path); bad = 0
    for nm, sc in spec['sections'].items():
        beats = sc.get('beats', spec.get('beats', 4)); want = sc['bars'] * beats * compiler.TPQ
        for trk in ('p1', 'p2', 'm1', 'm2', 'tri'):
            if trk in sc and isinstance(sc[trk], str):
                try:
                    n = compiler.parse_mml(sc[trk])[1]
                except Exception as e:
                    print('  %s %s.%s: %s' % (os.path.basename(path), nm, trk, e)); bad += 1; continue
                if n != want:
                    # 小節ごとに数えて，どの小節がずれているかを出す
                    parts = sc[trk].split('|'); msg = []
                    if len(parts) == sc['bars']:
                        head = ''
                        import re
                        m = re.match(r'^((?:\s*(?:@\w+|[olqvKD][+-]?\d+))*)', parts[0]); head = m.group(1) if m else ''
                        for i, b in enumerate(parts):
                            try:
                                k = compiler.parse_mml((head + ' ' + b) if i else b)[1]
                                if k != beats * compiler.TPQ: msg.append('%d小節目=%.2f拍' % (i + 1, k / compiler.TPQ))
                            except Exception:
                                pass
                    print('  %s %s.%s: 長さ %.2f 拍 (正しくは %d 拍) %s' % (os.path.basename(path), nm, trk, n / compiler.TPQ, want // compiler.TPQ, ' '.join(msg))); bad += 1
        steps = sc.get('steps', beats * 4)
        for trk in ('noi', 'dmc', 'tk'):
            if trk in sc and isinstance(sc[trk], str) and ' ' not in sc[trk].strip():
                if len(sc[trk]) != sc['bars'] * steps:
                    print('  %s %s.%s: %d 桁 (正しくは %d)' % (os.path.basename(path), nm, trk, len(sc[trk]), sc['bars'] * steps)); bad += 1
    return bad


def main():
    a = sys.argv[1:]
    if '--check' in a:
        import glob
        tot = sum(check(p) for p in (a[a.index('--check') + 1:] or sorted(glob.glob('songs/[a-z]*.py'))))
        print('点検: 問題 %d 件' % tot); sys.exit(1 if tot else 0)
    if '--only' in a:
        paths = a[a.index('--only') + 1:]; names = ['t%d' % (i + 1) for i in range(len(paths))]
    else:
        names = [n for n in ORDER if os.path.exists('songs/%s.py' % n)]; paths = ['songs/%s.py' % n for n in names]
    T = Tables(); P = Packer()
    L = ['; 自動生成 (tools/songexp.py): 曲の表・音色・打楽器'];
    recs = []; info = []
    for si, (nm, path) in enumerate(zip(names, paths)):
        spec, comp, loop_frame = compile_song(path)
        noloop = bool(spec.get('noloop'))
        enc = encode_song(comp, T, loop_frame, noloop)
        rec = []; nb0 = sum(len(d) for d in P.data.values())
        for s in STREAMS:
            if enc[s] is None: rec += [0, 0, 0]; continue
            bk, ad = P.put_stream(enc[s][0], enc[s][1], noloop)
            rec += [bk | 0x80, ad & 255, ad >> 8]
        recs.append(rec)
        L.append('SONG_%s = %d' % (nm.upper(), si + 1))
        nbytes = sum(len(d) for d in P.data.values()) - nb0
        info.append(dict(name=nm, title=spec.get('title', nm), bpm=spec.get('bpm'), frames=comp['frames'], loop_frame=loop_frame, noloop=noloop, bytes=nbytes,
                         seconds=round(comp['frames'] / DRV.FPS, 1), loop_seconds=round((comp['frames'] - loop_frame) / DRV.FPS, 1)))
        print('  song %-9s %5.1f 秒 (ループ部 %5.1f 秒) %5d バイト %s' % (nm, info[-1]['seconds'], info[-1]['loop_seconds'], nbytes, '止まる' if noloop else ''))
    for n in ORDER:                              # まだ無い曲は 1 曲目で代用 (検証用)
        if n not in names: L.append('SONG_%s = %d' % (n.upper(), 1))
    L.append('mus_ptr_lo: .lobytes ' + ','.join('musrec_%d' % i for i in range(len(recs))))
    L.append('mus_ptr_hi: .hibytes ' + ','.join('musrec_%d' % i for i in range(len(recs))))
    for i, r in enumerate(recs):
        L.append('musrec_%d: .byte ' % i + ','.join('$%02X' % v for v in r))

    def tb(name, vals):
        vals = list(vals) or [0]
        for i in range(0, len(vals), 16):
            L.append(('%s: ' % name if i == 0 else '    ') + '.byte ' + ','.join('$%02X' % (v & 255) for v in vals[i:i + 16]))
    # ---- パルス音色
    names_p = T.pulse or ['lead']
    ins = [INS.PULSE[n] for n in names_p]
    L.append('; パルス音色: ' + ' '.join('%d=%s' % (i, n) for i, n in enumerate(names_p)))
    L.append('ins_env_lo: .lobytes ' + ','.join('insenv_%d' % i for i in range(len(ins))))
    L.append('ins_env_hi: .hibytes ' + ','.join('insenv_%d' % i for i in range(len(ins))))
    tb('ins_len', [len(x['env']) for x in ins])
    tb('ins_loop', [0xFF if x['loop'] is None else x['loop'] for x in ins])
    tb('ins_rel', [x['rel'] for x in ins])
    tb('ins_pitlen', [len(x['pitch']) if x['pitch'] else 0 for x in ins])
    L.append('ins_pit_lo: .lobytes ' + ','.join(('inspit_%d' % i) if x['pitch'] else '0' for i, x in enumerate(ins)))
    L.append('ins_pit_hi: .hibytes ' + ','.join(('inspit_%d' % i) if x['pitch'] else '0' for i, x in enumerate(ins)))
    tb('ins_vdelay', [x['vib'][0] if x['vib'] else 0 for x in ins])
    tb('ins_vrate', [x['vib'][1] if x['vib'] else 0 for x in ins])
    tb('ins_vdepth', [x['vib'][2] if x['vib'] else 0 for x in ins])
    arps = []
    for i, x in enumerate(ins):
        al = sorted(set(e[2] for e in x['env']), key=lambda v: [e[2] for e in x['env']].index(v))
        assert len(al) <= 4
        arps += (al + [0, 0, 0, 0])[:4]
        tb('insenv_%d' % i, [(al.index(a_) << 6) | (d << 4) | v for v, d, a_ in x['env']])
        if x['pitch']: tb('inspit_%d' % i, x['pitch'])
    tb('ins_arp', arps)
    # ---- 三角波音色
    names_t = T.tri or ['tri']
    tins = [INS.TRI[n] for n in names_t]
    for x in tins: assert len(x['arp']) <= 2, '三角波のアルペジオは 2 段まで'
    tb('tin_a0', [x['arp'][0] for x in tins]); tb('tin_a1', [x['arp'][-1] for x in tins])
    tb('tin_maxlen', [x['maxlen'] or 0 for x in tins])
    tb('tin_pitlen', [len(x['pitch']) if x['pitch'] else 0 for x in tins])
    L.append('tin_pit_lo: .lobytes ' + ','.join(('tinpit_%d' % i) if x['pitch'] else '0' for i, x in enumerate(tins)))
    L.append('tin_pit_hi: .hibytes ' + ','.join(('tinpit_%d' % i) if x['pitch'] else '0' for i, x in enumerate(tins)))
    tb('tin_vdelay', [x['vib'][0] if x['vib'] else 0 for x in tins])
    tb('tin_vrate', [x['vib'][1] if x['vib'] else 0 for x in tins])
    tb('tin_vdepth', [x['vib'][2] if x['vib'] else 0 for x in tins])
    for i, x in enumerate(tins):
        if x['pitch']: tb('tinpit_%d' % i, x['pitch'])
    # ---- ノイズの打楽器・三角波の打楽器
    nn = T.noise or ['hat']
    L.append('nz_lo: .lobytes ' + ','.join('nzseq_%d' % i for i in range(len(nn))))
    L.append('nz_hi: .hibytes ' + ','.join('nzseq_%d' % i for i in range(len(nn))))
    for i, n in enumerate(nn):
        tb('nzseq_%d' % i, [b for v, p, m in INS.NOISE[n]['seq'] for b in (v, (m << 7) | p)] + [0xFF])
    tk = T.tk or ['kick']
    L.append('tk_lo: .lobytes ' + ','.join('tkseq_%d' % i for i in range(len(tk))))
    L.append('tk_hi: .hibytes ' + ','.join('tkseq_%d' % i for i in range(len(tk))))
    for i, n in enumerate(tk):
        tb('tkseq_%d' % i, list(INS.TRIDRUM[n]['notes']) + [0xFF])
    # ---- DPCM
    D = ['; 自動生成 (tools/songexp.py): DPCM の打楽器 (%s キット．計算で合成したもの)' % KIT, '.segment "DPCM"']
    lens = []; blob = {}
    for n in DMC_USE:
        e = DPCM.encode(DPCM._synth(n, KIT))
        blob[n] = e; lens.append((len(e) - 1) // 16)
        D.append('.align 64'); D.append('dpcm_%s:' % n)
        for i in range(0, len(e), 32): D.append('  .byte ' + ','.join('$%02X' % b for b in e[i:i + 32]))
    open('build/dpcm.inc', 'w').write('\n'.join(D) + '\n')
    L.append('dm_addr: .byte ' + ','.join('<((dpcm_%s - $C000) / 64)' % n for n in DMC_USE))
    tb('dm_len', lens)
    # ---- 周期表・音量表
    n0 = len(L)
    tb('per2_lo', [p & 255 for p in DRV.PER]); tb('per2_hi', [p >> 8 for p in DRV.PER])
    tb('voltab2', [DRV.vol_scale(v, s) for v in range(16) for s in range(16)])
    open('build/music_tab2.inc', 'w').write('; 自動生成 (tools/songexp.py): 周期表と音量表 (バンク 31 の空きへ置く)\n.segment "CODE4"\n' + '\n'.join(L[n0:]) + '\n')
    del L[n0:]
    open('build/music.inc', 'w').write('\n'.join(L) + '\n')
    B = []
    for bk in range(BANK0, BANK1 + 1):
        d = P.data.get(bk, b'')
        open('build/mus%02d.bin' % bk, 'wb').write(bytes(d))
        if d: B.append('.segment "MUS%02d"\n.incbin "build/mus%02d.bin"' % (bk, bk))
    open('build/music_banks.s', 'w').write('\n'.join(B) + '\n')
    json.dump(dict(songs=info, pulse=names_p, tri=names_t, noise=nn, tk=tk, dmc=DMC_USE, dpcm_bytes=sum(len(v) for v in blob.values()),
                   banks={k: len(v) for k, v in P.data.items()}), open('build/music_info.json', 'w'), ensure_ascii=False, indent=1)
    print('  曲データ %d バイト (バンク %d〜%d)，パルス音色 %d，DPCM %d バイト' % (sum(len(v) for v in P.data.values()), BANK0, P.bank, len(names_p), sum(len(v) for v in blob.values())))


if __name__ == '__main__':
    main()
