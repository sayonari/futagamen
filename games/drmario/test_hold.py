"""ホールドの通し試験：本物のゲーム（Mesen）と本物の下画面プログラム（node で dist の app.js）をつないで自動で遊ばせる．
  python3 games/drmario/test_hold.py [カプセル数=150] [乱数の種=1] [ホールドの確率=0.5] [--anytime] [--late] [--noguard] [--steer] [--state 名前] [--dump 名前] [--trace] [--over]
・6 コマ（約 0.1 秒）ごとに RAM の値を下画面へ渡す（実機と同じ間隔）
・下画面が出した書き込みは，0〜4 コマ遅らせ，1 バイトずつ 0〜2 コマあけて入れる（同じコマに入らない場合の再現）
・カプセルが置かれるたびに検算：
   (1) 置かれた2マスの色＝「出てきたカプセル」か，途中で色が変わっていれば「本当のホールドの中身（空なら次のカプセル）」
       （試験側は毎コマ RAM を見て，本当のホールドの中身を下画面とは別に追っている）
   (2) 置いた瞬間にビンのマスがちょうど 2 つ増える
   (3) 次のカプセルが出た時点で，同じ色が 4 つ以上並んだまま残っていない（消し残し）
   (4) 下画面のホールド表示＝本当のホールドの中身
--late は下を押して落としている最中，着地の 0〜8 段手前でタッチし，書き込みが入りきるまで下を押し続ける（置かれる瞬間との入れ違いをねらう）
--noguard は下画面の「着地寸前は断る」を外す
--anytime はタッチする時機を選ばない．既定は出た直後〜落下中にタッチ．"""
import json, os, random, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from probe import boot, montage, ROOT, C
import gamelib
import numpy as np

args = [a for a in sys.argv[1:] if not a.startswith("--")]
def opt(name, default=None):
    return sys.argv[sys.argv.index(name) + 1] if name in sys.argv else default
if "--state" in sys.argv: args.remove(opt("--state"))
if "--dump" in sys.argv: args.remove(opt("--dump"))
N = int(args[0]) if len(args) > 0 else 150
SEED = int(args[1]) if len(args) > 1 else 1
PH = float(args[2]) if len(args) > 2 else 0.5
ANY = "--anytime" in sys.argv; LATE = "--late" in sys.argv; TRACE = "--trace" in sys.argv
rnd = random.Random(SEED)
g = gamelib.game("drmario"); pts = gamelib.points(g)
EMPTY = 0xFF

