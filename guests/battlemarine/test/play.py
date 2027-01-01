"""上下をつないで通しで確かめる：python3 test/play.py [出力フォルダ]．「いま撃てば当たる」が出たときだけ撃ち，本当に当たるか数える．星をためる→カモメ・カニ→ゲームオーバー→結果→題名へハイスコアを返す"""
from desk import *
import random, pickle; random.seed(4)
O = sys.argv[1] if len(sys.argv) > 1 else os.path.join(R, "out"); os.makedirs(O, exist_ok=True); t = Two(); n = t.nes; ram = lambda a: int(n.peek(a)[0]); keep = {}
def until(f, k=1500):
    for i in range(k):
        if t.st and f(): return
        t.step()
    raise RuntimeError("止まった %s" % t.st)
trail = []
def keepit(k, pre=None, tap=None): keep[k] = (t.vals(), n.frame.copy(), dict(t.store), pre, tap)
def danger(px):      # 魚雷・ふんの下に入らない
    for i in range(0, 32, 4):
        f, x, y = ram(0x0A + i), ram(0x0B + i), ram(0x0C + i)
        if f in (3, 11) and 0x40 < y and px - 18 < x < px + 32: return True
        if f == 8 and px - 22 < x < px + 32: return True
        if f in (4, 5) and ram(0x2D + i) in (0, 1, 2) and px - 44 < x < px + 52: return True
    return False
t.step(60); until(lambda: t.st["s"] == "title"); keepit("title"); t.tap(160, 215); until(lambda: t.st["s"] == "play"); start = t.vals(); keepit("ready"); fired = hits = 0; best = 0
def play(limit, shots=True):
    """人のかわり：黄色い帯へ寄り，当たると出たら撃つ"""
    global fired, hits
    want = None
    for k in range(limit):
        if ram(2): return "over"
        px = ram(3); st = t.st; goal = px; t.pad = 0
        if danger(px): goal = min(range(8, 225, 4), key=lambda x: (danger(x), abs(x - px)))
        elif st["z"] and not ram(6): z = min(st["z"], key=lambda z: abs((z[0] + z[1]) / 2 - px) - (60 if z[3] in (9, 10) else 0)); goal = (z[0] + z[1]) // 2
        if abs(goal - px) > 2: t.pad = 64 if goal < px else 128
        h = st["hit"]
        if shots and h and h["t"] is not None and not ram(6) and not ram(0x59) and not danger(px) and not ram(0x6D):
            kc = ram(0x5B); m = ram(0x5D); t.pad |= 256; t.step(2); t.pad = 0; ok = False
            for _ in range(60):
                t.step(1)
                if ram(0x5B) != kc: ok = True
                if ram(2): break
                if not ram(6): t.step(3); ok = ok or ram(0x5B) != kc; break
                px = ram(3)
                if danger(px): goal = min(range(8, 225, 4), key=lambda x: (danger(x), abs(x - px))); t.pad = 64 if goal < px else 128
                else: t.pad = 0
            fired += 1; hits += ok
        t.step(1); types = [ram(0x0A + i) for i in range(0, 32, 4)]
        if ram(0x5D) >= 8 and "mid" not in keep and any(x in (3, 11) for x in types) and t.st["hit"]: keepit("mid", [start])
        if any(x in (9, 10) for x in types) and "crab" not in keep: keepit("crab", [start])
        if any(x in (6, 7) for x in types) and "gull" not in keep: keepit("gull", [start])
        if ram(0x5D) == 15 and "full" not in keep: keepit("full", [start])
        if k % 40 == 0: trail.append(t.vals())
top = 0
for game in range(4):
    trail.clear(); w = play(12000)
    if w != "over": print("続いた"); t.pad = 0; until(lambda: ram(2), 9000)
    sc = int.from_bytes(n.peek(0x66, 3).tobytes(), "little") * 10; good = sc > top; top = max(top, sc); t.step(20)
    if good: keepit("over", [start] + trail)
    r = t.st["res"]; print("%d回目 点 %d 星 %d 撃破 %d 累計：撃った %d 当たった %d 下の結果 %s" % (game + 1, sc, ram(0x5D), ram(0x5B), fired, hits, r)); assert r and r["sc"] == sc, (r, sc); v = t.vals(); until(lambda: t.st["s"] == "title"); t.step(30)
    if good: keepit("result", [start] + trail + [v])
    if top > 5730 and "mid" in keep and "crab" in keep: break
    t.step(random.randrange(60)); t.tap(160, 215); until(lambda: t.st["s"] == "play")
# 星・撃破数・点に大きな値を入れて，カモメとカニ，星いっぱい，ハイスコアの控えを確かめる
t.step(7); t.tap(160, 215) if t.st["s"] == "title" else None; until(lambda: t.st["s"] == "play" and ram(0x6D) == 0, 400)
for k in range(12):
    n.wpoke(0x5B, 13); n.wpoke(0x5D, 14); n.wpoke(0x66, 0x57); n.wpoke(0x67, 3); trail.clear(); w = play(1500)
    if w == "over": t.step(20); keepit("over2", [start] + trail); v = t.vals(); print("大きな値：", t.st["res"], "撃った", fired, "当たった", hits); until(lambda: t.st["s"] == "title"); t.step(30); keepit("result2", [start] + trail + [v])
    if {"crab", "gull", "full", "mid"} <= set(keep) and w == "over": break
    if w == "over": t.tap(160, 215); until(lambda: t.st["s"] == "play" and ram(0x6D) == 0, 400)
if t.st["s"] != "title": until(lambda: ram(2), 9000); until(lambda: t.st["s"] == "title")
print("撮れた", list(keep)); sc = t.st["best"]; n.lib.retro_reset(); t.step(1); t.open(); t.step(90); hi = int.from_bytes(n.peek(0x86, 3).tobytes(), "little") * 10; print("電源を入れ直した後のハイスコア", hi, "記録", sc, [ram(0x80 + i) for i in range(6)]); keepit("title2")
t.tap(160, 215); until(lambda: t.st["s"] == "play"); t.step(150); keepit("hi"); print("訳し残し", t.miss, "書いた番地", sorted(hex(a) for a in t.wrote)); pickle.dump(keep, open(os.path.join(O, "keep.pkl"), "wb")); t.close()
