"""通し試験：本物のゲームと下画面のプログラム（tools/harness.js）をつなぎ，タッチで面を移動する．
下画面が出した書き込みを，実機でいちばん遅い想定（1 コマに 1 個）でゲームへ入れ，面・残機・得点・タイムがどうなるかを見る．
  python3 tools/build.py flappy && python3 games/flappy/test_jump.py"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
import dsrig
n = nes(); load("play"); st = n.save_state(); ok = True; fr = []


def check(cond, msg):
    global ok
    print(("OK  " if cond else "NG  ") + msg); ok = ok and cond


def info(): r = n.ram.astype(int); return {"side": r[0x30], "lives": r[0x31], "score": r[0x4D] + 256 * r[0x4E], "time": r[0x4B] + 256 * r[0x4C]}
def cell(nn): return (10 + ((nn - 1) % 20) * 15 + 7, 34 + ((nn - 1) // 20) * 13 + 6)


def jump_to(rig, target, pad=(), wait=70, per_frame=1):
    """めん のタブで target のマスをタッチ →「行く」を 2 回タッチ．その後 wait 回ぶん進める"""
    rig.tap(160, 230)                      # タブ「めん」
    rig.tap(*cell(target)); rig.tap(80, 198); d = rig.tap(80, 198)
    for i in range(wait):
        n.hold(*pad); d = rig.step(n, 6, per_frame)
    n.pad = 0
    return d


# 1) いろいろな面へ移動する
for target in (2, 57, 200, 1, 6, 11):
    n.load_state(st); rig = dsrig.Rig("?fresh=1")
    for i in range(15): rig.step(n, 6)
    a = info(); d = jump_to(rig, target); b = info(); fr.append(n.frame.copy())
    check(b["side"] == target and b["lives"] == a["lives"] and b["score"] == a["score"] and b["time"] > 1400 and not rig.pending,
          "面 %d → %d：残機 %d→%d，得点 %d→%d，タイム %d→%d，書き込み %s，下画面「%s」" % (a["side"], b["side"], a["lives"], b["lives"], a["score"], b["score"], a["time"], b["time"],
          " ".join("%02X=%d" % (x, v) for x, v in rig.log), d["msg"]))
    rig.close()
montage(fr, 3, "shots/jump_game.png")
# 2) やり直し（いまのタブ）：歩いてから押す．位置が最初に戻る
n.load_state(st); rig = dsrig.Rig("?fresh=1")
for i in range(15): rig.step(n, 6)
n.hold("right")
for i in range(10): d = rig.step(n, 6)
n.pad = 0; d = rig.step(n, 6); a = info(); x0 = int(n.ram[0x29]); steps0 = d["cur"]["steps"]
rig.tap(60, 160); d = rig.tap(60, 160)
for i in range(70): d = rig.step(n, 6)
b = info()
check(b["side"] == a["side"] and b["lives"] == a["lives"] and n.ram[0x29] == 8 and b["time"] > 1400 and steps0 > 0 and d["cur"]["steps"] == 0,
      "やり直し：自機の X %d → %d，歩数 %d → %d，残機 %d→%d，タイム %d→%d" % (x0, n.ram[0x29], steps0, d["cur"]["steps"], a["lives"], b["lives"], a["time"], b["time"]))
rig.close()
# 3) 断る場面：ポーズ中（タイムが止まっている）
n.load_state(st); rig = dsrig.Rig("?fresh=1")
for i in range(15): rig.step(n, 6)
n.press("start", 4, 4)
for i in range(30): rig.step(n, 6)
a = info(); d = jump_to(rig, 9, wait=20); b = info()
check(b == a and not rig.log, "ポーズ中は書き込まない：%s（下画面「%s」）" % (rig.log, d["why"]))
rig.close()
# 4) 断る場面：クリアの処理中（$82 を立ててクリアを起こした直後）
n.load_state(st); rig = dsrig.Rig("?fresh=1")
for i in range(15): rig.step(n, 6)
n.poke(0x82, 1)
for i in range(5): rig.step(n, 6)
d = jump_to(rig, 9, wait=5)
check(not rig.log, "クリアの処理中は書き込まない：%s（下画面「%s」）" % (rig.log, d["why"]))
for i in range(130): d = rig.step(n, 6)
b = info(); check(b["side"] == 2 and b["lives"] == 5 and d["save"]["sides"].get("1", {}).get("c") == 1, "そのままクリア → 面 %d，残機 %d，記録 %s" % (b["side"], b["lives"], d["save"]["sides"]))
rig.close()
# 4b) 入れちがい：タッチした直後にクリアになる（面番号と残機が元どおりで，次の面＝2 へ進むこと）
for delay in (0, 1, 2, 3, 4):
    n.load_state(st); rig = dsrig.Rig("?fresh=1")
    for i in range(15): rig.step(n, 6)
    a = info()
    rig.tap(160, 230); rig.tap(*cell(30)); rig.tap(80, 198); rig.tap(80, 198)
    for i in range(delay): rig.step(n, 1)
    n.poke(0x82, 1)                            # クリア
    for i in range(160): d = rig.step(n, 6)
    b = info(); good = b["lives"] == a["lives"] and b["side"] in (2, 30) and not rig.pending and d["jump"] is None
    check(good, "クリアと入れちがい（%d コマ後）：面 %d（2＝クリア扱い，30＝移動が先），残機 %d→%d，書き込み %s" % (delay, b["side"], a["lives"], b["lives"], " ".join("%02X=%d" % (x, v) for x, v in rig.log)))
    rig.close()
# 5) 入れちがい：タッチした直後に本当のミス（時間切れ）が起きる
for delay in (0, 1, 2, 3, 5, 8):
    n.load_state(st); rig = dsrig.Rig("?fresh=1")
    for i in range(15): rig.step(n, 6)
    a = info()
    rig.tap(160, 230); rig.tap(*cell(30)); rig.tap(80, 198); rig.tap(80, 198)
    for i in range(delay): rig.step(n, 1)
    n.poke(0x4B, 1); n.poke(0x4C, 0)          # 時間切れ → 本当のミス
    for i in range(160): d = rig.step(n, 6)
    b = info()
    check(b["lives"] in (a["lives"], a["lives"] - 1) and b["side"] in (30, 1) and not rig.pending,
          "時間切れと入れちがい（%d コマ後）：面 %d，残機 %d→%d（増えていなければよい），書き込み %s" % (delay, b["side"], a["lives"], b["lives"], " ".join("%02X=%d" % (x, v) for x, v in rig.log)))
    rig.close()
print("結果:", "すべて OK" if ok else "NG あり")
