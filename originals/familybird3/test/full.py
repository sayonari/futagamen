"""題名からスタッフ表示まで通す：full.py [en] [easy] [touch]（ハートや番地は書き換えない．やられたら，その面をやり直す）"""
from fb import *
o = sys.argv[1:]; f = FB(); f.touch = "touch" in o; f.n.run(150); shots = [f.n.frame]
if "en" in o: f.w("tk_lang", 2); f.n.run(120); shots.append(f.n.frame)
if "easy" in o: f.w("tk_easy", 2); f.n.run(10)
last = None; log = []; seen = set(); lag0 = f.rd("lag_cnt"); lags = {}; key0 = None; dead = 0; T0 = f.n.frames
while f.n.frames - T0 < 60000:
    st = f.rd("game_state"); f.step(); k = (st, f.rd("stage"), f.rd("boss_on") if st == PLAY else f.rd("story_pic") if st == STORY else 0)
    if k != last:
        log.append((f.n.frames,) + k); print(log[-1], file=sys.stderr, flush=True); last = k; mark = f.n.frames; dead += st == OVER
        if key0 != k[1]: key0 = k[1]; lag0 = f.rd("lag_cnt")
    if st == PLAY and f.rd("play_mode") == 1: lags[k[1]] = lags.get(k[1], 0) + ((f.rd("lag_cnt") - lag0) & 255)
    lag0 = f.rd("lag_cnt")
    if f.n.frames - mark in (100, 700) and (k, f.n.frames - mark) not in seen: seen.add((k, f.n.frames - mark)); shots.append(f.n.frame)
    if st == STAFF and f.n.frames - mark > 900 or st == TITLE and len(log) > 5: break
sheet(shots, OUT + "/full_%s.png" % "_".join(o or ["ja"]), 6, 1); r = dict(how=o, frames=f.n.frames - T0, dead=dead, notes=f.rd("io_notes"), lag=lags, reached=max(l[2] for l in log) + 1, ending=log[-1][1] in (TITLE, STAFF) and any(l[1] == STAFF for l in log), log=log)
print(json.dumps(r)); json.dump(r, open(OUT + "/full_%s.json" % "_".join(o or ["ja"]), "w"))
