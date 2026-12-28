#!/usr/bin/env python3
"""負荷・画面遷移の検査:
 1. 全8レーンを同時に連打し続けても，走査線 IRQ の書き込み（$512B, $5200）が決まったラインの HBlank に入るか，処理落ちが無いか
 2. プレイ中断（START）→ 別の曲 → 完走 → リザルト → 選曲 → タイトル の一巡で画面が崩れないか（スクリーンショットを保存）"""
import os, sys
from common import *
ok = True
# --- 1. 連打
ev = list(nav(4, 2, 0, False))
allp1 = P1['UP'] | P1['LEFT'] | P1['B'] | P1['A']
allp2 = P1['LEFT'] | P1['UP'] | P1['B'] | P1['A']
f = PLAY_START + 200
k = 0
while f < PLAY_START + 1400:
    sl = [5, 40, 100, 130, 165, 190, 230, 250][k % 8]
    ev.append((f, sl, allp1 if k % 2 == 0 else (allp1 ^ P1['UP'] ^ P1['DOWN']), allp2))
    ev.append((f + 3, sl, 0, 0))
    f += 7
    k += 1
scr = os.path.join(OUT, 'stress.in')
write_script(scr, ev)
reg = os.path.join(OUT, 'stress.reg')
ramf = os.path.join(OUT, 'stress.ram')
txt = run(['--frames', PLAY_START + 1450, '--input', scr, '--reglog', reg, '--dump', '%d:%s' % (PLAY_START + 1440, ramf), '--stats', '--dmc-glitch',
           '--shot', '%d:%s' % (PLAY_START + 1000, os.path.join(OUT, 'stress.ppm'))])
bad = 0
n = 0
lines_seen = {}
for line in open(reg):
    fr, sl, dot, addr, val = line.split()
    fr, sl, dot = int(fr), int(sl), int(dot)
    if fr < PLAY_START + 210 or fr > PLAY_START + 1400:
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
print('処理落ち(dbg_lag) =', ram[SYM['dbg_lag']], '/', [l for l in txt.splitlines() if 'nmi_overrun' in l or 'sprite_overflow' in l or 'exram_write' in l])
ok &= ram[SYM['dbg_lag']] == 0 and 'nmi_overrun: 0' in txt and 'sprite_overflow_lines: 0' in txt and 'exram_write_not_inframe: 0' in txt
ppm_to_png(os.path.join(OUT, 'stress.ppm'), os.path.join(OUT, 'stress.png'))

# --- 2. 一巡
ev = list(nav(1, 0, 2, True))
A = PLAY_START
ev += [(A + 300, 241, P1['START'], 0), (A + 305, 241, 0, 0)]                # 中断 → 選曲
ev += [(A + 360, 241, P1['DOWN'], 0), (A + 365, 241, 0, 0),                  # 次の曲（3曲目）
       (A + 380, 241, P1['A'], 0), (A + 385, 241, 0, 0),                     # 鍵3: 判定ずらし +1
       (A + 420, 241, P1['START'], 0), (A + 425, 241, 0, 0)]
end = A + 430 + META['songs'][2]['end'] + 60
ev += [(end + 60, 241, P1['START'], 0), (end + 65, 241, 0, 0),               # リザルト → 選曲
       (end + 120, 241, P1['SELECT'], 0), (end + 125, 241, 0, 0)]            # 選曲 → タイトル
scr = os.path.join(OUT, 'flow.in')
write_script(scr, ev)
shots = dict(abort_select=A + 350, second_play=A + 1200, result=end + 40, back_select=end + 110, back_title=end + 180)
args = ['--frames', end + 190, '--input', scr, '--stats']
for nm, fr in shots.items():
    args += ['--shot', '%d:%s' % (fr, os.path.join(OUT, 'flow_%s.ppm' % nm))]
txt = run(args)
from PIL import Image
sheet = Image.new('RGB', (256 * 5, 240))
for i, nm in enumerate(shots):
    sheet.paste(Image.open(os.path.join(OUT, 'flow_%s.ppm' % nm)), (i * 256, 0))
sheet.save(os.path.join(OUT, 'flow.png'))
print('一巡:', [l for l in txt.splitlines() if 'brk' in l or 'nmi_overrun' in l])
ok &= 'brk_executed: 0' in txt
print('RESULT stress', 'PASS' if ok else 'FAIL')
sys.exit(0 if ok else 1)
