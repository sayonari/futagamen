"""左回り，固定，ひと休みの3つ，時間ぎれ，連打，音の入切，上のボタンとの同時操作：python3 test/feature.py"""
from desk import *
from netsolve import CW
t = Two(lag=3, lang="en"); n = t.nes; ram = lambda a: int(n.peek(a, 1)[0]); gm = lambda: [int(x) for x in n.peek(0x300, 256)]
def until(s, k=1500):
    for i in range(k):
        if t.st and t.st["s"] == s: return
        t.step()
    raise SystemExit("待っても %s にならない：%s" % (s, t.st))
def cell(k): b = t.st["B"]; return b["x"] + ((k & 15) - 1 - b["i0"] + .5) * b["c"], b["y"] + ((k >> 4) - 1 - b["j0"] + .5) * b["c"]
until("title"); t.step(60); a = ram(0xDE) & 1; t.tap(58, 218, 40); assert ram(0xDE) & 1 != a; t.tap(58, 218, 40); b = ram(0xDD) & 1; t.tap(158, 218, 40); assert ram(0xDD) & 1 != b; t.tap(158, 218, 40); print("効果音と音楽の入切 OK")
t.tap(55, 86, 20); assert t.st["s"] == "title"; print("まだ着いていない面は 始まらない OK"); t.tap(25, 86); until("play"); t.step(12)
m = gm(); k = next(i for i in range(256) if 5 <= m[i] <= 8); [t.tap(*cell(k), 1) for _ in range(7)]; t.step(60); e = m[k]
for _ in range(7): e = CW[e]
assert gm()[k] == e and [v for i, v in enumerate(gm()) if i != k] == [v for i, v in enumerate(m) if i != k]; print("7回の連打で，ちょうど7回 回る（ほかの部品は変わらない）OK")
t.tap(275, 148, 6); t.tap(*cell(k), 20); assert CW[gm()[k]] == e; t.tap(275, 148, 6); print("左回り OK")
t.tap(275, 175, 6); t.tap(*cell(k), 6); t.tap(275, 175, 6); c = gm(); t.tap(*cell(k), 20); assert gm() == c and t.st["lock"] == [str(k)]; t.open(); t.step(12); assert t.st["lock"] == [str(k)]; t.tap(*cell(k), 20); assert gm() == c; print("固定 OK（下画面を開き直しても 残る）")
t.pad = 1 << 8; t.step(3); t.pad = 0; t.step(9); sx = ram(0xE6); t.pad = 1 << 7; t.step(20); t.pad = 0; t.step(12); print("上の画面のボタン OK：カーソル", sx, "→", ram(0xE6))
t.tap(275, 202, 40); until("menu"); t.step(12); t.tap(160, 79, 30); until("play"); c = gm(); t.step(9); assert gm() == c; t.tap(275, 202, 40); until("menu"); t.step(12); t.tap(160, 123, 60); until("play"); assert ram(0xD7) == 0 and ram(0xD4) >= 19; print("つづける，やり直す OK")
n.wpoke(0xD4, 1); until("out", 3000); t.step(60); t.tap(50, 50, 60); until("title"); print("時間ぎれ → 題名 OK"); print("英語の抜け", sorted(t.miss)); t.close()
