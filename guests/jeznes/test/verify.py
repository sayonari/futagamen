"""上のゲームと下画面をつないで確かめる： python3 guests/jeznes/test/verify.py [ja|en]
  下画面が「いま引くと」に出した答え（左右それぞれの成否・ミスの数・ぬれるマス・かかるコマ）を，引いた瞬間に控え，本物の結果と比べる．レベル1から，球の多い所，2人，ゲームオーバー，もう一度まで"""
import os, random, sys
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(H, "..", "..", "ghostsandgraves", "test")); import two
ns = two.load("jeznes"); t = ns["Two"](lang=sys.argv[1] if len(sys.argv) > 1 else "ja"); n = t.nes; ram = lambda a: int(n.peek(a, 1)[0]); w = lambda a: ram(a) | ram(a + 1) << 8; ng = 0; random.seed(7); same = [0, 0]; same2 = [0, 0]
def ok(c, m):
    global ng; ng += not c; print("OK" if c else "NG", m)
key = lambda b, h=3, k=20: two.key(t, b, h, k)
def until(f, k=1500):
    for _ in range(k):
        if f(): return True
        t.step()
    return False
def draw():      # いまの答えを，1コマ単位で合わせて控えてから引く
    import json, subprocess
    l = [int(x) for x in n.peek(0xAD, 16)]; b = [int(x) for x in n.peek(0x49, 100)]; k = ram(0xBF); s = dict(f=[int(x) & ~16 for x in n.peek(0x300, 704)], b=[b[2 + i * 5:5 + i * 5] for i in range(k)], l=[dict(o=0, n=0, p=0, c=0, v=0, on=False, pd=False, nd=False, first=False)] * 2, t=ram(1))
    v = ram(0x41) & 1; x, y = ram(0x3D), ram(0x3E); x, y = (x + 4, y) if v else (x, y + 4); o = (x >> 3) + (((y >> 3) - 1) << 5); lives, cnt, lv = ram(0xC2), w(0xC4), ram(0xBE)
    e = json.loads(subprocess.run(["node", "-e", 'require("./guests/jeznes/theme/sim.js");const X=JSON.parse(require("fs").readFileSync(0));const r=JZ.test(X[0],X[1],X[2]);if(r)delete r.f;console.log(JSON.stringify(r))'], input=json.dumps([s, o, v]), capture_output=True, text=True).stdout)
    if not e: return None
    t.pad = 1 << 8; t.step(1); t.pad = 0; live = None
    for f in range(900):
        t.step(1)
        if ram(0xBD) == 4: return e, (lives, cnt), "over"
        if f == 12 and t.st["res"] and t.st["res"]["live"]: live = t.st["res"]
        if f > 2 and not ram(0xB4) & 2: until(lambda: ram(0xBD) in (2, 4), 50); break
    got = (lives - ram(0xC2), w(0xC4) - cnt); good = got == (e["hit"], e["add"]); same[0] += good; same[1] += 1
    if not good: print("  違う", lv, "計算", e, "本物", got)
    if live and good: same2[0] += live["add"] == e["add"]; same2[1] += 1
    return e, got, ram(0xBD)
def roam(k, only=False):
    for _ in range(k):
        if ram(0xBD) != 1: return
        if ram(0xC2) < 4: n.wpoke(0xC2, 10)
        t.tap(random.randrange(8, 224), random.randrange(30, 184), 70); 
        if random.random() < .5: key("b", 3, 5)
        if only: until(lambda: ram(0xBD) != 1 or (t.st["res"] and not t.st["res"]["live"] and t.st["res"]["n"] and t.st["res"]["p"] and t.st["res"]["add"] > 12), 150)
        r = t.st["res"]
        if r and not r["live"] and (not only or r["n"] and r["p"]): draw(); until(lambda: ram(0xBD) not in (5, 6), 60); t.step(3)
t.step(200); key("start", 3, 120); ok(ram(0xBD) == 1 and ram(0xBF) == 2, "始まる")
t.tap(184, 107, 100); x, y = ram(0x3D), ram(0x3E); ok(abs(x - (184 - 4 + 12)) <= 8 and not t.st["go"], "さわった所へ動く %d,%d" % (x, y))
k = ram(0x41) & 1; t.tap(275, 164, 12); ok((ram(0x41) & 1) != k, "向きを変えるボタン")
roam(14); ok(True, "レベル1：答え合わせ %d/%d" % tuple(same))
for _ in range(200):
    if ram(0xBD) != 1: break
    n.wpoke(0xC2, 10); roam(1, True)
ok(until(lambda: ram(0xBD) == 2, 400), "レベル1 クリア（ぬった %d%%）" % ram(0xC3)); t.step(30); c = t.st["clear"]; ok(c and c["lv"] == 1 and c["pct"] == ram(0xC3) and c["score"] == w(0xC6), "まとめ %s" % c); key("start", 3, 150); ok(ram(0xBD) == 1 and ram(0xBE) == 2 and ram(0xBF) == 3, "レベル2へ"); roam(6)
def die():
    n.wpoke(0xC2, 1)
    for _ in range(3000):
        t.step(2); r = t.st["res"]
        if ram(0xBD) != 1: break
        if r and not r["live"] and r["hit"]: draw()
        elif not r: t.tap(random.randrange(8, 224), random.randrange(30, 184), 60)
    return until(lambda: ram(0xBD) == 4, 900)
for lv in (6, 13, 19):
    ok(die(), "ゲームオーバー"); t.step(120); o = t.st["over"]; ok(o and o["lv"] == ram(0xBE), "記録 %s 最高 %s" % (o, t.st["best"])); n.wpoke(0xBE, lv - 0); key("start", 3, 150); a = list(same); ok(ram(0xBD) == 1 and ram(0xBF) == min(20, lv + 1) , "レベル%d から もう一度（球 %d）" % (lv, ram(0xBF))); roam(10); print("  答え合わせ %d/%d" % (same[0] - a[0], same[1] - a[1]))
ok(same[0] >= same[1] * .95, "引いた線の答え合わせ 合計 %d/%d" % tuple(same)); print("  のびている間の答え %d/%d" % tuple(same2)); key("start", 3, 30); ok(ram(0xBD) == 7, "休む"); key("start", 3, 30); die(); t.step(60); key("select", 3, 10); key("start", 3, 200); ok(ram(0xBD) == 0, "題名へ"); key("select", 3, 10); key("start", 3, 150); ok(ram(0xC1) == 2, "2人"); a = list(same); roam(6); print("  2人の答え合わせ %d/%d" % (same[0] - a[0], same[1] - a[1]))
print("訳の無い文", t.miss, "書いた番地", t.wrote); t.close(); print("NG %d" % ng); sys.exit(1 if ng else 0)
