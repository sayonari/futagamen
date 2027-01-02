"""7つの星の聞き分けやすさ：各曲の3か所（各5秒）で，全部の星がともった状態から1つ抜いたときの録音の差を，全体の大きさとの比（%）で出す．part_levels.py [曲の番号…]"""
from nb import *
n = NB(sound=True); PN = ["ベース", "ハイハット", "キック", "和音", "スネア", "きらきら", "こだま"]; low = []
def pcm(): return np.frombuffer(b"".join(n.buf), np.int16).reshape(-1, 2)[:, 0].astype(float)
def rec(st, m, k=300):
    n.n.load_state(st); n.buf.clear(); n.w("tk_tog", n.rd("tk_tog") ^ m); n.n.run(k); return pcm()
rms = lambda a: float(np.sqrt((a * a).mean())); print("%-16s" % "曲", " ".join("%5s" % p for p in PN), " 全体  最大値")
for s in [int(x) for x in sys.argv[1:]] or range(len(META)):
    if n.rd("io_scene") == 2: n.w("tk_act", 3); n.n.run(40)
    n.play(song=s, diff=2, mode=1); E = META[s]["end"]; best = [0] * 7; rows = []; pk = 0
    for q in (.22, .48, .78):
        while n.r16("song_f") < E * q: n.n.run(1)
        st = n.n.save_state(); on = n.rd("io_part") ^ 127; rec(st, on); b = rec(st, on); pk = max(pk, np.abs(b).max()); r = []
        for p in range(7): a = rec(st, on ^ 1 << p); m = min(len(a), len(b)); r.append(100 * rms(a[:m] - b[:m]) / rms(b))
        rows.append(r); n.n.load_state(st)
    best = [max(r[p] for r in rows) for p in range(7)]; low += [(META[s]["title"], PN[p], round(best[p])) for p in range(7) if best[p] < 30]
    print("%-16s" % META[s]["title"], " ".join("%5.0f" % v for v in best), "  場所ごと", " / ".join(",".join("%.0f" % v for v in r) for r in rows), " %d" % pk, flush=True)
print("30% に届かない星:", low or "なし")
