"""ホールドの通し試験：本物のゲーム（Mesen）と本物の下画面プログラム（node で dist の app.js）をつないで自動で遊ばせる．
  python3 games/tetris/test_hold.py [ブロック数=150] [乱数の種=1] [ホールドの確率=0.5] [--anytime] [--shots] [--dump 名前] [--die] [--steer]
・6 コマ（約 0.1 秒）ごとに RAM の値を下画面へ渡す（実機と同じ間隔）
・下画面が出した書き込みは，0〜4 コマ遅らせ，1 バイトずつ 0〜2 コマあけて入れる（同じコマに入らない場合の再現）
・置くたびに検算：盤面のマス数＝4×置いた数−10×消したライン，種類ごとに「ゲームが出した数＝置いた数＋落下中＋ホールド中」
--dump は下画面へ渡した値の変化を .cache/tetris/名前.json に残す（tools/shot.py にそのまま流せる形．実プレイの値で画面を撮るため）
--late は下を押して落としている最中，着地の 0〜12 段手前でタッチし，書き込みが入りきるまで下を押し続ける（置かれる瞬間との入れ違いをねらう）
--noguard は下画面の「着地寸前は断る」を外す（入れ違いが起きたときの後始末を確かめる．盤面が壊れるのは承知）
--anytime はタッチする時機を選ばない（置かれる直前も含む）．既定は出た直後〜落下中にタッチ．"""
import json, os, random, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from probe import boot, montage, ROOT, C
import gamelib
import numpy as np

args = [a for a in sys.argv[1:] if not a.startswith("--")]
N = int(args[0]) if len(args) > 0 else 150
SEED = int(args[1]) if len(args) > 1 else 1
PH = float(args[2]) if len(args) > 2 else 0.5
ANY = "--anytime" in sys.argv; LATE = "--late" in sys.argv; TRACE = "--trace" in sys.argv; SHOTS = "--shots" in sys.argv
rnd = random.Random(SEED)
g = gamelib.game("tetris"); pts = gamelib.points(g)
TYPE = [0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 3, 4, 4, 5, 5, 5, 5, 6, 6]
ORI = [[0, 1, 2, 3], [4, 5, 6, 7], [8, 9], [10], [11, 12], [13, 14, 15, 16], [17, 18]]
import re
js = open(os.path.join(g["dir"], "theme", "app.js")).read()
SHAPE = json.loads("[" + re.search(r"var SHAPE = \[(.*?)\];", js, re.S).group(1) + "]")

