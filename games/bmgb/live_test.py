"""スコア画面の通しの試験（ビートマニアGB 3作・ポップンミュージックGB 2作で共通）．live_rec.py の記録を本物の下画面に流し，ゲームの判定の数・1コマごとに見た正解・手で計算した差と突き合わせる
  python3 games/bmgb/live_test.py <id> [more]   … more は，rec_normal_<曲>_<コマ>.pkl（3コマごと・別の曲）だけを確かめる"""
import copy, glob, json, os, pickle, sys
from live_view import View, gamelib
gid = (sys.argv[1:] or ["bmgb"])[0]; pop = gid.startswith("popn"); K = 3 if pop else 4; ng = 0; REC = {}; miss = str(K - 1)
def ok(c, t, x=""):
    global ng; ng += not c; print(("  ○ " if c else "  × ") + t, x)
def rec(h): return pickle.load(open(os.path.join(gamelib.ROOT, ".cache", gid, "rec_%s.pkl" % h), "rb"))
def j(v): return [int(v["c%d" % (i * 2)]) | int(v["c%d" % (i * 2 + 1)]) << 8 for i in range(K)]
pt = lambda q: [2, 1, 0, 0][int(q)]; best_run = lambda L: max(len(x) for x in "".join("1" if c == "0" else " " for c in L).split(" "))      # GOOD でも切れる
V = View(gid); ORD = [str(x) for x in V.g.evaluate("BM.order")]; V.close(); SONG, OTHER = ORD[0], ORD[1]
OLD = {"s": {OTHER: {"n": 2, "b": 402, "g": [30, 10, 5, 40][:K], "m": 9, "pace": [1, 2], "miss": [0, 1], "t": [2, 2]}}, "card": {}}


