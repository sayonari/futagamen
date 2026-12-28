#!/usr/bin/env python3
"""手入力のシナリオテスト: 譜面の各ノートに対して決めたずれ（フレーム）で押し，
SHINE/GOOD/OK/MISS の数が期待どおりか，押してから発音レジスタが書かれるまでの遅れ（走査線数）を測る．
使い方: check_manual.py [曲] [難易度]"""
import sys, os
from common import *

song = int(sys.argv[1]) if len(sys.argv) > 1 else 0
diff = int(sys.argv[2]) if len(sys.argv) > 2 else 2
m = META['songs'][song]
chart = m['charts'][diff]
tag = 'man_s%d_d%d' % (song, diff)
# 曲フレーム f のときのエミュのフレーム番号 F0+f を，まず空走りして実測する（画面遷移の所要フレームで 1 ずれることがある）
_scr0 = os.path.join(OUT, tag + '_probe.in')
write_script(_scr0, nav(song, diff, 0, False))
_w = os.path.join(OUT, tag + '_probe.w')
run(['--frames', PLAY_START + 40, '--input', _scr0, '--watch', '%04X:%s' % (SYM['song_f'], _w)])
F0 = None
for line in open(_w):
    fr, sl, addr, old, new = line.split()
    if int(fr) > PLAY_START and new == '01':
        F0 = int(fr) - 1
        break
print('F0 =', F0)
OFFS = [0, 1, -2, 2, 3, -4, 4, 6, -6, 7, None, 0, -1, None, 5]
LINES = [10, 60, 120, 170, 200]
exp = dict(shine=0, good=0, ok=0, miss=0)
events = {}     # (frame, scanline) -> [(pad, bit, on)]
presses = []


def add(fr, sl, lane, on, down=False):
    pad, bit = SCR_DOWN if down else LANE[lane]
    events.setdefault((fr, sl), []).append((pad, bit, on))


last_skip = {}
k = 0
for x in chart:
    if x['typ'] not in (0, 1, 2, 3, 5):
        continue
    lane, T = x['lane'], x['f']
    d = OFFS[k % len(OFFS)]
    sl = LINES[k % len(LINES)]
    k += 1
    # 同じレーンの直前のノートを「飛ばした／遅く押した」直後に早押しすると，前のノートに当たって
    # 期待値の計算が曖昧になる（ゲームとしては正しい挙動）ので，その組合せは避ける
    if d is not None and d <= -5 and T - last_skip.get(lane, -999) < 16:
        d = -3
    if d is None:
        exp['miss'] += 1
        last_skip[lane] = T
        continue
    wrong = x['typ'] in (2, 3) and k % 4 == 0
    down = (x['typ'] == 3) != wrong if x['typ'] in (2, 3) else False
    if d >= 4:
        last_skip[lane] = T
    g = 'shine' if abs(d) <= 2 else 'good' if abs(d) <= 4 else 'ok'
    if x['typ'] == 5:
        g = 'shine'
    if wrong:
        g = 'ok'
    exp[g] += 1
    fr = F0 + T + d
    rel = fr + 3
    if x['typ'] == 1:
        if x['len'] > 40 and k % 2 == 0:
            rel = fr + 12            # 早く離す → 長押し失敗（MISS が1つ増える）
            exp['miss'] += 1
        else:
            rel = F0 + T + x['len'] + 2
    add(fr, sl, lane, True, down)
    add(rel, sl, lane, False, down)
    presses.append((fr, sl, lane))
# 入力スクリプトへ
state = {1: 0, 2: 0}
evs = list(nav(song, diff, 0, False))
for (fr, sl) in sorted(events):
    for pad, bit, on in events[(fr, sl)]:
        state[pad] = (state[pad] | bit) if on else (state[pad] & ~bit)
    # nesemu の入力スクリプトは (frame, scanline) の辞書順．表示中のライン(0-240)は「次のフレーム番号」で書く
    evs.append((fr, sl, state[1], state[2]))
scr = os.path.join(OUT, tag + '.in')
write_script(scr, evs)
frames = PLAY_START + m['end'] - 20
ramf = os.path.join(OUT, tag + '.ram')
apu = os.path.join(OUT, tag + '.apu')
txt = run(['--frames', frames + 5, '--input', scr, '--dump', '%d:%s' % (frames, ramf), '--apulog', apu, '--stats'] + (['--dmc-glitch'] if os.environ.get('GLITCH') else []) + [
           '--shot', '%d:%s' % (PLAY_START + 900, os.path.join(OUT, tag + '.ppm'))])
ram = open(ramf, 'rb').read()


def d3(name):
    b = ram[SYM[name]:SYM[name] + 3]
    return b[0] * 100 + b[1] * 10 + b[2]
got = dict(shine=d3('cnt_shine'), good=d3('cnt_good'), ok=d3('cnt_ok'), miss=d3('cnt_miss'))
print('期待', exp)
print('実際', got)
ok = got == exp
# 遅延: 押した時刻から最初のキー音レジスタ書き込みまで
keyreg = ('4004', '4006', '5000', '5002', '5004', '5006', '400C', '400E', '4015')
writes = []
for line in open(apu):
    fr, sl, dot, addr, val = line.split()
    if addr.upper()[-4:] in keyreg:
        sl = int(sl)
        writes.append((int(fr) * 262 + ((sl - 241) % 262), addr))
writes.sort()
import bisect
ts = [w[0] for w in writes]
lat = []
for fr, sl, lane in presses:
    t = fr * 262 + ((sl - 241) % 262)
    i = bisect.bisect_left(ts, t)
    if i < len(ts):
        lat.append(ts[i] - t)
lat.sort()
print('押下→発音レジスタ書き込みの遅れ（走査線）: 中央値 %d, 最大 %d（1フレーム=262）= 最大 %.1f ms' % (lat[len(lat) // 2], lat[-1], lat[-1] / 262 / 60.1 * 1000))
ok &= lat[-1] <= (140 if os.environ.get('GLITCH') else 75)
for key in ('sprite_overflow_lines: 0', 'exram_write_not_inframe: 0', 'nmi_overrun: 0'):
    if key not in txt:
        print('NG', key)
        ok = False
print([l for l in txt.splitlines() if 'dmc_glitch' in l])
print('lag', ram[SYM['dbg_lag']])
ppm_to_png(os.path.join(OUT, tag + '.ppm'), os.path.join(OUT, tag + '.png'))
print('RESULT', tag, 'PASS' if ok else 'FAIL')
sys.exit(0 if ok else 1)
