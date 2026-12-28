"""人なみの試し遊び（見てから 0.27〜0.4 秒おくれ，2 割は打ち損じ）で，難しさごと・面ごとに倒れる回数を測る
python3 test/human.py 難しさ(0-2) 下画面(1/0) 回数 面,面,…   → out/human_難しさ_下画面.json に足す"""
from bot import *
diff, use, N = (int(x) for x in sys.argv[1:4]); sts = [int(x) for x in sys.argv[4].split(",")]; b = Bot(use, 7, human=True); n = b.n; n.run(60); st0 = n.save_state()
f = R + "/out/human%s_%d_%d_%s.json" % ("_slow" if MISS > .3 else "", diff, use, "".join(map(str, sts))); CAP = 8
for st in sts:
    res = []
    for k in range(N):
        n.load_state(st0); b.rnd = random.Random(1000 * st + k); b.past = []; b.nextslip = b.nextcard = b.f = 0; b.begin(st, diff); fail = []; t = 0; why = []; boss = 0
        while len(fail) < CAP:
            v = b.step(); t += 1
            if v["mode"] == 4: fail.append(round(t * 4 / 60)); why.append(("体力" if v["hp"] == 0 else "町") + ("・大" if boss else "")); t = 0; n.pad = 0; n.run(60); n.press("start", 4, 30); boss = 0; assert n.ram[0x604] == 2
            elif v["mode"] == 3: break
            else: boss = v["boss"]
            assert t < 12000, "進まない"
        res.append(dict(倒れた=len(fail), 秒=fail + [round(t * 4 / 60)], わけ=why, 町=v["town"], 体力=v["hp"], 連鎖=v["best"]))
    print("難", diff, "面", st, "倒れた 平均 %.2f" % np.mean([x["倒れた"] for x in res]), [x["倒れた"] for x in res], sum((x["わけ"] for x in res), []), "町", [x["町"] for x in res], "体力", [x["体力"] for x in res], "処理落ち", int(n.ram[0x61C]), flush=True)
    d = json.load(open(f)) if os.path.exists(f) else {}; d[str(st)] = res; json.dump(d, open(f, "w"), ensure_ascii=False, indent=0, default=int)
