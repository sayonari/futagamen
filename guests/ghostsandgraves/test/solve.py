"""指の操作だけで，10面以上を続けて解く：python3 test/solve.py [面の数] [始めの問題番号] [遅れのコマ数]"""
from desk import *
N = int((sys.argv + ["12"])[1]) if len(sys.argv) > 1 else 12; S0 = int(sys.argv[2]) if len(sys.argv) > 2 else 0; LAG = int(sys.argv[3]) if len(sys.argv) > 3 else 1
t = Two(lag=LAG); n = t.nes; ram = lambda a: int(n.peek(a, 1)[0])
def until(f, k=600):
    for i in range(k):
        if f(): return i
        t.step()
    raise SystemExit("待っても変わらない scr=%d st=%s" % (ram(0x7B), t.st))
until(lambda: ram(0x7B) == 4); t.step(30); t.tap(160, 120, 30); assert ram(0x7B) == 6, "遊び方へ"
while ram(0x7B) == 6: t.tap(230, 199, 40)
assert ram(0x7B) == 5, "地図へ"; t.step(10)
if S0: n.wpoke(0x6000, S0 // 28); n.wpoke(0x6001, S0 % 28); t.open(); t.step(20)
def grave(i): return 36 + (i % 7) * 41.3, 62 + (i // 7) * 40
def cell(k): b = t.st["B"]; return b["x"] + (k % b["w"] + .5) * b["c"], b["y"] + (k // b["w"] + .5) * b["c"]
def tool(i): t.tap(50, 93 + i * 23, 3)
ok = 0
for q in range(N):
    p = ram(0x6000) * 28 + ram(0x6001); t.tap(*grave(p % 28)); until(lambda: ram(0x7B) == 3 and ram(0x7A) == 3); t.step(8)
    w, h, ty = ram(0x37), ram(0x36), ram(0x31); ans = list(n.peek(0x600, w * h)); f0 = t.f; other = n.ram.copy(); mode = q % 3
    if ty != 2 and mode == 0:      # 順番に：空き→掘る→幽霊．同じマスを間をあけずに2回さわる
        tool(0)
        for k in [k for k, v in enumerate(ans) if v == 1]: t.tap(*cell(k), 3); t.tap(*cell(k), 3)
    elif ty != 2 and mode == 1:      # 分かる所を掘ってから，幽霊を置く
        t.tap(50, 164, 120); g1 = list(n.peek(0x66E, w * h)); assert all(ans[k] != 1 for k in range(w * h) if g1[k] == 7), "幽霊のいる所を掘った"; tool(2)
        for k in [k for k, v in enumerate(ans) if v == 1]: t.tap(*cell(k), 1)
    else:      # 幽霊を直接．途中で下画面を閉じて開き直す
        if ty != 2: tool(2)
        gs = [k for k, v in enumerate(ans) if v == 1]
        for i, k in enumerate(gs):
            if i == len(gs) // 2: until(lambda: not t.st["order"]); t.step(6); b0 = list(n.peek(0x66E, w * h)); t.open(); t.step(8); assert list(n.peek(0x66E, w * h)) == b0, "開き直したら盤が変わった"; ty != 2 and tool(2)
            t.tap(*cell(k), 2)
    until(lambda: ram(0x7B) == 2); assert ram(0x5D) == 1; ok += 1; print("第%d問 %dx%d 種類%d やり方%d 幽霊%d体 %.1f秒" % (p + 1, w, h, ty, mode, ans.count(1), (t.f - f0) / 60), flush=True)
    t.step(75); assert ram(0x7B) == 2; t.tap(160, 200, 20); until(lambda: ram(0x7B) == 5 and ram(0x7A) == 5); t.step(8); p2 = ram(0x6000) * 28 + ram(0x6001); assert p2 == p + 1, (p, p2)
allow = {0x60, 0x61, 0x0A, 0x6000, 0x6001, 0x7A}; assert set(t.wrote) <= allow, t.wrote; print("解いた数", ok, "／ 書いた番地", sorted("%04X" % a for a in t.wrote), "ボタン", t.presses, "回"); t.close()
