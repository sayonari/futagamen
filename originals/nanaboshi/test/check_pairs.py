"""同時押し：全曲の「むずかしい」に出てくる組（2つ・3つ，鍵＋SELECT）を1つずつ取り出し，ボタンと触りの両方で，同時と2コマずれで押して全部が判定されること．1つだけ押したら残りが MISS になること．check_pairs.py [曲の番号…]"""
from nb import *
NAME = ["SELECT", "左", "下", "B", "A"]; JN = ["", "SHINE", "GOOD", "OK", "MISS"]; ok = True; n = NB(); tot = 0
def trial(st, f0, lanes, how, late=0):
    n.n.load_state(st); n.held = n.dir = 0; n.cnt = [n.rd("tk_cnt", i) for i in range(5)]; q0 = n.rd("io_seq"); s0 = [n.rd("io_snd", i) for i in range(5)]
    while True:
        f = n.r16("song_f"); d = [l for i, l in enumerate(lanes) if f0 + i * late <= f < f0 + 6 + i * late]
        if how == "pad": n.n.hold(*[BTN[l] for l in d])
        else:
            for l in lanes:
                if (l in d) != bool(n.held >> l & 1 if l else n.dir): n.down(l) if l in d else n.up(l)
        n.n.run(1)
        if f >= f0 + 14: break
    n.n.pad = 0; got = {}
    for k in range((n.rd("io_seq") - q0) & 255): a = n.rd("io_ring", (q0 + k) % 8 * 2); got[a & 15] = JN[a >> 4]        # 弾かずに通した直前の音の MISS もこの間に出るので，最後の判定を見る
    return got, [(n.rd("io_snd", i) - s0[i]) & 255 for i in range(5)]
for song in [int(x) for x in sys.argv[1:]] or range(len(META)):
    T = {}
    for x in META[song]["charts"][2]:
        if x["typ"] in PLAYABLE: T.setdefault(x["f"], []).append(x["lane"])
    groups = {}
    for f, v in sorted(T.items()):
        if len(v) > 1: groups.setdefault(tuple(sorted(v)), f)
    if n.rd("io_scene") == 2: n.w("tk_act", 3); n.n.run(40)
    n.play(song=song, diff=2); bad = []
    for p, f in sorted(groups.items(), key=lambda x: x[1]):
        while n.r16("song_f") < f - 8: n.n.run(1)
        st = n.n.save_state()
        for how in ("pad", "touch"):
            for late in (0, 2) if len(p) == 2 else (0,):
                g, s = trial(st, f, p, how, late); tot += 1
                if not all(g.get(l) == "SHINE" and s[l] == 1 for l in p): bad.append((p, how, late, g, s))
        g, s = trial(st, f, p[:1], "pad"); tot += 1
        if not (g.get(p[0]) == "SHINE" and all(g.get(l) == "MISS" for l in p[1:])): bad.append((p, "1つだけ", g))
        n.n.load_state(st)
    ok &= not bad; print("NG" if bad else "OK", META[song]["title"], "組:", " ".join("＋".join(NAME[l] for l in p) for p in groups), bad or "", flush=True)
print(tot, "回　RESULT", "PASS" if ok else "FAIL"); sys.exit(not ok)
