#!/usr/bin/env python3
"""オートプレイで1曲通し，(1) キー音の発音時刻が譜面と一致するか（ドライバの声の起動を監視），
(2) 伴奏を消した WAV のオンセットが譜面時刻に合うか，(3) 無音・音割れ・処理落ち・スプライト超過が無いか，
(4) 全ノートが SHINE で数え上がったか，を点検する．
使い方: check_autoplay.py [曲番号] [難易度0-2] [速度0-2]"""
import sys, os
import numpy as np
from common import *

song = int(sys.argv[1]) if len(sys.argv) > 1 else 0
diff = int(sys.argv[2]) if len(sys.argv) > 2 else 2
speed = int(sys.argv[3]) if len(sys.argv) > 3 else 0
m = META['songs'][song]
chart = m['charts'][diff]
tag = 's%d_d%d_v%d' % (song, diff, speed)
scr = os.path.join(OUT, tag + '.in')
write_script(scr, nav(song, diff, speed, True))
frames = PLAY_START + m['end'] + 200
wav = os.path.join(OUT, tag + '.wav')
wavk = os.path.join(OUT, tag + '_keys.wav')
watch = os.path.join(OUT, tag + '.watch')
apu = os.path.join(OUT, tag + '.apu')
A = SYM
wl = [A['song_f'], A['v_step'] + 1, A['v_step'] + 2, A['v_soft'] + 1, A['v_soft'] + 2, A['own3'], A['v_step'] + 3, A['song_on']]      # キー音は声 1・2（と，借りているときの声3）
txt = run(['--frames', frames, '--input', scr, '--wav', wav, '--apulog', apu, '--stats',
           '--watch', ','.join('%04X' % a for a in wl) + ':' + watch,
           '--dump', '%d:%s' % (PLAY_START + m['end'] - 20, os.path.join(OUT, tag + '.ram')),
           '--shot', '%d:%s' % (PLAY_START + 700, os.path.join(OUT, tag + '_play.ppm')),
           '--shot', '%d:%s' % (frames - 5, os.path.join(OUT, tag + '_result.ppm'))])
run(['--frames', frames, '--input', scr, '--wav', wavk, '--mute', 'p1,tri,noise,dmc,m5b'])
st = stats(txt)
ok = True


def check(name, cond, detail=''):
    global ok
    print('%s %s %s' % ('OK  ' if cond else 'NG  ', name, detail))
    ok &= bool(cond)


# --- 曲フレームとエミュフレームの対応，声の起動時刻
songf = 0
on_frames = []          # (song_f, voice)
playing = False
took = -1
soft = [0, 0, 0, 1]          # こだまを鳴らしている声は数えない
f0 = None
for line in open(watch):
    fr, sl, addr, old, new = line.split()
    fr, addr, old, new = int(fr), int(addr, 16), int(old, 16), int(new, 16)
    if addr == A['song_on']:
        if new == 1 and fr > PLAY_START and f0 is None:
            playing = True
        elif new == 0 and f0 is not None:
            playing = False
    elif addr == A['song_f'] and playing:
        songf = (songf & ~0xFF) | new
        if new == 0 and old == 0xFF:
            songf += 256
        if f0 is None and new == 1:
            f0 = fr
    elif A['v_soft'] < addr <= A['v_soft'] + 2:
        soft[addr - A['v_soft']] = new
    elif addr == A['own3']:
        soft[3] = 1 - new
        if new and playing and f0 is not None:          # 借りた瞬間に1つ数える（同じコマに和音の音が入っていると v_step の変化としては見えない）
            on_frames.append((fr - f0 + 1, 3)); took = fr
    elif playing and A['v_step'] < addr <= A['v_step'] + 3 and not soft[addr - A['v_step']] and not (addr == A['v_step'] + 3 and took == fr) and new == 0 and f0 is not None and fr > PLAY_START:
        on_frames.append((fr - f0 + 1, addr - A['v_step']))
# 譜面から期待される発音（パルス系キー音）
kst = m['kstab']
exp = {}
for x in chart:
    if x['typ'] in (0, 1, 2, 3, 4, 5, 6) and kst[x['snd']][0] < 0x40:
        exp[x['f']] = exp.get(x['f'], 0) + 1
got = {}
for f, v in on_frames:
    got[f] = got.get(f, 0) + 1
miss = [f for f in exp if got.get(f, 0) != exp[f]]
extra = [f for f in got if f not in exp]
check('キー音（パルス系）の発音フレームが譜面と一致', not miss and not extra,
      '譜面 %d 時刻 / 発音 %d 時刻, 不一致 %s, 余分 %s' % (len(exp), len(got), miss[:8], extra[:8]))

# DMC / ノイズのキー音は APU 書き込みログで確認（$4015=$1F の書き込み時刻，$400F の書き込み時刻）
dmc_w, nz_w = set(), set()
for line in open(apu):
    fr, sl, dot, addr, val = line.split()
    fr = int(fr)
    if fr < f0 or fr > f0 + m['end']:
        continue
    if addr.upper().endswith('4015') and int(val, 16) == 0x1F:
        dmc_w.add(fr - f0 + 1)
    if addr.upper().endswith('400F'):
        nz_w.add(fr - f0 + 1)