node = subprocess.Popen(["node", os.path.join(ROOT, "tools", "harness.js"), g["theme_dist"], "?noguard=1" if "--noguard" in sys.argv else "", str(SEED)], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
assert node.stdout.readline().strip() == "ready"
def ask(m):
    node.stdin.write(json.dumps(m) + "\n"); node.stdin.flush(); r = json.loads(node.stdout.readline())
    if r["err"]: print("JS ERR", r["err"]); sys.exit(1)
    return r

nes = boot(opt("--state", "play0"))
queue = []; dbg = None; log = []
taps = 0; holds_done = 0; refused = {}; bad = 0; leftover = 0; late = [0]; nlock = 0
prev_step = 0; lastv = {}; dump = []
spawned = [0, 0]; next_at_spawn = [0, 0]; true_hold = None; last_cnt = [-1]; topout = 0; hold_ng = 0; partial = 0
maxchain_seen = 0; speedlog = []

def field(r): return r[0x400:0x480].reshape(16, 8)
def cells(x, y, rot):
    r = 15 - y
    return [(r, x), (r, x + 1)] if rot % 2 == 0 else [(r, x), (r - 1, x)]
def valid(f, x, y, rot):
    for r, c in cells(x, y, rot):
        if c < 0 or c > 7 or r > 15 or (r >= 0 and f[r, c] != EMPTY): return False
    return True
def color(v): return int(v) & 15 if v != EMPTY and (int(v) & 15) < 3 else -1

def runs(f):
    """同じ色が 4 つ以上並んでいる場所の数"""
    n = 0
    for r in range(16):
        for c in range(8):
            k = color(f[r, c])
            if k < 0: continue
            if c <= 4 and all(color(f[r, c + i]) == k for i in range(4)): n += 1
            if r <= 12 and all(color(f[r + i, c]) == k for i in range(4)): n += 1
    return n

def on_lock(r_before, r_after):
    """置かれた瞬間の検算．試験側は毎コマ RAM を見て「本当のホールドの中身」(true_hold) を追っている：
    出てきたとき S，置かれたとき L．L≠S なら途中で入れ替わったので，L は「それまでの本当のホールド（空なら出現時の次のカプセル）」のはず．"""
    global bad, nlock, true_hold, topout, partial
    nlock += 1
    fb, fa = field(r_before), field(r_after)
    added = [(int(rr), int(cc)) for rr, cc in zip(*np.nonzero((fb == EMPTY) & (fa != EMPTY)))]
    got = sorted(color(fa[rr, cc]) for rr, cc in added)
    L = sorted([int(r_before[0x301]), int(r_before[0x302])]); S = sorted(spawned)
    if len(added) != 2 and any(rr == 0 for rr, cc in added): topout += 1; got = L      # 縦向きで上にはみ出して置かれた（天井まで積んだ）
    ok = len(got) == 2 and got == L
    if L != S:
        exp = sorted(true_hold) if true_hold is not None else sorted(next_at_spawn)
        if L == exp: true_hold = list(spawned)
        elif len(set(L) & set(S)) and len(set(L) & set(exp)): partial += 1; print("片方の色だけ変わって置かれた", nlock, "置かれた", L, "出現時", spawned, "出すはずだった", exp)
        else: ok = False
    elif true_hold is None and dbg and dbg["hold"] is not None and sorted(dbg["hold"]) == S == sorted(next_at_spawn):
        true_hold = list(spawned)        # 最初のホールドで，しまったカプセルと出したカプセルが同じ色だった（RAM からは見分けられないので下画面を信じる）
    if not ok:
        bad += 1; print("NG 置いた", nlock, "増えたマス", added, "色", got, "置かれた", L, "出現時", spawned, "次", next_at_spawn, "本当のホールド", true_hold, "下画面", dbg and dbg["hold"])

def step(pad=()):
    global dbg, prev_step, maxchain_seen, spawned, next_at_spawn, true_hold
    for q in [q for q in queue if q[0] <= nes.frames]:
        nes.poke(q[1], q[2]); queue.remove(q)
        if nes.ram[0x317] != 0: late[0] += 1
        if TRACE: print("  f%d 書く %04X=%02X  (step %d 色 %d%d cnt %d)" % (nes.frames, q[1], q[2], nes.ram[0x317], nes.ram[0x301], nes.ram[0x302], nes.ram[0x327]))
    rb = nes.ram
    nes.hold(*pad); nes.run(1)
    r = nes.ram; s = int(r[0x317])
    if prev_step == 0 and s == 1 and r[0x46] == 4: on_lock(rb, r)
    if r[0x30A] != rb[0x30A]: speedlog.append((int(r[0x310]), int(r[0x30A])))
    if s == 0 and r[0x46] == 4 and (prev_step != 0 or int(r[0x327]) != last_cnt[0]):      # 出現
        last_cnt[0] = int(r[0x327]); spawned = [int(r[0x301]), int(r[0x302])]; next_at_spawn = [int(r[0x31A]), int(r[0x31B])]
    if r[0x46] in (5, 7, 0, 1): true_hold = None
    prev_step = s
    if nes.frames % 6 == 0:
        v = gamelib.decode(pts, lambda a, n: r[a:a + n])
        old = dbg; res = ask({"v": v}); dbg = res["dbg"]; push(res["w"])
        maxchain_seen = max(maxchain_seen, dbg["turn"]["chain"])
        if TRACE and old and (old["hold"], old["pend"], old["used"]) != (dbg["hold"], dbg["pend"], dbg["used"]): print("  f%d 下画面 hold %s pend %s used %s %s" % (nes.frames, dbg["hold"], dbg["pend"], dbg["used"], dbg["msg"]))
        lastv.clear(); lastv.update(v)
    return r

def push(w):
    t = nes.frames + rnd.randint(0, 4)
    for a, v in w:
        queue.append((t, a, v)); t += rnd.randint(0, 2)

def tap():
    global taps, holds_done
    taps += 1
    global dbg
    res = ask({"tap": [160, 100]}); push(res["w"]); dbg = res["dbg"]
    if TRACE: print("  f%d タッチ → hold %s  書き込み %s  %s" % (nes.frames, res["dbg"]["hold"], res["w"], res["dbg"]["msg"]))
    if res["w"]:
        holds_done += 1; log.append(" ".join("%04X=%02X" % (a, v) for a, v in res["w"]))
    else: refused[res["dbg"]["msg"]] = refused.get(res["dbg"]["msg"], 0) + 1

def plan(r):
    """置き場所を決める：全部の向き・横位置を真下に落とした結果を採点（4 つ並ぶ・同じ色の上に置く・低く）"""
    f = field(r); c1, c2 = int(r[0x301]), int(r[0x302]); best = None
    for rot in range(4):
        for x in range(8):
            if not valid(f, x, 15, rot): continue
            y = 15
            while y > 0 and valid(f, x, y - 1, rot): y -= 1
            cs = cells(x, y, rot); cols = [c1, c2] if rot in (0, 1) else [c2, c1]
            g2 = f.copy(); sc = rnd.random()
            for (rr, cc), k in zip(cs, cols):
                if rr >= 0: g2[rr, cc] = 0x80 | k
            for (rr, cc), k in zip(cs, cols):
                if rr < 0: sc -= 50; continue
                for dr, dc in ((0, 1), (1, 0)):
                    n = 1; vir = False
                    for sgn in (1, -1):
                        a, b = rr + dr * sgn, cc + dc * sgn
                        while 0 <= a < 16 and 0 <= b < 8 and color(g2[a, b]) == k:
                            n += 1; vir |= (int(g2[a, b]) >> 4) == 0xD; a += dr * sgn; b += dc * sgn
                    if n >= 4: sc += 60 + (40 if vir else 0)
                    elif n >= 2: sc += (6 if dr else 3) * n + (6 if vir else 0)
                if rr + 1 < 16 and (rr + 1, cc) not in cs and color(g2[rr + 1, cc]) not in (-1, k): sc -= 6
                sc -= (16 - rr) * (1.5 if cc in (3, 4) else 0.6)
            if best is None or sc > best[0]: best = (sc, rot, x)
    return best

placed = 0; over = False
while placed < N and not over:
    # カプセルが出るのを待つ（面クリアやゲームオーバーの画面はスタートで進める）
    for i in range(3000):
        r = step(("start",) if i > 300 and i % 60 < 3 else ())
        if r[0x46] == 4 and r[0x317] == 0 and not queue: break
    else: over = True; break
    for _ in range(8): r = step()                  # 下画面に新しいカプセルを見せる
    if r[0x317] != 0: continue
    f = field(r); n4 = runs(f)
    if n4: leftover += 1; print("消し残し", placed, "4つ以上並んだまま", n4)
    if dbg and not dbg["pend"] and not queue:       # (4) 下画面のホールド表示＝本当の中身
        h = dbg["hold"]
        if sorted(h or [9]) != sorted(true_hold or [9]): hold_ng += 1; print("NG ホールド表示", placed, "下画面", h, "本当", true_hold); true_hold = h
    want_hold = rnd.random() < PH
    tap_at = rnd.randint(0, 150) if ANY else rnd.randint(0, 14)
    late_d = rnd.randint(0, 8)
    t0 = nes.frames; target = None; tapped = False
    for _ in range(3000):
        r = nes.ram
        if r[0x317] != 0 or r[0x46] != 4: break
        if want_hold and not tapped and not LATE and nes.frames - t0 >= tap_at: tap(); tapped = True; target = None
        busy = bool(queue) or (dbg and dbg["pend"] and "--steer" not in sys.argv)
        if LATE and queue: step(("down",)); target = None; continue
        if want_hold and not tapped and not LATE or busy: step(); target = None; continue
        rot, x, y = int(r[0x325]) & 3, int(r[0x305]), int(r[0x306])
        if target is None or target[3] != (int(r[0x301]), int(r[0x302])): target = plan(r); target = target and target + ((int(r[0x301]), int(r[0x302])),)
        if target is None: step(("down",)); continue
        if rot != target[1]: step(("a",)); step(); step(); continue
        if x != target[2]: step(("left",) if x > target[2] else ("right",)); step(); step(); continue
        if LATE and want_hold and not tapped:
            f = field(r); d = 0
            while y - d - 1 >= 0 and valid(f, x, y - d - 1, rot): d += 1
            if d <= late_d: tap(); tapped = True
        step(("down",))
    placed += 1
if "--over" in sys.argv:          # 操作をやめて積み上がらせ，ゲームオーバーにする（記録画面の確認用）
    for _ in range(20000):
        if step(("down",))[0x46] != 4: break
for _ in range(60): step()
r = nes.ram
print("置いた数", nlock, "レベル", int(r[0x316]), "残りウイルス %02X" % r[0x324], "得点", "".join(str(int(x) & 15) for x in r[0x728:0x72F][::-1]))
print("タッチ", taps, "ホールド成立", holds_done, "断られた", refused, "検算の失敗", bad, "ホールド表示のずれ", hold_ng, "天井", topout, "片方の色だけ", partial, "消し残し", leftover, "／置かれた後〜次が出る前に入った書き込み", late[0], "バイト")
print("下画面の集計", json.dumps(dbg["sess"], ensure_ascii=False), "最大連鎖(下画面)", maxchain_seen)
print("速くなった時点（$310 の値, $30A）", speedlog[:6])
print("書き込みの例:", log[:3])
if "--dump" in sys.argv:        # 最後の値と下画面の保存データを残す（tools/shot.py で実プレイの値の画面を撮るため）
    st = ask({"v": lastv, "store": True})["store"]
    json.dump({"v": lastv, "store": {k: json.loads(x) for k, x in st.items()}}, open(os.path.join(C, opt("--dump") + ".json"), "w"), separators=(",", ":")); print("値の記録", opt("--dump"))
node.kill()
sys.exit(1 if bad or leftover or hold_ng else 0)
