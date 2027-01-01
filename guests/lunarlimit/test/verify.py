"""上のゲームと下画面をつないで確かめる： python3 guests/lunarlimit/test/verify.py [ja|en]
  1 敵と弾の動きの見積もり（敵 1 ドット，弾は横・縦とも 0，0.5，1，1.5 ドット／コマのどれか）を，30 コマ後の本物の位置と比べる　2 「よける向き」に従う自動操縦と，動かない場合で，続いた時間を比べる
  3 道具のボタン，ゲームオーバーと記録，もう一度"""
import json, math, os, sys
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(H, "..", "..", "ghostsandgraves", "test")); import two
ns = two.load("lunarlimit"); t = ns["Two"](lang=sys.argv[1] if len(sys.argv) > 1 else "ja"); n = t.nes; ram = lambda a: int(n.peek(a, 1)[0]); ng = 0; key = lambda b, h=3, k=20: two.key(t, b, h, k)
def ok(c, m):
    global ng; ng += not c; print("OK" if c else "NG", m)
D = ["", "up", "up+right", "right", "down+right", "down", "down+left", "left", "up+left"]; pad = lambda b: sum(1 << two.BTN[x] for x in b.split("+") if x)
def game(follow, cap=20000):
    """1回遊んで，続いたコマ数と点を返す．撃つ向きは回し続ける"""
    f = 0
    while ram(0x60D) == 0 and f < cap:
        y = t.st["way"]; d = 0
        if follow and y and y[0] < 48: d = max(range(9), key=lambda i: y[i])
        t.pad = pad(D[d]) | pad("a"); t.step(3); f += 3
        if follow and ram(0x606): t.tap(267, 144, 3)
    t.pad = 0; t.step(6); return f, t.st["res"]
t.step(150); err = []; eb = []
key("start", 3, 130); ok(ram(0x60D) == 0, "始まる")
for _ in range(60):      # 見積もり
    n.poke(0x60A, 5); a = [int(x) for x in n.peek(0x402, 0x92)]; k = a[0]; t.pad = pad("a"); f0 = ram(0x5FB); t.step(4 - f0 % 4 if f0 % 4 else 4); a = [int(x) for x in n.peek(0x402, 0x92)]; k = a[0]; t.step(24); b = [int(x) for x in n.peek(0x402, 0x92)]
    for i in range(min(k, b[0])):
        if a[97 + i] == b[97 + i]: v = a[97 + i] / 256 * 2 * math.pi; eb.append(math.hypot(a[1 + i] + round(math.cos(v) * 3) / 2 * 24 - b[1 + i], a[49 + i] + round(math.sin(v) * 3) / 2 * 24 - b[49 + i]))
eb.sort(); ok(len(eb) > 20 and eb[int(len(eb) * .8)] < 1, "弾の 24 コマ後のずれ：真ん中 %.1f，8割 %.1f ドット（%d 個）" % (eb[len(eb) // 2], eb[int(len(eb) * .8)], len(eb))); t.pad = 0
n.poke(0x60A, 1); game(False); R = {True: [], False: []}
for i in range(12):
    t.step(60 + i * 17); key("start", 3, 1); f, r = game(i % 2 == 0); R[i % 2 == 0].append((f, r and r["score"]))
print("  よける向きに従う（コマ，点）", R[True]); print("  動かない", R[False]); m = lambda x: sorted(a for a, _ in x)[len(x) // 2]; ok(m(R[True]) > 1.5 * m(R[False]), "続いた時間の真ん中 %.0f 対 %.0f コマ" % (m(R[True]), m(R[False])))
ok(ram(0x60D) >= 2 and t.st["res"] and len(t.st["best"]) == 5, "ゲームオーバーの記録 %s" % t.st["best"]); key("start", 3, 140)
n.poke(0x60B, 100); n.poke(0x606, 14); t.step(12); t.tap(267, 144, 12); ok(ram(0x606) == 0 and ram(0x609) > 0, "道具のボタン（ボム）"); t.step(60); n.poke(0x60B, 100); n.poke(0x606, 13); t.step(12); t.tap(267, 144, 12); ok(ram(0x608) > 200, "道具のボタン（シールド）")
# 64 波まで進むと，波の番号は 32 に戻る．下画面は続けて数える
n.poke(0x60A, 9); n.poke(0x5FA, 62); t.step(9)
for _ in range(4000):
    n.poke(0x60A, 9); n.poke(0x4AC, 0) if ram(0x4AC) > 4 else None; t.step(3)
    if ram(0x5FA) in range(32, 40): break
t.step(9); ok(t.st["wv"] >= 64, "波の数え方 本物 %d → 表示 %d" % (ram(0x5FA), t.st["wv"]))
print("訳の無い文", t.miss, "書いた番地", t.wrote); t.close(); print("NG %d" % ng); sys.exit(1 if ng else 0)
