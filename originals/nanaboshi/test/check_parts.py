"""七つの星：(1) ミスを混ぜた演奏で，星が決まりどおりにつく・消える（Python で同じ計算をして照合） (2) 星に触ると，その場で録音の波形が変わり，もう一度触ると戻る (3) 星0個と7個の録音を out/ に残す"""
import random
from nb import *
n = NB(sound=True); ok = True; PN = ["ベース", "ハイハット", "バスドラム", "和音", "スネア", "きらきら", "こだま"]
ON = [9, 18, 27, 36, 45, 54, 63]; OFF = [4, 13, 22, 31, 40, 49, 58]
def pcm(): return np.frombuffer(b"".join(n.buf), np.int16).reshape(-1, 2)[:, 0].astype(float)
def rms(a): return float(np.sqrt((a * a).mean()))
def reset():
    n.n.pad = 0
    if n.rd("io_scene") == 2: n.w("tk_act", 3); n.n.run(40)
# ---- (1)
WHO = [int(x) for x in sys.argv[1:]] or range(len(META))
for song, diff in [(s, d) for s in WHO for d in range(3)]:
    reset(); n.play(song=song, diff=diff); rnd = random.Random(diff); ev = []; pos = 0
    total = len([x for x in META[song]["charts"][diff] if x["typ"] in PLAYABLE]); gain = round(63 * 256 / (.4 * total))
    for x in [x for x in META[song]["charts"][diff] if x["typ"] in PLAYABLE]:
        pos += 1; z = pos / total; bad = 0 if z < .45 else .85 if z < .68 else .0 if z < .85 else .9      # うまい → くずれる → 立て直す → またくずれる
        if rnd.random() < bad: continue
        late = rnd.choice([0, 0, 0, 3, 5]) if x["typ"] == 0 and z >= .45 else 0; ev += [(x["f"] + late, 1, x["lane"]), (x["f"] + late + (x["len"] + 1 if x["typ"] == 1 else 4), 0, x["lane"])]
    ev.sort(); i = 0; on = set(); g = 0; st = 0; seq = n.rd("io_seq"); log = []; bad = 0
    while n.rd("io_scene") == 2:
        f = n.r16("song_f")
        while i < len(ev) and ev[i][0] <= f: _, d, l = ev[i]; i += 1; on.add(l) if d else on.discard(l)
        n.n.hold(*[BTN[l] for l in on]); n.n.run(1)
        if n.rd("io_scene") != 2: break
        q = n.rd("io_seq")
        while seq != q:
            k = n.rd("io_ring", seq % 8 * 2) >> 4; seq = (seq + 1) % 256
            if k == 1: g = min(63 * 256, g + gain)
            elif k == 2: g = min(63 * 256, g + gain - (gain >> 2))
            elif k == 4:
                for _ in range(3): g = max(0, g - gain)
        if g >> 8 == 63: g = 63 * 256
        got = bin(n.rd("io_star")).count("1")
        if st < 7 and g >> 8 >= ON[st]: st += 1
        elif st and g >> 8 < OFF[st - 1]: st -= 1
        if got != (log[-1][1] if log else 0): log.append((f, got))
        bad = bad + 1 if got != st or f > META[song]["first"] + 2 and n.rd("io_part") != n.rd("io_star") else 0
        if bad > 3: ok = False; print("NG 星の数", f, got, st, n.rd("gauge"), g / 256); break
    n.n.pad = 0; n.n.run(30); c = n.counts(); print(META[song]["title"], "難しさ", diff, "判定", c, "最大コンボ", n.d3("max_combo"), "星の移り変わり（コマ:数）", " ".join("%d:%d" % x for x in log), "処理落ち", n.rd("io_lag"), flush=True)
    ok &= n.rd("io_lag") == 0 and max(x[1] for x in log) == 7 and any(b[1] < a[1] for a, b in zip(log, log[1:]))
# ---- (2) 同じ状態から，触った場合と触らない場合を録る
def rec(st, touch, frames=200, back=None):
    n.n.load_state(st); n.buf.clear(); t = n.rd("tk_tog")
    for m in touch: n.w("tk_tog", t ^ m)
    for k in range(frames):
        if back == k: n.w("tk_tog", t)
        n.n.run(1)
    return pcm()
for where, at in (("A", 560), ("サビ C", 2000)):
    reset(); n.play(song=0, diff=2, mode=1)
    while n.r16("song_f") < at: n.n.run(1)
    st = n.n.save_state()
    now = n.rd("io_part"); rec(st, []); base = rec(st, []); end = n.rd("io_part"); again = rec(st, []); m = min(len(base), len(again)); same = base[:m] - again[:m]; print("触らない録音どうしの差：大きさ %.1f 最大 %d　長さ %d/%d" % (rms(same), np.abs(same).max(), len(base), len(again)))
    print("場面", where, "いま鳴っているパート", format(now, "07b")[::-1], "全体の大きさ %.0f" % rms(base))
    for p in range(7):
        a = rec(st, [1 << p]); m = min(len(a), len(base)); d = a[:m] - base[:m]; sp = len(a) / 200; first = np.nonzero(np.abs(d) > 60)[0]; b = rec(st, [1 << p], back=5); part = n.rd("io_part")
        good = len(first) and rms(d) > 120 and part == end; ok &= bool(good); print(" %s %-6s %s 差の大きさ %5.0f（全体の %3.0f%%） 触ってから %.0f コマで変わる　もう一度触ると戻る:%s" % ("OK" if good else "NG", PN[p], "入→抜" if now >> p & 1 else "抜→入", rms(d), 100 * rms(d) / rms(base), first[0] / sp if len(first) else -1, part == end))
    for nm, m in (("星0個", now), ("星7個", now ^ 127)):
        a = rec(st, [m], 480); q = n.n.load_state(st); print("  ", nm, "パート", "大きさ %.0f" % rms(a), "0.5秒ごとの最小 %.0f" % min(rms(x) for x in np.array_split(a, 16)), "最大値 %d" % np.abs(a).max()); n.wav(OUT + "/star%s_%s.wav" % (nm[1], "A" if at < 1000 else "C"))
print("RESULT", "PASS" if ok else "FAIL"); sys.exit(not ok)
