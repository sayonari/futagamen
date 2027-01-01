"""上下をつないで通しで確かめる：python3 test/play.py [出力フォルダ]
題名→面えらび→指で歩く・押す→もどす→ヒントどおりに最後まで解く→全18面→全面クリアの画面，解けない形の見張り，を本物のゲームで動かす"""
from desk import *
O = sys.argv[1] if len(sys.argv) > 1 else os.path.join(R, "out"); os.makedirs(O, exist_ok=True)
t = Two(); n = t.nes; ram = lambda a: int(n.peek(a)[0]); D = [-10, 10, -1, 1]; keep = {}
cell = lambda c: (6 + c % 10 * 22 + 11, 30 + c // 10 * 22 + 11); bd = lambda: [int(x) for x in n.peek(0x3D5, 80)]
def until(f, k=1500):
    for i in range(k):
        if t.st and f(): return i
        t.step()
    raise RuntimeError("止まった %s" % t.st)
def keepit(name, pre=None, tap=None): keep[name] = (t.vals(), n.frame.copy(), dict(t.store), pre, tap)      # pre＝先に流す値，tap＝押す所（写真のため）
def pick(l): t.tap(8 + l % 6 * 51 + 20, 60 + l // 6 * 49 + 20); until(lambda: ram(0x3C5) == 1 and ram(0x426) == l and not t.st["go"] and not ram(0x427)); t.step(12)
def solve():
    k = 0
    while True:
        until(lambda: t.st["done"] or ram(0x427)); p = t.st["path"]
        if ram(0x427) or not p: break
        b, d = p[0]; at = b - D[d]
        if ram(0x425) != at: t.tap(*cell(at)); until(lambda: ram(0x425) == at and not t.st["q"] and ram(0x3C8) == 0, 900)
        o = bd(); t.tap(*cell(b)); until(lambda: bd() != o); t.step(10); k += 1
        assert k < 120
    return k
t.step(120); assert t.st["mode"] == 0; keepit("title")
pick(0); assert n.peek(0x3D1, 1)[0] == 0; assert sum(1 for x in bd() if x & 4) == 3
# 最短の歩数：はじめは伏せてあり，さわると見え，もう一度で隠れる．選んだ状態は，開き直しても残る
assert t.st["par"] is False; keepit("par_off"); t.tap(270, 62, 6); assert t.st["par"] is True; keepit("par_on"); t.open(); t.step(10); assert t.st["par"] is True; t.tap(270, 62, 6); assert t.st["par"] is False; t.open(); t.step(10); assert t.st["par"] is False; print("最短の出し入れ OK")
# 指で歩く → もどす
s0 = ram(0x3D1); t.tap(*cell(6 * 10 + 5)); until(lambda: ram(0x425) == 65); print("歩いた歩数", ram(0x3D1)); t.tap(270, 115, 20); print("もどした後", ram(0x3D1), "人", ram(0x425)); assert ram(0x3D1) == 1 or ram(0x425) == 64
# はじめから
t.tap(270, 188); until(lambda: ram(0x3D1) == 0 and not t.st["go"]); print("はじめから OK")
for l in range(18):
    if ram(0x426) != l: raise RuntimeError("面が進まない %d" % ram(0x426))
    if l in (0, 6, 13): keepit("lv%d" % (l + 1))
    k = solve(); s = int(n.peek(0x3D1, 1)[0]) + 256 * ram(0x3D2); t.step(4); print("面", l + 1, "押し", k, "歩数", s, "記録", t.st["best"].get(str(l)))
    if l in (0, 17): v = t.vals(); keepit("won%d" % (l + 1), [dict(v, solved=0)])
    if l < 17: until(lambda: ram(0x426) == l + 1 and not ram(0x427), 300); t.step(20)
until(lambda: ram(0x3C5) == 4, 300); t.step(10); keepit("finish"); t.tap(160, 128, 6); assert t.st["par"] is True; keepit("finish_on"); t.tap(160, 128, 6); assert t.st["par"] is False; n.press("start", 6, 60); t.step(20); assert ram(0x3C5) == 0; keepit("title2")
# 解けない形：1面の荷物をすみへ
pick(9); keepit("lv10"); keepit("hint", None, (270, 152)); n.pad = 0
import random; random.seed(3)
for i in range(400):
    if t.st["dead"]: break
    t.pad = 1 << random.choice([4, 5, 6, 7]); t.step(3); t.pad = 0; t.step(9)
print("解けない形を見つけた", t.st["dead"]); keepit("dead"); c = ram(0x4A9); t.tap(270, 115, 30); print("もどせる数", c, "→", ram(0x4A9)); keepit("undo")
t.pad = 8; t.step(4); t.pad = 0; t.step(30); keepit("pause"); print("書いた番地", {hex(k): v for k, v in t.wrote.items()}, "訳し残し", t.miss)
import pickle; pickle.dump(keep, open(os.path.join(O, "keep.pkl"), "wb")); t.close()
