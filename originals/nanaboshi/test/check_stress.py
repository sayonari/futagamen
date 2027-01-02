#!/usr/bin/env python3
"""負荷・画面遷移の検査:
 1. 5つのボタン全部（左＋下＋B＋A＋SELECT）を同時に連打し続けても，走査線 IRQ の書き込み（$512B, $5200）が決まったラインの HBlank に入るか，処理落ちが無いか
 2. プレイ中断（START の長押し）→ もう一度 → 完走 → リザルト → 選曲 → タイトル の一巡で画面が崩れないか（スクリーンショットを保存）"""
import os, sys
from common import *
ok = True
SONG = int(sys.argv[1]) if len(sys.argv) > 1 else 0
# --- 1. 連打
ev = list(nav(SONG, 2, 2, False))
allp = P1['LEFT'] | P1['DOWN'] | P1['B'] | P1['A'] | P1['SELECT']
# 音の46% まで譜面どおりに弾いて星を7つともし（7パート全部が鳴る，いちばん重い状態），そこから全部のボタンを連打する
F0 = PLAY_START + 2; C = [x for x in META['songs'][SONG]['charts'][2] if x['typ'] in (0, 1, 5)]; E0 = C[int(len(C) * .46)]['f']; T0 = PLAY_START + E0 + 20; down = {}
for x in META['songs'][SONG]['charts'][2]:
    if x['typ'] in (0, 1, 5) and x['f'] < E0:
        b = LANE[x['lane']][1]; down.setdefault(F0 + x['f'], [0, 0])[0] |= b; down.setdefault(F0 + x['f'] + (x['len'] + 1 if x['typ'] == 1 else 4), [0, 0])[1] |= b
st = 0
for f in sorted(down):
    st = st & ~down[f][1] | down[f][0]; ev.append((f, 100, st, 0))
f = T0
k = 0
while f < T0 + 1000:
    sl = [5, 40, 100, 130, 165, 190, 230, 250][k % 8]
    ev.append((f, sl, allp, 0))
    ev.append((f + 3, sl, 0, 0))
    f += 7
    k += 1
scr = os.path.join(OUT, 'stress.in')
write_script(scr, ev)
reg = os.path.join(OUT, 'stress.reg')
ramf = os.path.join(OUT, 'stress.ram')
txt = run(['--frames', T0 + 1050, '--input', scr, '--reglog', reg, '--dump', '%d:%s' % (T0 + 1040, ramf), '--stats', '--dmc-glitch', '--dump', '%d:%s' % (T0 - 5, ramf + '0'), '--dump', '%d:%s' % (T0 + 60, ramf + '1'),
           '--shot', '%d:%s' % (T0 + 300, os.path.join(OUT, 'stress.ppm'))])
bad = 0
n = 0
lines_seen = {}
for line in open(reg):
    fr, sl, dot, addr, val = line.split()
    fr, sl, dot = int(fr), int(sl), int(dot)
    if fr < T0 - 300 or fr > T0 + 1000:
        continue
    a = addr.upper()[-4:]
    if a == '5200' and val == '00' or a == '512B' and 0 <= sl <= 239:
        n += 1
        lines_seen[sl] = lines_seen.get(sl, 0) + 1
        if not (sl in (31, 95, 127, 159, 183) and 256 <= dot <= 320):
            bad += 1
            if bad <= 5:
                print('  範囲外:', line.strip())
print('IRQ 内の書き込み %d 回, HBlank(ドット256-320)・所定ライン以外 %d 回, ライン別 %s' % (n, bad, sorted(lines_seen.items())))
ok &= bad == 0 and n > 1000
ram = open(ramf, 'rb').read()
parts = [format(open(ramf + c, 'rb').read()[SYM['io_part']], '07b') for c in '01']
print('鳴っていたパート：連打の直前 %s，60コマ後 %s' % tuple(parts)); ok &= parts[0] == '1111111'
print('処理落ち(dbg_lag) =', ram[SYM['dbg_lag']], '/', [l for l in txt.splitlines() if 'nmi_overrun' in l or 'sprite_overflow' in l or 'exram_write' in l])
ok &= ram[SYM['dbg_lag']] == 0 and 'nmi_overrun: 0' in txt and 'sprite_overflow_lines: 0' in txt and 'exram_write_not_inframe: 0' in txt
ppm_to_png(os.path.join(OUT, 'stress.ppm'), os.path.join(OUT, 'stress.png'))

# --- 2. 一巡
ev = list(nav(0, 0, 2, True))
A = PLAY_START
ev += [(A + 200, 241, P1['START'], 0), (A + 230, 241, 0, 0),                # 短い START（30コマ）では戻らない
       (A + 300, 241, P1['START'] | P1['SELECT'], 0), (A + 400, 241, 0, 0),  # 長押しで中断．SELECT を押したまま曲えらびに入っても題名へは行かない
       (A + 410, 241, P1['SELECT'], 0), (A + 430, 241, 0, 0),                # 短い SELECT では戻らない
       (A + 450, 241, P1['A'], 0), (A + 455, 241, 0, 0),                     # 判定ずらし +1
       (A + 480, 241, P1['START'], 0), (A + 560, 241, 0, 0)]                 # START を押しっぱなしで始めても，すぐ戻らない
end = A + 490 + META['songs'][0]['end'] + 60
ev += [(end + 60, 241, P1['START'], 0), (end + 65, 241, 0, 0),               # リザルト → 選曲
       (end + 120, 241, P1['SELECT'], 0), (end + 175, 241, 0, 0)]            # SELECT の長押し → タイトル
scr = os.path.join(OUT, 'flow.in')
write_script(scr, ev)
shots = dict(short_start=A + 290, abort_select=A + 445, second_play=A + 1200, result=end + 40, back_select=end + 110, back_title=end + 190)
args = ['--frames', end + 200, '--input', scr, '--stats']
for nm, fr in shots.items():
    args += ['--shot', '%d:%s' % (fr, os.path.join(OUT, 'flow_%s.ppm' % nm))]
SC = {'short_start': 2, 'abort_select': 1, 'second_play': 2, 'result': 3, 'back_select': 1, 'back_title': 0}
args += sum([['--dump', '%d:%s' % (fr, os.path.join(OUT, 'flow_%s.ram' % nm))] for nm, fr in shots.items()], [])
txt = run(args)
for nm, want in SC.items():
    got = open(os.path.join(OUT, 'flow_%s.ram' % nm), 'rb').read()[SYM['io_scene']]
    print('  場面 %-13s %d（期待 %d）' % (nm, got, want)); ok &= got == want
from PIL import Image
sheet = Image.new('RGB', (256 * 6, 240))
for i, nm in enumerate(shots):
    sheet.paste(Image.open(os.path.join(OUT, 'flow_%s.ppm' % nm)), (i * 256, 0))
sheet.save(os.path.join(OUT, 'flow.png'))
print('一巡:', [l for l in txt.splitlines() if 'brk' in l or 'nmi_overrun' in l])
ok &= 'brk_executed: 0' in txt
print('RESULT stress', META['songs'][SONG]['title'], 'PASS' if ok else 'FAIL')
sys.exit(0 if ok else 1)
