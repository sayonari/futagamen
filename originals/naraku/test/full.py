"""題名から大団円，題名にもどるまでを自動で通す（ゲームの状態は書きかえない．倒れたら同じ所からやり直す）：python3 test/full.py 下画面(1/0) 種 [en] [easy]"""
import time
from duo import *
use, seed = int(sys.argv[1]), int(sys.argv[2]); n = boot(); c = Crew(n, seed) if use else None; a = Actor(n, seed); t0 = time.time(); res = []; f = 0; last = 0; over = 0; seen = set(); st = 0; page = {}; end = False; wall = [0] * 6
while not rd(n, "io_cap"): n.run(1)
n.run(30 + seed * 7); c and c.step(); EN = "en" in sys.argv; EASY = "easy" in sys.argv; TAG = ("_en" if EN else "") + ("_easy" if EASY else "")
if EN: n.press("select", 4, 10); assert rd(n, "io_lang") == 1
if EASY: n.press("up", 4, 10); assert rd(n, "io_diff") == 1
n.press("start", 4, 10)      # 種ごとに始める時をずらし，違う展開にする
RESULT = int(next(l for l in open(R + "/build/mconst.inc") if l.startswith("SONG_RESULT")).split("=")[1])
STOP = os.path.join(CACHE, 'stop_full')      # このファイルを置くと，この試験だけが自分で終わる
while f < 200000 and not os.path.exists(STOP):
    m = rd(n, "io_mode"); act = rd(n, "io_act")
    if m == 2 and not rd(n, "trans"):
        a.step(); wall[act] += 3
        for i in range(6): seen.add(rd(n, "e_t", i))
    else: n.pad = 0; m != 2 and (f // 3) % 45 == 0 and n.hold("start" if m == 5 else "a")
    n.run(3); f += 3; c and c.step()
    if m == 4 and last != 4: over += 1; st += 1; print("  倒れた 幕%d ボス%d" % (act + 1, rd(n, "io_bhp") if rd(n, "io_boss") else -1), flush=True)
    if m == 3 and last != 3: page["r"] = f; page["d"] = 0
    if m == 3 and not page["d"] and rd(n, "songid") == RESULT and f - page["r"] > 60:
        page["d"] = 1; res.append(dict(幕=act + 1, 秒=wall[act] // 60, やり直し=st, 点=rd(n, "io_sc") * 10 + rd(n, "io_sc", 1) * 2560, 提灯=rd(n, "hp"), ぴったり=rd(n, "io_best"), きっかけ=rd(n, "io_cues"), ツケ入り=rd(n, "io_hits"), 笑い=rd(n, "io_laf"), 評判=rd(n, "io_rank"))); st = 0; print(json.dumps(res[-1], ensure_ascii=False), flush=True)
    if m == 0 and last == 5: end = True; break
    last = m
n.run(200); out = dict(下画面=bool(use), 言葉=("日本語", "英語")[rd(n, "io_lang")], 難しさ=("ふつう", "やさしい")[rd(n, "io_diff")], 種=seed, 題名へ戻った=end, 演目=res, やり直し=over, 共演者の種類=len(seen - {0}), 処理落ち=rd(n, "io_lag"), ゲーム内の分=round(f / 3600, 1), 実時間=round(time.time() - t0))
if c: out["さわった回数"] = c.taps; c.p.stdin.write('{"v":{},"store":true}\n'); c.p.stdin.flush(); out["記録"] = json.loads(c.p.stdout.readline())["store"]
print(json.dumps(out, ensure_ascii=False)); json.dump(out, open(R + "/out/full_%d_%d%s.json" % (use, seed, TAG), "w"), ensure_ascii=False, indent=1)
