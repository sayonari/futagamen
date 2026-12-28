"""ホールドの通し試験（テトリス側）：本物のゲーム（Mesen）と本物の下画面プログラム（node で dist の app.js）をつないで自動で遊ばせる．
  python3 games/tetris2bombliss/test_hold.py [ブロック数=150] [乱数の種=1] [ホールドの確率=0.5] [--anytime] [--late] [--noguard] [--steer] [--state ta2|tb|tc] [--dump 名前] [--over] [--trace]
・6 コマ（約 0.1 秒）ごとに RAM の値を下画面へ渡す．下画面が出した書き込みは 0〜4 コマ遅らせ，1 バイトずつ 0〜2 コマあけて入れる
・ブロックが置かれる（盤面のマスが増える）たびに検算：
   (1) 増えた 4 マスが「その時の種類・向き・位置」の形どおり（書きかえ途中の変な形で置かれていない），横位置が 8 ドットの倍数
   (2) 種類が出現時と違っていたら，それは「本当のホールドの中身」のはず（最初の 1 回は下画面が選んだ種類なので何でもよい）
   (3) 次が出た時点で，下画面のホールド表示＝本当の中身，そろったまま残った段が無い，マス数＝4×置いた数−10×消したライン（A タイプ）
--late は下を押して落としている最中，着地の 0〜10 段手前でタッチし，書き込みが入りきるまで下を押し続ける
--noguard は下画面の「着地寸前／上が詰まっている」の断りを外す"""
import json, os, random, re, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from probe import boot, montage, ROOT, C
import gamelib
import numpy as np

def opt(name, default=None): return sys.argv[sys.argv.index(name) + 1] if name in sys.argv else default
args = [a for a in sys.argv[1:] if not a.startswith("--") and a not in (opt("--state"), opt("--dump"))]
N = int(args[0]) if len(args) > 0 else 150
SEED = int(args[1]) if len(args) > 1 else 1
PH = float(args[2]) if len(args) > 2 else 0.5
ANY = "--anytime" in sys.argv; LATE = "--late" in sys.argv; TRACE = "--trace" in sys.argv
rnd = random.Random(SEED)
g = gamelib.game("tetris2bombliss"); pts = gamelib.points(g)
js = open(os.path.join(g["dir"], "theme", "app.js")).read()
SHAPE = json.loads("[" + re.search(r"var SHAPE = \[(.*?)\];", js, re.S).group(1) + "]")
E_ = 0x10

