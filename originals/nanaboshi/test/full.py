"""アプリと同じコアで，1曲を最初から結果まで：full.py 曲 難しさ 遊び方（pad / touch / auto） [速さ]"""
import sys
from nb import *
song, diff, how = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]; speed = int(sys.argv[4]) if len(sys.argv) > 4 else 0
n = NB(); n.play(song=song, diff=diff, speed=speed, mode=how == "auto"); lag0 = n.rd("io_lag")
ev = events(song, diff) if how != "auto" else []; i = 0; on = set(); combos = {}; jam = 0
total = sum(1 for x in META[song]["charts"][diff] if x["typ"] in PLAYABLE); t0 = n.n.frames; shot = None
while n.rd("io_scene") == 2:
    f = n.r16("song_f")
    while i < len(ev) and ev[i][0] <= f:
        _, d, l = ev[i]; i += 1
        if how == "touch": n.down(l) if d else n.up(l)
        else: on.add(l) if d else on.discard(l)
    if how != "auto" and (n.rd("jam_on") or jam):          # じゆうに弾く区間：12コマごとに鍵を順に（区間が終わったら必ず離す）
        l = f // 12 % 4 + 1
        if f % 12 == 0 and n.rd("jam_on"): n.down(l) if how == "touch" else on.add(l); jam = l
        elif jam and (f % 12 >= 5 or not n.rd("jam_on")): n.up(jam) if how == "touch" else on.discard(jam); jam = 0
    if how == "pad":
        n.n.hold(*[BTN[l] for l in on])
        if len(on) > 1: k = "+".join(BTN[l] for l in sorted(on)); combos[k] = combos.get(k, 0) + 1
    n.n.run(1)
    if f == 1100: shot = n.n.frame
    assert n.n.frames - t0 < META[song]["end"] + 400
lag = n.rd("io_lag") - lag0; n.n.pad = 0; n.n.run(40); Image.fromarray(np.hstack([shot, n.n.frame])).resize((1024, 480), 0).save(OUT + "/result_%d_%d_%s.png" % (song, diff, how))
c = n.counts(); r = dict(song=META[song]["title"], diff=diff, how=how, speed=speed, notes=total, shine=c[0], good=c[1], ok=c[2], miss=c[3], lag=lag, stars=bin(n.rd("io_star")).count("1"), stack=int((n.n.ram[0x146:0x200] != 0).argmax() + 0x146), together=sorted(combos))
print(json.dumps(r, ensure_ascii=False)); json.dump(r, open(OUT + "/full_%d_%d_%s.json" % (song, diff, how), "w"), ensure_ascii=False)
sys.exit(not (c == [total, 0, 0, 0] and lag == 0 and r["stars"] == 7))
