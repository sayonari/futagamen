#!/usr/bin/env python3
"""音色集を 6502 のドライバ用の表（アセンブリの .db / .byte）に書き出す．

  python3 -m fcm.export [--ca65] [--only 名前,名前,...] > inst.asm

表の形（ref/voice_6502.asm の voice_upd / tri_upd がこの形を読む）:
  inst_env_lo/hi  音色ごとのエンベロープ列へのポインタ
     列の1バイト = aaddvvvv（a=アルペジオ番号 0-3，d=デューティ 0-2，v=音量 0-15）
     終わり: $FF = 最後の値を保持 / $FE n = n 番目へ戻る（n は 1 以上）
  inst_arp        音色ごとに4バイト（アルペジオ番号 → 足す半音）
  inst_rel        リリース（何フレームごとに音量を1下げるか．0 = 即消音）
  inst_vdel / inst_vrate / inst_vdep   ビブラートの遅延フレーム・1フレームに進む位相（256 で1周）・深さ 1-4（0 = なし）
  inst_pit_lo/hi  ピッチ列（符号つき 1/4 半音 × 16 個．上位 0 = なし）
  tinst_*         三角波の音色（頭1フレームに足す半音，ピッチ列，ビブラート）
  tdrum_lo/hi     三角波の打楽器（周期の下位・上位を1フレームずつ．上位 $FF で終わり）
  nzx_lo/hi, nzx_mode  ノイズの打楽器（1バイト = 音量<<4 | 周期．$FF で終わり．mode = $80 なら短周期）
  per_lo/hi       周期表（番号 0 = A1．パルスは MIDI-33，三角波は MIDI-21 で引く）
"""
import sys
from . import instruments as INS
from .driver import PER


def export(only=None, ca65=False):
    DB = '.byte' if ca65 else '.db'
    LO = (lambda s: '<' + s) if ca65 else (lambda s: 'LOW(%s)' % s)
    HI = (lambda s: '>' + s) if ca65 else (lambda s: 'HIGH(%s)' % s)

    def db(b, per=16):
        return '\n'.join('\t%s ' % DB + ','.join('$%02X' % (x & 255) for x in b[i:i + per]) for i in range(0, len(b), per))
    names = [n for n in INS.PULSE if not only or n in only]
    L = ['; 音色集から自動生成．番号: ' + ' '.join('%d=%s' % (i, n) for i, n in enumerate(names))]
    L += ['inst_env_lo:'] + ['\t%s %s' % (DB, LO('ienv_%d' % i)) for i in range(len(names))]
    L += ['inst_env_hi:'] + ['\t%s %s' % (DB, HI('ienv_%d' % i)) for i in range(len(names))]
    P = [INS.PULSE[n] for n in names]
    L += ['inst_rel:', db([v['rel'] for v in P]), 'inst_vdel:', db([v['vib'][0] if v['vib'] else 0 for v in P]),
          'inst_vrate:', db([v['vib'][1] if v['vib'] else 0 for v in P]), 'inst_vdep:', db([v['vib'][2] if v['vib'] else 0 for v in P])]
    L += ['inst_pit_lo:'] + ['\t%s %s' % (DB, LO('ipit_%d' % i) if v['pitch'] else '0') for i, v in enumerate(P)]
    L += ['inst_pit_hi:'] + ['\t%s %s' % (DB, HI('ipit_%d' % i) if v['pitch'] else '0') for i, v in enumerate(P)]
    arps = []
    for i, (n, v) in enumerate(zip(names, P)):
        at = sorted(set(x[2] for x in v['env']), key=lambda x: (x != 0, x))
        arps += (at + [0, 0, 0])[:4]
        body = [(at.index(a) << 6) | (d << 4) | vol for vol, d, a in v['env']]
        body += [0xFF] if v['loop'] is None else [0xFE, v['loop']]
        assert v['loop'] is None or v['loop'] >= 1, n
        L.append('ienv_%d:\t; %s  %s\n' % (i, n, v['desc']) + db(body))
        if v['pitch']:
            assert len(v['pitch']) <= 16, n
            L.append('ipit_%d:\n' % i + db((list(v['pitch']) + [v['pitch'][-1]] * 16)[:16]))
    L += ['inst_arp:', db(arps)]
    T = list(INS.TRI.items())
    L += ['; 三角波の音色: ' + ' '.join('%d=%s' % (i, n) for i, (n, v) in enumerate(T))]
    L += ['tinst_arp0:', db([v['arp'][0] if len(v['arp']) > 1 else 0 for n, v in T]), 'tinst_maxlen:', db([v['maxlen'] or 0 for n, v in T]),
          'tinst_vdel:', db([v['vib'][0] if v['vib'] else 0 for n, v in T]), 'tinst_vrate:', db([v['vib'][1] if v['vib'] else 0 for n, v in T]),
          'tinst_vdep:', db([v['vib'][2] if v['vib'] else 0 for n, v in T])]
    L += ['tinst_pit_lo:'] + ['\t%s %s' % (DB, LO('tpit_%d' % i) if v['pitch'] else '0') for i, (n, v) in enumerate(T)]
    L += ['tinst_pit_hi:'] + ['\t%s %s' % (DB, HI('tpit_%d' % i) if v['pitch'] else '0') for i, (n, v) in enumerate(T)]
    for i, (n, v) in enumerate(T):
        if v['pitch']:
            L.append('tpit_%d:\n' % i + db((list(v['pitch']) + [v['pitch'][-1]] * 16)[:16]))
    D = list(INS.TRIDRUM.items())
    L += ['; 三角波の打楽器: ' + ' '.join('%d=%s' % (i, n) for i, (n, v) in enumerate(D))]
    L += ['tdrum_lo:'] + ['\t%s %s' % (DB, LO('tdrum_%d' % i)) for i in range(len(D))] + ['tdrum_hi:'] + ['\t%s %s' % (DB, HI('tdrum_%d' % i)) for i in range(len(D))]
    for i, (n, v) in enumerate(D):
        body = []
        for m in v['notes']:
            p = max(2, PER[max(0, min(99, m - 21))])
            body += [p & 255, p >> 8]
        L.append('tdrum_%d:\t; %s\n' % (i, n) + db(body + [0, 0xFF]))
    N = list(INS.NOISE.items())
    L += ['; ノイズの打楽器: ' + ' '.join('%d=%s' % (i, n) for i, (n, v) in enumerate(N))]
    L += ['nzx_lo:'] + ['\t%s %s' % (DB, LO('nzx_%d' % i)) for i in range(len(N))] + ['nzx_hi:'] + ['\t%s %s' % (DB, HI('nzx_%d' % i)) for i in range(len(N))]
    L += ['nzx_mode:', db([0x80 if v['seq'][0][2] else 0 for n, v in N])]
    for i, (n, v) in enumerate(N):
        L.append('nzx_%d:\t; %s\n' % (i, n) + db([(vol << 4) | pd for vol, pd, md in v['seq']] + [0xFF]))
    L += ['per_lo:', db([p & 255 for p in PER]), 'per_hi:', db([p >> 8 for p in PER])]
    return '\n'.join(L) + '\n'


if __name__ == '__main__':
    a = sys.argv[1:]
    only = a[a.index('--only') + 1].split(',') if '--only' in a else None
    sys.stdout.write(export(only, '--ca65' in a))
