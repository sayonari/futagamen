"""表示の試験：本物のゲームと下画面（node で dist の app.js）をつなぎ，0.1 秒ごとに値を渡して読み取りを確かめる．
  python3 games/yoshicookie/test_display.py [--dump 名前]
 (1) 盤面の分析：下画面の「行・列ごとのあと何枚」を，試験側で RAM から計算し直した値と比べる（適当に動かしながら 300 回）
 (2) 種類 0〜4 それぞれで 1 行をそろえて消す（盤面のメモリを書きかえて作る）→ その種類のメーター・消した枚数が増え，下画面の「消した列」が増える
 (3) 盤面を全部同じ種類にして消し切る → ステージが進み，クリアの記録が残る．得点が上画面と合う（最後の上画面を shots/top_名前.png に残す）"""
import json, os, random, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from probe import boot, ROOT, C
import gamelib
import numpy as np
def opt(name, default=None): return sys.argv[sys.argv.index(name) + 1] if name in sys.argv else default
g = gamelib.game("yoshicookie"); pts = gamelib.points(g); rnd = random.Random(1)
node = subprocess.Popen(["node", os.path.join(ROOT, "tools", "harness.js"), g["theme_dist"], "", "1"], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
assert node.stdout.readline().strip() == "ready"
def ask(m):
    node.stdin.write(json.dumps(m) + "\n"); node.stdin.flush(); r = json.loads(node.stdout.readline())
    assert not r["err"], r["err"]; return r
nes = boot("r1med"); dbg = None; v = {}; ok = True
def step(pad=(), n=1):
    global dbg, v
    for _ in range(n):
        nes.hold(*pad); nes.run(1)
        if nes.frames % 6 == 0:
            r = nes.ram; v = gamelib.decode(pts, lambda a, k: r[a:a + k]); dbg = ask({"v": v})["dbg"]
def cell(r, a):
    t = int(r[a]); return (t - 0x10) // 2 if 0x10 <= t <= 0x1B and t % 2 == 0 and r[a + 1] == t + 1 and r[a + 16] == t + 16 else -1
def grid(r):
    """置かれている範囲（$3E4〜$3E7）を画面の並びで返す．画面の行 sr ＝ $200＋sr×32"""
    r0, r1, c0, c1 = int(r[0x3E4]) // 2, int(r[0x3E5]) // 2, int(r[0x3E6]) // 2, int(r[0x3E7]) // 2
    return np.array([[cell(r, 0x200 + sr * 32 + c * 2) for c in range(c0, c1 + 1)] for sr in range(r0, r1 + 1)]), r0, c0
def needs(sub):
    if not (sub >= 0).any(): return [], []
    cnt = [int((sub == i).sum()) for i in range(6)]
    def line(cells):
        best = 99
        for i in range(5):
            if cnt[i] + cnt[5] >= len(cells): best = min(best, len(cells) - int(((cells == i) | (cells == 5)).sum()))
        return best
    return [line(sub[i]) for i in range(sub.shape[0])], [line(sub[:, j]) for j in range(sub.shape[1])]
def set_cell(sr, c, t):                       # 画面の行 sr・列 c のクッキーを種類 t にする
    a = 0x200 + sr * 32 + c * 2; k = 0x10 + 2 * t
    for d, x in ((0, k), (1, k + 1), (16, k + 16), (17, k + 17)): nes.poke(a + d, x)

# (1) 分析の照合
step(n=30); n1 = bad1 = 0
for i in range(300):
    step((rnd.choice(["left", "right", "up", "down", "a", "a"]), rnd.choice(["left", "right", "up", "down"])), 3); step(n=9)
    r = nes.ram; v2 = gamelib.decode(pts, lambda a, k: r[a:a + k]); d = ask({"v": v2})["dbg"]
    if not d["an"] or not d["an"]["n"]: continue
    rows, cols = needs(grid(r)[0]); n1 += 1
    if [x["need"] for x in d["an"]["rows"]] != rows or [x["need"] for x in d["an"]["cols"]] != cols: bad1 += 1
print("(1) 分析の照合", n1, "回  不一致", bad1); ok &= bad1 == 0 and n1 > 100

# (2) 種類ごとに 1 行そろえて消す
import pickle
fresh = pickle.load(open(os.path.join(C, "r1med.st"), "rb"))
for t in range(5):
    nes.load_state(fresh)                    # 種類ごとに開始直後の状態からやり直す
    step(n=60); r = nes.ram; gr, r0, c0 = grid(r); row = int(r[0x3E2]) // 2          # カーソルのある行をそろえる
    for c in range(gr.shape[1]): set_cell(row, c0 + c, t)
    g0 = int(nes.ram[0x441 + 4 * t]); k0 = int(nes.ram[0x442 + 4 * t]); l0 = dbg["sess"]["lines"] if dbg["sess"] else 0; w = gr.shape[1]
    step(n=7); need_seen = dbg["an"]["rows"][row - r0]["need"]
    step(("a", "left"), 4); step(n=90)
    g1 = int(nes.ram[0x441 + 4 * t]); k1 = int(nes.ram[0x442 + 4 * t]); l1 = dbg["sess"]["lines"]
    good = g1 == g0 + 1 and k1 == k0 + w and l1 == l0 + 1 and need_seen == 0
    print("(2) 種類", t, "メーター %d→%d  消した枚数 %d→%d（1 行 %d 枚）  下画面の消した列 %d→%d  そろえた行の「あと」%d" % (g0, g1, k0, k1, w, l0, l1, need_seen), "OK" if good else "NG"); ok &= good

# (3) 全部同じ種類にして消し切る → ステージが進む
nes.load_state(fresh); step(n=120); st0 = int(nes.ram[0x78])
for k in range(12):
    r = nes.ram; gr, r0, c0 = grid(r)
    for rr in range(gr.shape[0]):
        for c in range(gr.shape[1]): set_cell(r0 + rr, c0 + c, 3)
    step(("a", "left"), 4); step(n=150)
    if nes.ram[0x78] != 0xFE and nes.ram[0x78] > st0: break
for _ in range(40):
    if nes.ram[0x78] != 0xFE and 0 < nes.ram[0x78] < 99: break
    step(("start",), 3); step(n=30)
step(n=60)
res = ask({"v": v, "store": True}); st = json.loads(res["store"]["yoshicookie_ds"])
digits = "".join(str(int(x) - 0xD0) for x in nes.ram[0x3C9:0x3D0])
good = int(nes.ram[0x78]) == st0 + 1 and st["rd"].get("1") == st0 and st["stages"] >= 1 and st["best"]["score"] == int(digits)
print("(3) ステージ %d→%d  記録 %s  クリア数 %d  得点（RAM の数字）%s ＝ 下画面のベスト %d" % (st0, nes.ram[0x78], st["rd"], st["stages"], digits, st["best"]["score"]), "OK" if good else "NG"); ok &= good
# (4) これから来る行・列：何もしないで待ち，盤面が 1 行／1 列ふえた時に，ふえた行・列が直前の「上から来る行」「右から来る列」と同じかを見る
for state in ("r1med", "r3med", "r5hi"):
    nes.load_state(pickle.load(open(os.path.join(C, state + ".st"), "rb"))); step(n=30)
    prev = None; nr = nc = okr = okc = 0
    for i in range(1500):
        step(n=6); r = nes.ram; gr, r0, c0 = grid(r); cur = (gr.shape, dbg["an"]["inRow"], dbg["an"]["inCol"], gr.copy())
        if prev is not None and gr.size and prev[3].size:
            if gr.shape[0] == prev[0][0] + 1 and gr.shape[1] == prev[0][1]:
                nr += 1; okr += list(gr[0]) == prev[1]
                if list(gr[0]) != prev[1] and nr - okr <= 2: print("    行のちがい", list(gr[0]), prev[1])
            if gr.shape[1] == prev[0][1] + 1 and gr.shape[0] == prev[0][0]:
                nc += 1; col = list(gr[:, -1]); okc += col == prev[2][-len(col):] or col == prev[2][:len(col)]
                if not (col == prev[2][-len(col):] or col == prev[2][:len(col)]) and nc - okc <= 2: print("    列のちがい", col, prev[2])
        prev = cur
        if nes.ram[0x78] == 0xFE or nr + nc >= 6: break
    good = nr + nc > 0 and okr == nr and okc == nc
    print("(4)", state, "行がふえた", nr, "回（予告と一致", okr, "）  列がふえた", nc, "回（予告と一致", okc, "）", "OK" if good else "NG"); ok &= good
name = opt("--dump", "test"); os.makedirs(os.path.join(C, "shots"), exist_ok=True); nes.screenshot(os.path.join(C, "shots", "top_%s.png" % name), 2)
if "--dump" in sys.argv: json.dump({"v": v, "store": {k: json.loads(x) for k, x in res["store"].items()}}, open(os.path.join(C, name + ".json"), "w"), separators=(",", ":"))
print("全部一致" if ok else "不一致あり"); node.kill(); sys.exit(0 if ok else 1)
