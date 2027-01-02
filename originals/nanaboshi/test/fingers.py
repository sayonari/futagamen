"""下画面をさわる試験：本物の Chrome で星とボタンをさわり，出てきた書き込みをそのままゲームへ入れて，楽器が入る・抜ける／始まる・やめる ことを確かめる"""
from movie import *
n = NB(); ok = True; A = {v: k for k, v in json.loads(open(R + "/theme/data.js").read().split("var AT = ")[1].rstrip().rstrip(";")).items()}
def touch(pts):
    v = values(n.n); r = shot(OUT + "/_d.png", [{"v": v}] + [{"tap": p} for p in pts]); assert not r["errors"], r["errors"]
    for w in r["writes"]:
        if isinstance(w[0], int): n.n.poke(w[0], w[1])
    return [(A.get(w[0], w[0]), w[1]) for w in r["writes"]]
def check(name, c, d=""): global ok; ok &= bool(c); print("OK" if c else "NG", name, d)
n.n.run(120); w = touch([[160, 197]]); n.n.run(60); check("題名をさわる → 曲えらび", n.rd("io_scene") == 1, w[-1:])
w = touch([[260, 127], [180, 162]]); n.n.run(20); check("むずかしい・はやい を選ぶ", (n.rd("sel_diff"), n.rd("sel_speed")) == (2, 2), (n.rd("sel_diff"), n.rd("sel_speed")))
touch([[160, 205]]); n.n.run(60); check("はじめる → 演奏", n.rd("io_scene") == 2); n.n.run(200)
for i, p in enumerate(STAR): touch([p]); n.n.run(2); check("星%d をさわる → 入る" % (i + 1), n.rd("io_part") == (2 << i) - 1, format(n.rd("io_part"), "07b"))
touch([STAR[1], STAR[4]]); n.n.run(2); check("2つさわる → 2つ抜ける", n.rd("io_part") == 127 & ~18, format(n.rd("io_part"), "07b"))
touch([STAR[6], STAR[6]]); n.n.run(2); check("続けて2回さわる → 元のまま", n.rd("io_part") == 127 & ~18)
check("弾いてともった星の数には入らない", n.rd("io_star") == 0 and n.rd("gauge") == 0)
touch([[311, 9]]); n.n.run(60); check("× を1回では終わらない", n.rd("io_scene") == 2); touch([[311, 9], [290, 13]]); n.n.run(60); check("× を2回 → 曲えらび", n.rd("io_scene") == 1)
print("RESULT", "PASS" if ok else "FAIL"); sys.exit(not ok)
