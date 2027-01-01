"""上下をつないで通しで確かめる：python3 test/play.py [出力フォルダ]．題名→3つの強さで1局ずつ（先読みが当たるか，待った）→結果→2人対局"""
from desk import *
import random, pickle; random.seed(5)
O = sys.argv[1] if len(sys.argv) > 1 else os.path.join(R, "out"); os.makedirs(O, exist_ok=True); t = Two(); n = t.nes; ram = lambda a: int(n.peek(a)[0]); keep = {}; tot = [0, 0]
P = lambda c: (7 + (c & 7) * 25 + 12, 7 + (c >> 3) * 25 + 12); col = lambda: [int(x) >> 6 for x in n.peek(0x380, 64)]
def until(f, k=2500):
    for i in range(k):
        if t.st and f(): return
        t.step()
    raise RuntimeError("止まった %s" % t.st)
def keepit(k, pre=None): keep[k] = (t.vals(), n.frame.copy(), dict(t.store), pre)
def game(m, taste, undo=False, smart=True):
    until(lambda: t.st["s"] == "title"); t.step(80); t.tap(160, 80 + m * 34); until(lambda: t.st["ok"] or t.st["turn"] and t.st["s"] == "play" and t.st["hist"]); assert ram(0x21) == m; k = 0; series = []; pred = None
    while t.st["s"] == "play":
        until(lambda: t.st["ok"] or t.st["s"] != "play", 4000)
        if t.st["s"] != "play": break
        if pred: b = col(); want, before = pred; new = [i for i in range(64) if b[i] and not before[i]]; tot[1] += 1; tot[0] += (want in new) if want >= 0 else True; pred = None
        t.step(20); st = t.st
        if not st["ok"] or not st["mv"]: continue
        series.append(dict(t.vals())); mv = st["mv"]; W = [0, 7, 56, 63]; i = max(range(len(mv)), key=lambda i: (mv[i] in W, random.random())) if taste else random.randrange(len(mv)); c = mv[i]; k += 1
        if undo and k == 6: h = len(st["hist"]); b0 = col(); t.tap(265, 161, 40); assert col() != b0 and len(t.st["hist"]) < h; print("待った OK", h, "→", len(t.st["hist"]), "枚数", ram(9), ram(0x3F)); keepit("undo", series[:]); series = series[:-1]; continue
        if m == 1 and k == 9: keepit("mid", series[:]); keepit("c%d" % c, series[:]); keep["mid_tap"] = keep.pop("c%d" % c) + (P(c),)
        b0 = col(); t.tap(*P(c)); assert t.st["sel"] == c, (c, t.st); t.tap(*P(c)); until(lambda: col() != b0, 60); b1 = col(); assert b1[c] == st["turn"], (c, st); 
        if m < 3: pred = (st["rep"][i], b1); [t.step() for _ in range(40) if t.st["ok"]]
    until(lambda: t.st["s"] != "play"); t.step(40); a, w = ram(9), ram(0x3F); print("強さ", m, "結果", t.st["s"], a, w, "手数", len(t.st["hist"]), "記録", t.st["rec"]); keepit("res%d" % m, series); n.pad = 0; return t.st["s"]
t.step(100); until(lambda: t.st["s"] == "title"); t.step(40); keepit("title"); ex = game(0, True, True)
def leave():
    for _ in range(3):
        if t.st["s"] == "title": return
        t.tap(230, 210, 60); t.step(260)
        if t.st["s"] == "play": return True
# 勝つと次の対局が始まるので，リセットの代わりに，もう一局を負けるまで続けず，記録だけ確かめて最初の状態にもどす
s0 = None
def fresh(): n.lib.retro_reset(); t.step(1); t.open(); t.step(150)
for m in (1, 2, 3): fresh(); game(m, m != 2)
print("先読みが当たった", tot); t.tap(230, 210, 60); until(lambda: t.st["s"] == "title"); t.step(60); keepit("title2"); print("訳し残し", t.miss, "書いた番地", sorted(hex(a) for a in t.wrote if a < 0x380 or a > 0x3c0)); pickle.dump(keep, open(os.path.join(O, "keep.pkl"), "wb")); t.close()
