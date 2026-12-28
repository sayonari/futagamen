"""題名からおわりまで通す（ゲームの状態は書きかえない．負けたら同じ面をやり直す）：python3 test/full.py 下画面(1/0) 種 [難しさ 0-2] [言葉 0/1]"""
from bot import *
use, seed, diff, lang = [int(x) for x in sys.argv[1:]] + [1, 0][len(sys.argv) - 3:]; b = Bot(use, seed); n = b.n; res = []; over = 0; seen = set(); last = -1; t0 = time.time(); shots = {}; idle = 0; sec = 0; bt = 0; bosssec = {}
n.run(120)
# 題名と支度の画面は，本物のボタンで選ぶ
if lang: n.press("select", 4, 150)
n.press("start", 4, 150); assert n.ram[0x604] == 6
while n.ram[0x627] != diff: n.press("right", 4, 20)
assert n.ram[0x626] == lang; n.run(10)
for i in range(60000):
    v = b.step(); m = v["mode"]
    if m == 2:
        sec += 4 / 60; r = n.ram
        for k in range(14):
            if r[A["e_t"] + k]: seen.add(int(r[A["e_t"] + k]))
        if v["boss"]: bosssec[v["boss"]] = bosssec.get(v["boss"], 0) + 4 / 60
        if v["boss"] and v["boss"] not in shots and v["bhp"] < 60: shots[v["boss"]] = (n.frame.copy(), dict(v))
        if v["stage"] + 10 not in shots and v["chain"] >= 5 and not v["boss"]: shots[v["stage"] + 10] = (n.frame.copy(), dict(v))
    if m != last and m in (3, 4):
        n.run(10); v = desk.values(n)
        if m == 3: res.append(dict(面=v["stage"] + 1, 秒=round(sec), 町=v["town"], 体力=v["hp"], 連鎖=v["best"], 点=v["score"] * 10, 評価="CBAS"[v["rank"]])); print(res[-1], flush=True)
        else: over += 1; print("  負け", v["stage"] + 1, "町", v["town"], "体力", v["hp"], flush=True)
        sec = 0
    last = m
    if m == 5: break
    if m in (0, 1, 3, 4, 6):
        idle += 1; n.pad = 0
        if idle % 45 == 0: n.press("start", 4, 2)
rec = b.send({"v": desk.values(n), "store": True}) if use else {}
out = dict(難しさ=int(n.ram[0x627]), 言葉=int(n.ram[0x626]), 下画面の言葉=(b.dbg or {}).get("lang"), 電池の記録=sum(int(x) >> 7 for x in n.sram[0x1E00 + 256 * (int(n.ram[SYM["savcur"]])) + 11:][:32:4]), 下画面=bool(use), 種=seed, おわり=m == 5, 面=res, やり直し=over, 生き物の種類=len(seen), ボス秒={k: round(x) for k, x in bosssec.items()}, 札=b.cards, 処理落ち=int(v["lag"]), 横8超え率=round(float(b.sprover) / b.nplay, 3), 記録の面数=len((rec.get("dbg") or {}).get("rec") or {}), 実時間=round(time.time() - t0))
print(json.dumps(out, ensure_ascii=False)); json.dump(out, open(R + "/out/full_%d_%d_%d.json" % (use, diff, lang), "w"), ensure_ascii=False, indent=1)
if use:
    import pickle; pickle.dump(shots, open(R + "/build/shots.pkl", "wb"))