def run(how, save, cut=None, change=None, step=6, taps=()):
    d = rec(how); S = [v for v, _ in d["steps"]]; V = View(gid); V.load(save); r = []; bad = 0; E = last(S)
    S = S[:E + 400]      # 曲のまとめが出た所まで
    if cut: S = S[:cut // 2] + [dict(S[cut // 2 - 1] if pop else S[0])] * 200      # やめた時：ビートマニアはバンクが 0 になり，ポップンは時刻が止まる
    if change: S = [change(dict(v)) for v in S]
    for t in taps: V.go(S[:1], tap=[t])
    for i in range(0, len(S), step):
        V.go(S[i:i + step], skip=5); q = V.dbg(); w = q["view"]; z = S[min(len(S), i + step) - 1]
        if q["scene"] == 1 and w and (pop or z["run"]): bad += w["j"] != j(z) and sum(w["j"]) > 0
        r.append(q)
    s = V.saved(); V.close(); return d, r, s, bad, j(S[min(len(S) - 1, E + 5)])


def last(S):
    J = [sum(j(v)) for v in S]; return max(i for i in range(1, len(J)) if J[i] != J[i - 1])


def same(w, t):      # キーごとの数．同じ回に別々の判定になって，どちらか分からなかった分（amb）は，数えていない
    D = [b - a for x, y in zip(w["keys"], t["keys"]) for a, b in zip(x, y)]; return sum(D) - w["amb"] if min(D) >= 0 else 999


if "more" not in sys.argv:
    for how in ("normal", "mixed", "late", "good", "bad", "none"):
        save = copy.deepcopy(OLD); old = None
        if how in ("late", "bad"): save["s"][SONG] = copy.deepcopy(REC["mixed"]); old = REC["mixed"]
        if how == "mixed": save["s"][SONG] = copy.deepcopy(REC["normal"]); old = REC["normal"]
        if how == "good": save["s"][SONG] = {"n": 1, "b": 400, "g": ([40, 18, 7, 8] if pop else [40, 18, 7, 8])[:K], "m": 11, "pace": [], "miss": [], "t": []}      # 前の版で残した記録（途中経過なし）
        d, r, s, bad, g = run(how, save); play = [q for q in r if q["scene"] == 1 and q["view"]]; end = [q for q in r if q["scene"] == 2]
        if not end: ok(False, how + "：まとめが出ない"); continue
        w = end[-1]["view"]; L = end[-1]["lead2"]; now = s["s"][SONG]; N = w["total"]
        print("==", how, "判定", g, "点", w["pts"], "／", N * 2, "差", w["diff"], "段階", w["rank"], "空のミス", w["extra"], "合格", end[-1]["end"]["clear"]); ok(bad == 0, "演奏のあいだ，ずっとゲームの判定の数と同じ", "%d か所で比較" % len(play)); ok(w["j"] == g and sum(g) - w["extra"] == N == len(L) and w["pts"] == g[0] * 2 + g[1], "最後の数")
        t = d["truth"]; df = same(w, t); ok(df == 0 and w["loose"] == 0 and w["extra"] == t["odd"], "キーごとの判定が，1コマごとに見た正解と同じ", "分からない分 %d" % w["amb"] if not df else [w["keys"], t["keys"]]); ok(w["dir"] == t["dir"], "早い・ぴったり・遅いが正解と同じ", [w["dir"], t["dir"]]); ok(w["max"] == t["max"] == now["m"] if how not in ("late", "bad", "mixed", "good") else w["max"] == t["max"], "最大コンボが，ゲームのつながりの最大と同じ", [w["max"], t["max"], best_run(L)])
        if old:
            a = b = 0; D = []
            for x, y in zip(L, old["line"]): a += pt(x); b += pt(y); D.append(a - b)
            e = [(q["view"]["n"], q["view"]["diff"]) for q in play if q["view"]["n"]]; ok(all(D[n - 1] == q for n, q in e), "ベストとの差が，同じ個数の所での手計算と同じ", "%d か所" % len(e)); ok(w["diff"] == D[-1] and end[-1]["end"]["gap"] == [0] + D, "最後の差と推移", D[-1]); print("     差の動き", [D[i] for i in range(3, N, N // 10)])
            ok((now["b"] > old["b"]) == (D[-1] > 0) and (now["line"] == (L if D[-1] >= 0 else old["line"])) and now["last"]["l"] == L, "勝てば記録と途中経過が替わり，負ければ残る．前回は残す")
        if how == "good": ok(w["best"]["est"] and now["line"] == "0" * N, "途中経過の無い記録は「目安」と出し，更新したら本物になる"); ok(w["rank"] == 7 and w["fc"] and w["pts"] == N * 2 and w["lost"] == 0 and end[-1]["end"]["clear"], "満点，合格")
        if how == "none": ok(g[K - 1] == N and w["pts"] == 0 and w["rank"] == 0 and w["proj"] == 0 and not end[-1]["end"]["clear"], "全部ミス，不合格")
        ok(s["s"][OTHER] == OLD["s"][OTHER], "ほかの曲の前の記録はそのまま"); REC[how] = now
    print("== 途中でやめた"); _, r, s, _, _ = run("good", OLD, cut=3000); ok(r[-1]["scene"] == 0 and s == OLD, "記録は増えず，はじめの画面に戻る", r[-1]["scene"])
    print("== おたすけを使った"); _, r, s, _, _ = run("good", OLD, taps=([280, 227], [38, 78], [40, 227]), change=None if pop else lambda v: dict(v, au0=1)); e = [q for q in r if q["scene"] == 2]; ok(SONG not in s["s"] and e and e[0]["end"]["was"] is None, "記録しない")
    print("== 曲の途中から見始めた"); d = rec("good"); S = [v for v, _ in d["steps"]]; E = last(S); V = View(gid); V.load(OLD)
    for i in range(1500, E, 20): V.go(S[i:min(E, i + 20)], skip=9)
    q = V.dbg(); ok(q["view"]["j"] == j(S[E - 1]) and not q["view"]["whole"] and V.saved() == OLD, "数は合い，記録はしない", q["view"]["j"]); V.close()
    print("== デモ演奏（題名画面を放っておく）"); D = [v for v, _ in pickle.load(open(os.path.join(gamelib.ROOT, ".cache", gid, "demo_rec.pkl"), "rb"))["steps"]]; best = dict(OLD, s=dict(OLD["s"], **{SONG: REC["normal"]})); V = View(gid); V.load(best); r = []
    for i in range(0, len(D), 20): V.go(D[i:i + 20], skip=9); r.append(V.dbg())
    live = [q for q in r if q["scene"] == 1]; ok(V.saved() == best, "記録は増えも替わりもしない"); ok(live and all(q["demo"] for q in live if q["view"]["n"]) and max(q["view"]["n"] for q in live) > 80 and all(q["view"]["diff"] is None for q in live), "デモと見分け，グラフは動き，ベストとの差は出さない", "最大 %d 音，曲 %s" % (max(q["view"]["n"] for q in live), sorted({q["cur"] for q in live}))); ok(not [q for q in r if q["scene"] == 2], "デモの終わりに，まとめを出さない")
    d = rec("good"); S = [v for v, _ in d["steps"]]; E = last(S); S = S[:E + 400]      # デモのすぐあとに本物を弾く
    for i in range(0, len(S), 20): V.go(S[i:i + 20], skip=9)
    q = V.dbg(); s = V.saved(); V.close(); ok(q["scene"] == 2 and not q["demo"] and s["s"][SONG]["b"] == 1000 and s["s"][SONG]["n"] == REC["normal"]["n"] + 1, "デモのあとの本物の演奏は，ふつうに記録する")
    if gid == "popndis":
        print("== マジカルモード"); _, r, s, bad, g = run("good_magic", dict(OLD, s=dict(OLD["s"], **{SONG: REC["normal"]}))); e = [q for q in r if q["scene"] == 2]; w = e[-1]["view"]; ok(bad == 0 and w["j"] == g and sum(g) - w["extra"] == w["total"], "数が合う", [g, w["total"], w["extra"]]); ok(SONG + "e" in s["s"] and s["s"][SONG] == REC["normal"] and w["best"] is None, "記録はふつうのモードと分けて残す", sorted(s["s"]))
for f in sorted(glob.glob(os.path.join(gamelib.ROOT, ".cache", gid, "rec_normal_*.pkl"))):      # アプリと同じ3コマごと，別の曲
    d = pickle.load(open(f, "rb")); S = [v for v, _ in d["steps"]]; E = last(S); V = View(gid); V.load(OLD); w = None
    for i in range(0, min(len(S), E + 300), 20):
        V.go(S[i:i + 20], skip=9); q = V.dbg(); w = q["view"] or w; nm = q["cur"] or (nm if i else "")
        if q["scene"] == 2: break
    V.close(); g = j(S[min(len(S) - 1, E + 5)]); t = d["truth"]; print("==", os.path.basename(f), nm, g, "音符", w["total"]); ok(q["scene"] == 2 and w["j"] == g and sum(g) - w["extra"] == w["total"] == w["n"] == len(q["lead2"]), "最後の数", "空のミス %d" % w["extra"]); ok(w["dir"] == t["dir"], "早い・遅い", [w["dir"], t["dir"]]); ok(w["max"] == t["max"], "最大コンボ", [w["max"], t["max"]]); df = same(w, t); ok(df == 0 and w["loose"] == 0 and w["extra"] == t["odd"], "キーごと", "ずれ %d　割り当てられず %d　分からない分 %d　正解側の空のミス %d" % (df, w["loose"], w["amb"], t["odd"]))
print(gid, "不合格", ng); sys.exit(ng > 0)
