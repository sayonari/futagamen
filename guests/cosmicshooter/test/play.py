"""上下をつないで通しで確かめる：python3 test/play.py [出力フォルダ]．緑の所へよけ，敵を撃ち，札を取る自動の遊び．「緑」が本当に安全だったか，敵の先の道が当たるかを数える．強さ8・星7・ゲームオーバー・もう一度・ハイスコアの返しまで"""
from desk import *
import random, pickle; random.seed(4)
O = sys.argv[1] if len(sys.argv) > 1 else os.path.join(R, "out"); os.makedirs(O, exist_ok=True); t = Two(); n = t.nes; ram = lambda a: int(n.peek(a)[0]); keep = {}; trail = []
def until(f, k=1500):
    for i in range(k):
        if t.st and f(): return
        t.step()
    raise RuntimeError("止まった %s" % t.st)
def keepit(k, pre=None, tap=None): keep[k] = (t.vals(), n.frame.copy(), dict(t.store), pre, tap)
t.step(60); until(lambda: t.st["s"] == "title"); keepit("title"); print("題名の札", hex(int(n.vpeek(0x2077, 1)[0]))); t.tap(160, 215); until(lambda: t.st["s"] == "play", 300); start = t.vals(); t.step(20); keepit("ready"); red = [0, 0]; near = [0, 0]
def play(limit, calm=False):      # calm＝敵が撃たないようにして（$0D に 7 を書き続ける），長く続ける
    peak = 0
    for k in range(limit):
        if ram(0): return "over"
        px = ram(2); sf = t.st["safe"]; idx = lambda x: max(0, min(21, round((x - 6) / 7.4))); en = [[ram(89 + i + j) for j in range(4)] for i in range(0, 32, 4)]; goal = px; t.pad = 0
        foe = [e for e in en if 0 < e[0] < 0x80 and e[2] < ram(3) - 20]; card = [e for e in en if e[0] >= 0x80 and e[2] < ram(3) + 10]
        if card: goal = card[0][1]
        elif foe: goal = min(foe, key=lambda e: abs(e[1] - px) - e[2] / 4)[1]
        if len(sf) == 22:
            if sf[idx(goal)]: goal = min((x for x in range(10, 160, 4)), key=lambda x: ((sf[idx(x)] > 0) * 60, abs(x - goal)))
            if sf[idx(px)] and sf[idx(px)] < 16: goal = min((x for x in range(10, 160, 4)), key=lambda x: ((sf[idx(x)] > 0) * 200, abs(x - px)))
        if abs(goal - px) > 2: t.pad |= 64 if goal < px else 128
        if k % 8 < 4: t.pad |= 256
        if calm: n.wpoke(13, 7)
        t.step(2)
        if any(e[0] >= 0x80 for e in en) and ram(36) >= 3 and any(ram(57 + i) for i in range(0, 32, 4)) and "mid" not in keep: keepit("mid", [start])
        if ram(38) == 0 and sum(0 < e[0] < 0x80 for e in en) >= 3 and any(ram(57 + i) for i in range(0, 32, 4)) and "real" not in keep: keepit("real", [start] + trail)      # 値を入れていない，ふつうの遊びの途中
        if ram(38) >= 3 and any(e[0] == 2 for e in en) and "cutter" not in keep: keepit("cutter", [start])
        if ram(38) == 7 and "max" not in keep: keepit("max", [start])
        if k % 30 == 0: trail.append(t.vals())
for game in range(6):
    trail.clear(); w = play(9000); t.pad = 0
    if w != "over": until(lambda: ram(0), 9000)
    sc = int.from_bytes(n.peek(22, 3).tobytes(), "little") * 10; t.step(20); r = t.st["res"]; print("%d回目 点 %d 強さ %d 星 %d 命中 %s 結果 %s" % (game + 1, sc, ram(38) + 1, ram(36), t.st["acc"], r)); assert r and r["sc"] == sc; keepit("over", [start] + trail); t.step(40)
    if game == 2:      # 強さと星に大きな値を入れて，終わりのほうの画面を見る
        t.tap(160, 220); until(lambda: ram(0) == 0 and t.st["live"], 300); n.wpoke(38, 7); n.wpoke(36, 6); n.wpoke(22, 0x90); n.wpoke(23, 2); trail.clear(); play(3000); t.pad = 0; until(lambda: ram(0), 9000); t.step(20); keepit("over2", [start] + trail); print("大きな値", t.st["res"]); t.step(40)
    t.tap(160, 220); until(lambda: ram(0) == 0 and t.st["live"], 300)
trail.clear(); play(6000, True); t.pad = 0; r = t.vals(); print("撃たれない遊び：強さ", ram(38) + 1, "星", ram(36), t.st["acc"], "点", int.from_bytes(n.peek(22, 3).tobytes(), "little") * 10); keepit("long", [start] + trail)
if not ram(0): until(lambda: ram(0), 9000)
t.step(20); keepit("over3", [start] + trail); t.step(40); t.tap(160, 220)
# 立ち止まって，下の「赤」が当たるかを数える：赤 15 コマ以内と出た所に動かずにいると，やられるか
for _ in range(14):
    until(lambda: ram(0) == 0 and len(t.st["safe"]) == 22 and t.st["live"], 300); t.pad = 0; warned = None
    for k in range(3000):
        t.step(1); s = t.st["safe"][max(0, min(21, round((ram(2) - 6) / 7.4)))]
        if s and s < 16 and warned is None: warned = k; near[1] += 1
        if ram(0): red[1] += 1; red[0] += warned is not None; near[0] += warned is not None; break
        if warned is not None and k - warned > 60: warned = None
    t.step(60); t.tap(160, 220); t.step(random.randrange(5, 40))
print("やられる前に 赤が出ていた", red, "赤が出て，動かずにいて やられた", near); sc = t.st["best"]; n.lib.retro_reset(); t.step(1); t.open(); t.step(90); print("電源を入れ直した後のハイスコア", int.from_bytes(n.peek(31, 3).tobytes(), "little") * 10, "記録", sc); keepit("title2"); t.tap(160, 215); until(lambda: t.st["s"] == "play"); t.step(60); keepit("hi")
print("撮れた", list(keep), "訳し残し", t.miss, "書いた番地", sorted(hex(a) for a in t.wrote)); pickle.dump(keep, open(os.path.join(O, "keep.pkl"), "wb")); t.close()
