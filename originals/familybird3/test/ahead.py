"""下画面の「この先」が当たっているか：node で下画面を動かし，先読みした関門と，あとで本当に作られた地形を列ごとに比べる"""
import subprocess
from desk import *
stage = int(sys.argv[1]) if len(sys.argv) > 1 else 2; easy = int(sys.argv[2]) if len(sys.argv) > 2 else 0; f = FB(); f.n.run(100); f.goto(stage, easy)
js = open(ROOT + "/tools/harness.js", encoding="utf-8").read(); old = "(k in t ? t[k] : () => {})"; assert old in js      # 描画の空振りの相手を，グラデーションと変換行列にも答えるものへ
hp = theme_dir() + "/_harness.js"; open(hp, "w", encoding="utf-8").write(js.replace(old, "(k in t ? t[k] : () => ({ a: 1, addColorStop: () => {} }))"))
h = subprocess.Popen(["node", hp, theme_dir()], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True); h.stdout.readline(); truth, guess = {}, {}
for k in range(1500):
    f.step(menu=False)
    if f.rd("game_state") != PLAY: break
    f.w("hearts", 3)      # この検査だけ，落ちないように
    if k % 60: continue
    v = values(f.n); h.stdin.write(json.dumps({"v": v}) + "\n"); h.stdin.flush(); r = json.loads(h.stdout.readline()); assert not r["err"], r["err"]; c0 = v["cam"] >> 3
    for i, (t, b, kind) in enumerate(r["dbg"]["ahead"]):
        c = c0 + i
        if c < v["gcol"] and c > v["gcol"] - 40: truth[c] = (v["rt"][c & 63], v["rb"][c & 63])
        elif kind != 3 and c >= v["gcol"]: guess.setdefault(c, []).append((t, b))
h.kill(); n = ng = 0
for c, gs in guess.items():
    if c in truth:
        for g in gs: n += 1; ng += g != truth[c]
print("面", stage, "やさしい", easy, "先読みした列（のべ）", n, "食い違い", ng); assert n > 300 and ng == 0