node = subprocess.Popen(["node", os.path.join(ROOT, "tools", "harness.js"), g["theme_dist"], "?noguard=1" if "--noguard" in sys.argv else "", str(SEED)], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
assert node.stdout.readline().strip() == "ready"
def ask(m):
    node.stdin.write(json.dumps(m) + "\n"); node.stdin.flush(); r = json.loads(node.stdout.readline())
    if r["err"]: print("JS ERR", r["err"]); sys.exit(1)
    return r

STATE = opt("--state", "ta2")
nes = boot(STATE)
queue = []; dbg = None; log = []; lastv = {}
taps = 0; holds_done = 0; refused = {}; bad = 0; leftover = 0; late = [0]; nlock = 0; hold_ng = 0; odd = 0; misal = 0; topped = False
midway = [0]; spawned = -1; true_hold = -1; last_cnt = [-1]; ncells = [0]

def field(r): return r[0x320:0x3FC].reshape(22, 10)
def cxy(r): return ((int(r[0xBB]) - 0x48) >> 3) - 1, ((int(r[0xBD]) - 7) >> 3) - 1
def lines(r): return int(r[0xF9]) + int(r[0xFA]) * 256
def valid(f, t, rot, cx, cy):
    for dy, dx in SHAPE[t][rot & 3]:
        r, c = cy + dy, cx + dx
        if c < 0 or c > 9 or r > 21 or (r >= 0 and f[r, c] != E_): return False
    return True

def on_lock(rb, r):
    global bad, nlock, true_hold, odd, misal, topped
    nlock += 1
    fb, fa = field(rb), field(r)
    added = sorted((int(a), int(b)) for a, b in zip(*np.nonzero((fb == E_) & (fa != E_))))
    t, rot = int(rb[0xB7]), int(rb[0xB9]); cx, cy = cxy(rb)
    exp = sorted((cy + dy, cx + dx) for dy, dx in SHAPE[t][rot & 3]) if t < 7 else []
    if added != [e for e in exp if e[0] >= 0]:
        if any(e[0] < 1 for e in exp): topped = True; nlock -= 1; return       # 出現位置で置かれた＝ゲームオーバー（このあと盤面が下から埋められる）
        if STATE == "tc" and len(added) != 4: nlock -= 1; return                # C タイプのせり上がり（盤面が 1 段ずれる）は置いた数に入れない
        # 種類の番地を書く前に置かれた場合，形はもう入れ替え後のもの．増えたマスの形から種類を決め直す
        norm = lambda cs: sorted((a - min(x[0] for x in cs), b - min(x[1] for x in cs)) for a, b in cs)
        m = [tt for tt in range(7) for rr in range(4) if len(added) == 4 and norm(added) == norm(SHAPE[tt][rr])]
        if m: t = m[0]; midway[0] += 1
        else: odd += 1; print("形が合わない", nlock, "増えたマス", added, "期待", exp, "種類", t, "向き", rot, "ptr %02X%02X" % (rb[0xC1], rb[0xBF]))
    if (int(rb[0xBB]) - 0x48) & 7: misal += 1; print("横位置が半端なまま置かれた", nlock, "%02X" % rb[0xBB])
    if t != spawned:
        if true_hold >= 0 and t != true_hold: bad += 1; print("NG 置いた", nlock, "種類", t, "出現時", spawned, "本当のホールド", true_hold)
        true_hold = spawned

def step(pad=()):
    global dbg, spawned, true_hold, topped
    for q in [q for q in queue if q[0] <= nes.frames]:
        nes.poke(q[1], q[2]); queue.remove(q)
        if not nes.ram[0xB1] & 0x80: late[0] += 1
        if TRACE: print("  f%d 書く %04X=%02X  (b1 %02X 種類 %d cnt %d y %02X)" % (nes.frames, q[1], q[2], nes.ram[0xB1], nes.ram[0xB7], nes.ram[0x30A], nes.ram[0xBD]))
    rb = nes.ram
    nes.hold(*pad); nes.run(1)
    r = nes.ram; n = int((field(r) != E_).sum())
    if 0 < n - ncells[0] <= 4 and not topped: on_lock(rb, r)       # ブロックが置かれた（ライン消去・ゲームオーバーの埋め立て・せり上がりとはマスの増え方で区別）
    if n == 220: topped = True
    ncells[0] = n
    if int(r[0x30A]) != last_cnt[0] and r[0xB1] & 0x80:
        last_cnt[0] = int(r[0x30A]); spawned = int(r[0xB7])
        if topped: topped = False; true_hold = -1          # やり直し
    if nes.frames % 6 == 0:
        v = gamelib.decode(pts, lambda a, k: r[a:a + k])
        old = dbg; res = ask({"v": v}); dbg = res["dbg"]; push(res["w"])
        if TRACE and old and (old["hold"], old["pend"], old["used"]) != (dbg["hold"], dbg["pend"], dbg["used"]): print("  f%d 下画面 hold %s pend %s used %s %s" % (nes.frames, dbg["hold"], dbg["pend"], dbg["used"], dbg["msg"]))
        lastv.clear(); lastv.update(v)
    return r

def push(w):
    t = nes.frames + rnd.randint(0, 4)
    for a, v in w:
        queue.append((t, a, v)); t += rnd.randint(0, 2)

def tap():
    global taps, holds_done, dbg
    taps += 1
    res = ask({"tap": [160, 100]}); push(res["w"]); dbg = res["dbg"]
    if TRACE: print("  f%d タッチ → hold %s  書き込み %s  %s" % (nes.frames, res["dbg"]["hold"], res["w"], res["dbg"]["msg"]))
    if res["w"]: holds_done += 1; log.append(" ".join("%04X=%02X" % (a, v) for a, v in res["w"]))
    else: refused[res["dbg"]["msg"]] = refused.get(res["dbg"]["msg"], 0) + 1

def plan(r):
    f = field(r); t = int(r[0xB7]); best = None
    if t > 6: return None
    for rot in range(4):
        for cx in range(-2, 11):
            if not valid(f, t, rot, cx, 1): continue
            cy = 1
            while valid(f, t, rot, cx, cy + 1): cy += 1
            g2 = f.copy()
            for dy, dx in SHAPE[t][rot]:
                if cy + dy >= 0: g2[cy + dy, cx + dx] = 1
            full = (g2 != E_).all(axis=1); nfull = int(full.sum())
            g2 = g2[~full]; filled = g2 != E_
            hts = [g2.shape[0] - int(np.argmax(filled[:, c])) if filled[:, c].any() else 0 for c in range(10)]
            holes = sum(int((~filled[g2.shape[0] - hts[c]:, c]).sum()) for c in range(10))
            bump = sum(abs(hts[c] - hts[c + 1]) for c in range(9))
            sc = -0.5 * sum(hts) - 7 * holes - 1.8 * bump + 8 * nfull - 3 * max(hts) + rnd.random()
            if best is None or sc > best[0]: best = (sc, rot, cx)
    return best

placed = 0; over = False; A_TYPE = STATE.startswith("ta"); base_lock = 0; base_cells = int((field(nes.ram) != E_).sum())
while placed < N and not over:
    for i in range(3000):                      # ブロックが出るのを待つ（ゲームオーバーの画面は A で「やり直す」）
        r = step(("a",) if topped and i % 60 < 3 else ())
        if r[0xB1] == 0x80 and not queue and not topped: break
    else: over = True; break
    for _ in range(8): r = step()
    f = field(r); full = int((f != E_).all(axis=1).sum())
    if full and (f[0] == E_).all(): leftover += 1; print("消し残し", placed, full)      # いちばん上の段まで埋まっているのはゲームオーバーの埋め立て
    if dbg and not dbg["pend"] and not queue and dbg["hold"] != true_hold:
        hold_ng += 1; print("NG ホールド表示", placed, "下画面", dbg["hold"], "本当", true_hold); true_hold = dbg["hold"]
    want_hold = rnd.random() < PH
    tap_at = rnd.randint(0, 200) if ANY else rnd.randint(0, 16)
    late_d = rnd.randint(0, 10)
    t0 = nes.frames; target = None; tapped = False; c0 = int(r[0x30A]); n0 = ncells[0]
    for _ in range(4000):
        r = nes.ram
        if int(r[0x30A]) != c0 or ncells[0] != n0 or topped: break
        if want_hold and not tapped and not LATE and nes.frames - t0 >= tap_at: tap(); tapped = True; target = None
        busy = bool(queue) or (dbg and dbg["pend"] and "--steer" not in sys.argv)
        if LATE and queue: step(("down",)); target = None; continue
        if want_hold and not tapped and not LATE or busy: step(); target = None; continue
        t, rot = int(r[0xB7]), int(r[0xB9]) & 3; cx, cy = cxy(r)
        if r[0xB1] & 0x7F: step(); continue                       # 横すべり・回転の途中
        if target is None or target[3] != t: target = plan(r); target = target and target + (t,)
        if target is None: step(("down",)); continue
        if rot != target[1]: step(("a",)); step(); continue
        if cx != target[2]: step(("left",) if cx > target[2] else ("right",)); step(); continue
        if LATE and want_hold and not tapped:
            f = field(r); d = 0
            while valid(f, t, rot, cx, cy + d + 1): d += 1
            if d <= late_d: tap(); tapped = True
        step(("down",))
    placed += 1
if "--over" in sys.argv:
    for _ in range(30000):
        step(("down",))
        if topped: break
for _ in range(90): step()
r = nes.ram
print("置いた数", nlock, "ライン", lines(r), "得点", int(r[0xF6]) + int(r[0xF7]) * 256 + int(r[0xF8]) * 65536, "レベル", int(r[0xA7]))
print("タッチ", taps, "ホールド成立", holds_done, "断られた", refused, "検算の失敗", bad, "ホールド表示のずれ", hold_ng, "形が合わない", odd, "書きかえ途中で置かれた（形は正しい）", midway[0], "横位置が半端", misal, "消し残し", leftover, "／着地後〜次が出る前に入った書き込み", late[0], "バイト")
print("下画面の集計", json.dumps(dbg["sess"], ensure_ascii=False))
print("書き込みの例:", log[:3])
if "--dump" in sys.argv:
    st = ask({"v": lastv, "store": True})["store"]
    json.dump({"v": lastv, "store": {k: json.loads(x) for k, x in st.items()}}, open(os.path.join(C, opt("--dump") + ".json"), "w"), separators=(",", ":")); print("値の記録", opt("--dump"))
node.kill()
sys.exit(1 if bad or leftover or hold_ng or odd else 0)