exp_d = {x['f'] for x in chart if x['typ'] <= 6 and 0x40 <= kst[x['snd']][0] < 0x80}
exp_n = {x['f'] for x in chart if x['typ'] <= 6 and kst[x['snd']][0] >= 0x80}
check('キー音（ドラム=DMC）が譜面の時刻に鳴る', exp_d <= dmc_w, '%d 個, 欠け %s' % (len(exp_d), sorted(exp_d - dmc_w)[:8]))
check('キー音（円盤=ノイズ）が譜面の時刻に鳴る', exp_n <= nz_w, '%d 個, 欠け %s' % (len(exp_n), sorted(exp_n - nz_w)[:8]))

# --- WAV（伴奏を消した版）のオンセット
a, sr = read_wav(wavk)
spf = sr / META['fps']
env = np.abs(a)
win = int(sr * 0.004)
env = np.convolve(env, np.ones(win) / win, mode='same')
t0 = (f0 - 1) * spf            # 曲フレーム0 のサンプル位置（NMI 時刻）+ α
hit, tested = 0, 0
worst = []
for f in sorted(exp):
    c = int(t0 + f * spf)
    before = env[max(0, c - int(spf * 0.9)):c - int(spf * 0.1)].mean() if c > spf else 0
    after = env[c + int(spf * 0.2):c + int(spf * 2.2)].max()
    tested += 1
    if after > 0.004:
        hit += 1
    else:
        worst.append(f)
check('WAV（キー音のみ）で譜面時刻の直後に音がある', hit == tested, '%d/%d, 無音 %s' % (hit, tested, worst[:8]))
# 譜面にキー音が無い長い区間は無音か（余計な音が鳴っていないか）
allk = sorted(x['f'] for x in chart if x['typ'] <= 6)
loud_gap = 0
for p, q in zip(allk[:-1], allk[1:]):
    if q - p > 240:
        seg = env[int(t0 + (p + 200) * spf):int(t0 + (q - 5) * spf)]
        if len(seg) and seg.max() > 0.01:
            loud_gap += 1
check('キー音の無い長い区間は無音', loud_gap == 0)

# --- 全体 WAV
a, sr = read_wav(wav)
body = a[int((PLAY_START + 160) * spf):int((PLAY_START + m['end'] - 160) * spf)]
blk = int(sr * 0.5)
rms = [float(np.sqrt((body[i:i + blk] ** 2).mean())) for i in range(0, len(body) - blk, blk)]
# 意図した全休止（キメのあとのストップ）を持つ曲は，曲データの max_silence（秒）までの無音を許す．それより長い無音は不合格
run = longest = 0
for v in rms:
    run = run + 1 if v <= 0.003 else 0
    longest = max(longest, run)
allow = m.get('max_silence', 0)
check('無音区間が無い（0.5 秒ごとの RMS．意図した全休止は %.1f 秒まで）' % allow, longest * 0.5 <= allow, 'min=%.4f max=%.4f 最長の無音 %.1f 秒' % (min(rms), max(rms), longest * 0.5))
check('音割れなし', st.get('audio_samples', '').find('clipped_samples: 0') >= 0 or 'clipped_samples: 0' in txt, 'peak=%s' % float(np.abs(a).max()))
check('スプライト8個超のライン無し', 'sprite_overflow_lines: 0' in txt)
check('描画中の $2007 書き込み無し', 'w2007_while_rendering: 0' in txt)
check('描画外の ExRAM 書き込み無し', 'exram_write_not_inframe: 0' in txt)
check('NMI の多重発生無し', 'nmi_overrun: 0' in txt)

# --- 判定数
ram = open(os.path.join(OUT, tag + '.ram'), 'rb').read()


def d3(name):
    b = ram[A[name]:A[name] + 3]
    return b[0] * 100 + b[1] * 10 + b[2]
n_notes = sum(1 for x in chart if x['typ'] in (0, 1, 2, 3, 5))
check('全ノートが SHINE', d3('cnt_shine') == min(999, n_notes) and d3('cnt_miss') == 0 and d3('cnt_good') == 0 and d3('cnt_ok') == 0,
      'SHINE=%d GOOD=%d OK=%d MISS=%d / ノート %d' % (d3('cnt_shine'), d3('cnt_good'), d3('cnt_ok'), d3('cnt_miss'), n_notes))
check('メインの処理落ち無し（dbg_lag）', ram[A['dbg_lag']] == 0, 'lag=%d' % ram[A['dbg_lag']])
for nm in ('_play', '_result'):
    ppm_to_png(os.path.join(OUT, tag + nm + '.ppm'), os.path.join(OUT, tag + nm + '.png'))
print('RESULT', tag, 'PASS' if ok else 'FAIL')
sys.exit(0 if ok else 1)
