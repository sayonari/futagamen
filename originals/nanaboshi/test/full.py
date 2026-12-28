"""アプリと同じコアで，全曲を最初から結果まで：full.py 曲 難易度 遊び方（touch / btn4 / auto） [速さ]"""
import sys
from nb import *
song, diff, how = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]; speed = int(sys.argv[4]) if len(sys.argv) > 4 else 0
n = NB(); n.play(song=song, diff=diff, speed=speed, mode={"btn4": 0, "touch": 1, "auto": 2}[how]); lag0 = n.rd("io_lag")
ev = events(song, diff, how) if how != "auto" else []; i = 0; want = {}; pad = {}
total = sum(1 for x in META[song]["charts"][diff] if x["typ"] in PLAYABLE); late = 0; t0 = n.n.frames; cnt = None
while n.rd("io_scene") == 2:
    f = n.r16("song_f")
    while i < len(ev) and ev[i][0] <= f:
        _, on, l, d = ev[i]; i += 1
        if how == "touch": n.down(l, d) if on else n.up(l)
        elif l == 0: pad["up" if d == 8 else "down"] = f + 4 if on else pad.get("up" if d == 8 else "down", 0)
        else:
            b = BTN4[l]
            if on:
                if b in ("left", "right"):                       # 十字は左右を同時に押せない：同じ時刻の和音はどちらか片方
                    if any(pad.get(o, 0) and want.get(o) == f for o in ("left", "right") if o != b): continue
                    pad.pop("left" if b == "right" else "right", None)
                if pad.get(b, 0) and want.get(b) != f: n.n.pad = 0; pad.pop(b)      # 押し直し
                want[b] = f; ends = [e[0] for e in ev[i:i + 40] if not e[1] and e[2] == l][:1]; pad[b] = max(pad.get(b, 0), min(ends[0] if ends else f + 5, f + 400))
    if how == "btn4": n.n.hold(*[b for b, e in pad.items() if e > f]); [pad.pop(b) for b in [b for b, e in pad.items() if e <= f]]
    if f + 40 > META[song]["end"]: cnt = n.counts()
    n.n.run(1)
    assert n.n.frames - t0 < META[song]["end"] + 400
lag = n.rd("io_lag") - lag0; n.n.pad = 0; n.n.run(40); Image.fromarray(n.n.frame).resize((512, 480), 0).save(OUT + "/result_%d_%d_%s.png" % (song, diff, how))
c = n.counts(); r = dict(song=META[song]["title"], diff=diff, how=how, notes=total, shine=c[0], good=c[1], ok=c[2], miss=c[3], hit=round(100 * sum(c[:3]) / max(1, sum(c)), 1), lag=lag, stack=int((n.n.ram[0x132:0x200] != 0).argmax() + 0x132))
print(json.dumps(r, ensure_ascii=False)); json.dump(r, open(OUT + "/full_%d_%d_%s.json" % (song, diff, how), "w"), ensure_ascii=False)
