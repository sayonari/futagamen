"""指定の面を自動で遊ばせて，数字とコマの並びを残す：python3 test/stage.py 面(1-8) [出力] [下画面 1/0] [種] [難しさ 0-2] [言葉 0/1]"""
from bot import *
st = int(sys.argv[1]); out = sys.argv[2] if len(sys.argv) > 2 else None; b = Bot(int(sys.argv[3]) if len(sys.argv) > 3 else 1, int(sys.argv[4]) if len(sys.argv) > 4 else 1)
n = b.n; b.begin(st, *(int(x) for x in sys.argv[5:7])); shots = []; last = None; hist = []; best = 0
for i in range(4000):
    v = b.step(); 
    if v["mode"] == 2:
        hist.append((v["town"], v["hp"], v["en"], v["chain"], v["lag"], v["tens"]))
        if v["chain"] >= 3 and v["chain"] > best: best = v["chain"]; shots.append(n.frame.copy())
        elif i % 60 == 0 and len(shots) < 40: shots.append(n.frame.copy())
    if v["mode"] in (3, 4) and last == 2: break
    last = v["mode"]
n.run(30); v = desk.values(n)
print(dict(面=st, 終わり={3: "守った", 4: "負け"}.get(v["mode"], v["mode"]), 秒=round(len(hist) * 4 / 60), 町=v["town"], 体力=v["hp"], 連鎖=v["best"], 得点=v["score"], もれ=v["leak"], 評価="CBAS"[v["rank"]], 処理落ち=v["lag"], 札=b.cards, 横並び最大=b.maxline, 横8超え率=round(b.sprover / max(1, b.nplay), 3)))
if out:
    c = 4; shots = shots[:c * 5]
    while len(shots) % c: shots.append(np.zeros_like(shots[0]))
    Image.fromarray(np.vstack([np.hstack(shots[i:i + c]) for i in range(0, len(shots), c)])).resize((256 * c * 3 // 2, len(shots) // c * 360), Image.NEAREST).save(out)