node = subprocess.Popen(["node", os.path.join(g["dir"], "harness.js"), g["theme_dist"], "?noguard=1" if "--noguard" in sys.argv else "", str(SEED)], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
assert node.stdout.readline().strip() == "ready"
def ask(m):
    node.stdin.write(json.dumps(m) + "\n"); node.stdin.flush(); r = json.loads(node.stdout.readline())
    if r["err"]: print("JS ERR", r["err"]); sys.exit(1)
    return r

nes = boot()
queue = []           # [(入れるコマ, 番地, 値)]
dbg = None; frames = []; log = []
locks = [0] * 7; nlock = 0; holds_done = 0; taps = 0; refused = {}
prev_ps = 1; bad = 0; cur_type_at_lock = None

def bcd(b): return (b >> 4) * 10 + (b & 15)
def stats(r): return [bcd(int(r[0x3F1 + 2 * i])) * 100 + bcd(int(r[0x3F0 + 2 * i])) for i in range(7)]
def lines(r): return bcd(int(r[0x71])) * 100 + bcd(int(r[0x70]))
def valid(f, pid, x, y):
    for dy, dx in SHAPE[pid]:
        r, c = y + dy, x + dx
        if c < 0 or c > 9 or r > 19 or (r >= 0 and f[r, c] != 0xEF): return False
    return True

def check(tag):
    """置いた直後（次のブロックが出たとき）の検算"""
    global bad
    r = nes.ram; f = r[0x400:0x4C8]; cells = int((f != 0xEF).sum()); ln = lines(r)
    st = stats(r); cur = TYPE[r[0x62]] if r[0x62] < 19 else -1
    exp = [locks[t] + (1 if cur == t else 0) + (1 if dbg and dbg["hold"] == t else 0) for t in range(7)]
    ok1 = cells == 4 * nlock - 10 * ln or bool((f[:20] != 0xEF).any())      # 天井まで積んだとき（枠の外にはみ出して置かれる）は数えない
    ok2 = st == exp or bool(dbg and dbg["pend"])     # 処理中（判定待ち）の間は統計を比べない
    cl = dbg["sess"]["cl"] if dbg and dbg["sess"] else [0] * 4
    ok3 = cl[0] + 2 * cl[1] + 3 * cl[2] + 4 * cl[3] == ln
    global leftover
    full = int((f.reshape(20, 10) != 0xEF).all(axis=1).sum())
    if full: leftover += 1; print("消し残し", tag, "そろったまま残っている段", full)
    if not (ok1 and ok2 and ok3):
        bad += 1; print("NG", tag, "置いた", nlock, "マス", cells, "ライン", ln, "統計", st, "期待", exp, "内訳", cl, "hold", dbg and dbg["hold"], "pend", dbg and dbg["pend"])
    return ok1 and ok2 and ok3

def step(pad=()):
    """1 コマ進める．書き込みの適用，0.1 秒ごとの下画面への通知，置いた数の勘定もここで行う"""
    global dbg, prev_ps, nlock, cur_type_at_lock
    for q in [q for q in queue if q[0] <= nes.frames]:
        nes.poke(q[1], q[2]); queue.remove(q)
        if nes.ram[0x48] != 1: late[0] += 1
        if TRACE: print("  f%d 書く %04X=%02X  (pstate %d piece %d cnt %d)" % (nes.frames, q[1], q[2], nes.ram[0x48], nes.ram[0x42], nes.ram[0x1A]))
    nes.hold(*pad); nes.run(1)
    r = nes.ram; ps = int(r[0x48])
    if prev_ps == 1 and ps == 2:
        nlock += 1; locks[TYPE[r[0x42]]] += 1
        if TRACE: print("  f%d 置いた 種類%d  x%d y%d" % (nes.frames, TYPE[r[0x42]], r[0x40], r[0x41]))
    if TRACE and prev_ps == 8 and ps == 1: print("  f%d 出現 種類%d 次%d" % (nes.frames, TYPE[r[0x42]], TYPE[r[0xBF]]))
    prev_ps = ps
    if nes.frames % 6 == 0:
        v = gamelib.decode(pts, lambda a, n: r[a:a + n])
        old = dbg; res = ask({"v": v}); dbg = res["dbg"]; push(res["w"])
        if TRACE and old and (old["hold"], old["pend"], old["used"]) != (dbg["hold"], dbg["pend"], dbg["used"]): print("  f%d 下画面 hold %s pend %s used %s %s" % (nes.frames, dbg["hold"], dbg["pend"], dbg["used"], dbg["msg"]))
        d = {k: x for k, x in v.items() if k not in ("field", "px", "py", "piece", "next", "pstate") and lastv.get(k) != x}
        if (v["pstate"] == 10) != (lastv.get("pstate") == 10): d["pstate"] = v["pstate"]
        if d: dump.append({"v": d})
        lastv.clear(); lastv.update(v)
    return r

lastv = {}; dump = []; leftover = 0; late = [0]
def push(w):
    t = nes.frames + rnd.randint(0, 4)
    for a, v in w:
        queue.append((t, a, v)); t += rnd.randint(0, 2)

def tap():
    global taps, holds_done
    taps += 1; before = dbg["hold"] if dbg else -1
    res = ask({"tap": [160, 100]}); push(res["w"])
    if TRACE: print("  f%d タッチ → hold %s  書き込み %s  %s" % (nes.frames, res["dbg"]["hold"], res["w"], res["dbg"]["msg"]))
    if res["w"]:
        holds_done += 1; log.append(" ".join("%04X=%02X" % (a, v) for a, v in res["w"]))
        if SHOTS and len(frames) < 36: frames.append(("tap", nes.frames + 30))
    else: refused[res["dbg"]["msg"]] = refused.get(res["dbg"]["msg"], 0) + 1

def plan(r):
    """置き場所を決める：全部の向き・横位置を真下に落とした結果を採点（低く・穴を少なく・ラインを消す）"""
    f = r[0x400:0x4C8].reshape(20, 10); t = TYPE[r[0x62]]; best = None
    for pid in ORI[t]:
        for x in range(10):
            if not valid(f, pid, x, 1): continue
            y = 1
            while valid(f, pid, x, y + 1): y += 1
            g2 = f.copy()
            for dy, dx in SHAPE[pid]:
                if y + dy >= 0: g2[y + dy, x + dx] = 1
            full = (g2 != 0xEF).all(axis=1); nfull = int(full.sum())
            g2 = g2[~full]; filled = g2 != 0xEF
            hts = [g2.shape[0] - int(np.argmax(filled[:, c])) if filled[:, c].any() else 0 for c in range(10)]
            holes = sum(int((~filled[g2.shape[0] - hts[c]:, c]).sum()) for c in range(10))
            bump = sum(abs(hts[c] - hts[c + 1]) for c in range(9))
            sc = -0.5 * sum(hts) - 7 * holes - 1.8 * bump + 8 * nfull - 3 * max(hts) + rnd.random()
            if best is None or sc > best[0]: best = (sc, pid, x)
    return best

placed = 0; over = False
while placed < N and not over:
    # ブロックが出るのを待つ
    for _ in range(600):
        r = step()
        if r[0x48] == 1: break
        if r[0x48] == 10: over = True; break
    if over: break
    check("出現 %d" % placed)
    # ホールド
    want_hold = rnd.random() < PH
    tap_at = rnd.randint(0, 200) if ANY else rnd.randint(2, 20)
    late_d = rnd.randint(0, 12)
    cnt0 = int(r[0x1A]); t0 = nes.frames; target = None; tapped = False; cur0 = None
    for _ in range(3000):
        r = nes.ram
        if r[0x48] != 1: break
        if want_hold and not tapped and not LATE and nes.frames - t0 >= tap_at: tap(); tapped = True; target = None
        busy = bool(queue) or (dbg and dbg["pend"] and "--steer" not in sys.argv)    # --steer：判定待ちの間も操作する（人の遊び方に近い）
        if LATE and queue: step(("down",)); target = None; continue                    # 入れ違い試験：書き込みが入りきるまで下を押したまま
        if want_hold and not tapped and not LATE or busy: step(); target = None; continue          # ホールドの処理中は触らない
        pid = int(r[0x62]); x = int(r[0x60])
        if target is None or TYPE[target[1]] != TYPE[pid]: target = plan(r); 
        if target is None: step(("down",)); continue
        if pid != target[1]: step(("a",)); step(); step(); continue
        if x != target[2]: step(("left",) if x > target[2] else ("right",)); step(); step(); continue
        if LATE and want_hold and not tapped:
            f = r[0x400:0x4C8].reshape(20, 10); y = int(r[0x61]); d = 0
            while valid(f, pid, x, y + d + 1): d += 1
            if d <= late_d: tap(); tapped = True
        step(("down",))
    placed += 1
    frames = [fr if not isinstance(fr, tuple) else (fr if fr[1] > nes.frames else nes.frame.copy()) for fr in frames]
if "--die" in sys.argv:            # 操作をやめて積み上がらせ，ゲームオーバーまで進める（記録画面の確認用）
    for _ in range(40000):
        if step(("down",))[0x48] == 10: over = True; break
for _ in range(60): step()
frames = [fr for fr in frames if not isinstance(fr, tuple)]
r = nes.ram
print("置いた数", nlock, "ライン", lines(r), "得点 %02X%02X%02X" % (r[0x75], r[0x74], r[0x73]), "レベル", int(r[0x64]), "ゲームオーバー" if over else "")
print("タッチ", taps, "ホールド成立", holds_done, "断られた", refused, "検算の失敗", bad, "消し残し", leftover, "／置かれた後〜次が出る前に入った書き込み", late[0], "バイト")
print("下画面の集計", json.dumps(dbg["sess"], ensure_ascii=False))
print("書き込みの例:", log[:3])
if SHOTS and frames: montage(frames + [nes.frame.copy()], "hold_test.png", 6, (88, 40, 248, 216)); print("画像 .cache/tetris/hold_test.png", len(frames) + 1, "枚")
if "--dump" in sys.argv:
    name = sys.argv[sys.argv.index("--dump") + 1]
    json.dump(dump + [{"v": lastv}], open(os.path.join(C, name + ".json"), "w"), separators=(",", ":")); print("値の記録", len(dump) + 1, "段")
node.kill()
sys.exit(1 if bad else 0)
