"""なぞって掘る，仮置きともどす，点検，矢印，解いた問題へもどる，時間ぎれ，上のボタンとの同時操作：python3 test/feature.py"""
from desk import *
t = Two(lag=2, lang="en"); n = t.nes; ram = lambda a: int(n.peek(a, 1)[0]); bd = lambda: [int(x) for x in n.peek(0x66E, ram(0x37) * ram(0x36))]
def until(f, k=900):
    for i in range(k):
        if f(): return
        t.step()
    raise SystemExit("待っても変わらない scr=%d %s" % (ram(0x7B), t.st))
cell = lambda k: (t.st["B"]["x"] + (k % t.st["B"]["w"] + .5) * t.st["B"]["c"], t.st["B"]["y"] + (k // t.st["B"]["w"] + .5) * t.st["B"]["c"])
grave = lambda i: (36 + (i % 7) * 41.3, 62 + (i // 7) * 40)
def solve():
    a = list(n.peek(0x600, ram(0x37) * ram(0x36))); t.tap(50, 139, 3)
    for k, v in enumerate(a):
        if v == 1: t.tap(*cell(k), 2)
until(lambda: ram(0x7B) == 4); t.step(20); t.tap(1, 1, 30)
while ram(0x7B) == 6: t.tap(230, 199, 40)
n.wpoke(0x6000, 3); n.wpoke(0x6001, 9); t.step(10); s0 = list(n.peek(0x6000, 64)); t.tap(*grave(9)); until(lambda: ram(0x7B) == 3 and ram(0x7A) == 3); t.step(9)
w, h = ram(0x37), ram(0x36); b = bd(); t.tap(50, 116, 3); row = max(range(h), key=lambda y: b[y * w:y * w + w].count(0)); t.drag([cell(row * w + i) for i in range(w)]); t.step(150); c = bd(); assert all(c[k] == (7 if k // w == row and b[k] == 0 else b[k]) for k in range(w * h)), c; print("なぞって掘る OK")
t.tap(50, 188, 12); e = [k for k in range(w * h) if c[k] == 0][:4]; t.tap(50, 139, 3)
for k in e: t.tap(*cell(k), 6)
t.step(30); assert all(bd()[k] == 1 for k in e); t.tap(28, 188, 60); assert bd() == c, "仮置きがもどらない"; print("仮置きともどす OK")
g = b.index(2); t.tap(*cell(g), 20); assert bd()[g] == 3; [t.tap(*cell(g), 1) for _ in range(4)]; t.step(60); assert bd()[g] == 2, bd()[g]; print("お墓の矢印 OK（速く4回でも1回ずつ）")
a = [int(x) for x in n.peek(0x600, w * h)]; wrong = [k for k in range(w * h) if bd()[k] == 0 and a[k] == 0][0]; t.tap(*cell(wrong), 20); t.tap(28, 210, 6); print("点検：", t.st["note"]); assert "ちがう" in t.st["note"]; t.tap(*cell(wrong), 10)
t.pad = 1 << 7 | 1 << 8; t.step(40); t.pad = 0; t.step(10); print("上の画面のボタンも効く：カーソル", ram(0x60), ram(0x61))
t.tap(78, 210, 10); assert ram(0x7B) == 3; t.tap(78, 210, 30); assert ram(0x7B) == 5, "地図へ"; print("地図へもどる OK")
# 解いた問題（世界2の第3問）へもどって解き，記録がもとの先頭へもどること
t.step(10); t.tap(37, 19, 5); t.tap(37, 19, 5); t.tap(*grave(2)); until(lambda: ram(0x7B) == 3 and ram(0x7A) == 3); assert (ram(0x6000), ram(0x6001)) == (1, 2), (ram(0x6000), ram(0x6001)); t.step(9); t.open(); t.step(9); solve(); until(lambda: ram(0x7B) == 2); t.step(80); t.tap(100, 100, 30); until(lambda: ram(0x7B) == 5); t.step(20); assert (ram(0x6000), ram(0x6001)) == (3, 9), (ram(0x6000), ram(0x6001)); assert list(n.peek(0x6000, 64)) == s0; print("解いた問題へもどっても，記録は守られる OK（途中で下画面を開き直しても）")
t.tap(*grave(12)); t.step(30); assert ram(0x7B) == 5, "まだ解いていない問題が始まった"; print("先の問題は 始まらない OK")
# 時間と競争：放っておくと時間ぎれ → もう一度
n.wpoke(0x6000, 0); n.wpoke(0x6001, 27); t.step(10); t.tap(*grave(27)); until(lambda: ram(0x7B) == 3 and ram(0x7A) == 3); t.step(5); assert ram(0x31) == 4; until(lambda: ram(0x7B) == 2, 60 * 400); assert ram(0x5D) == 0; t.step(80); t.tap(5, 5, 30); until(lambda: ram(0x7B) == 5); t.step(20); assert ram(0x6001) == 27; print("時間ぎれのあとも もう一度できる OK")
t.tap(50, 225, 30); assert ram(0x7B) == 6; print("遊び方 OK"); print("英語の抜け：", sorted(t.miss)); print("書いた番地", sorted("%04X" % a for a in t.wrote)); t.close()
