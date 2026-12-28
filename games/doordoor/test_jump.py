"""通し試験：本物のゲームと下画面のプログラム（tools/harness.js）をつなぎ，タッチで面を移動する／敵を閉じ込めたときの記録を見る．
書き込みは実機でいちばん遅い想定（1 コマに 1 個）でゲームへ入れる．  python3 tools/build.py doordoor && python3 games/doordoor/test_jump.py"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
import dsrig
n = nes(); load("r1"); st = n.save_state(); ok = True; fr = []


def check(cond, msg):
    global ok
    print(("OK  " if cond else "NG  ") + msg, flush=True); ok = ok and cond


def info(): r = n.ram.astype(int); return {"round": r[0xF3], "lives": r[0xCC], "score": (r[0xD4] + 256 * r[0xD5]) * 100, "left": r[0xB5]}
def cell(k): return (10 + ((k - 1) % 10) * 30 + 15, 36 + ((k - 1) // 10) * 22 + 11)
def w(log): return " ".join("%02X=%d" % (x, v) for x, v in log)


# 1) いろいろな面へ移動する（R-01 から）
for target in (2, 9, 21, 36, 50, 1):
    n.load_state(st); rig = dsrig.Rig("?fresh=1")
    for i in range(10): rig.step(n, 6)
    a = info(); rig.tap(240, 230); rig.tap(*cell(target)); rig.tap(80, 190); d = rig.tap(80, 190)
    for i in range(120):
        d = rig.step(n, 6)
        if d["jump"] is None and i > 5: break
    for i in range(10): d = rig.step(n, 6)
    b = info(); fr.append(n.frame.copy())
    check(b["round"] == target and b["lives"] == a["lives"] and b["score"] == a["score"] and b["left"] >= 1 and not rig.pending and not d["save"]["r"],
          "R-%02d → R-%02d：残機 %d→%d，得点 %d→%d，敵 %d 匹，書き込み %s，下画面「%s」，記録は増えない %s" % (a["round"], b["round"], a["lives"], b["lives"], a["score"], b["score"], b["left"], w(rig.log), d["msg"], d["save"]["r"]))
    rig.close()
montage(fr, 3, "shots/jump_game.png")
# 2) 断る場面：面の切りかえ中（敵が 0 匹）にタッチ → 書き込まない
n.load_state(st); rig = dsrig.Rig("?fresh=1")
for i in range(10): rig.step(n, 6)
for a_ in (0x0D, 0x18, 0x23): n.poke(a_, 0)
for i in range(4): rig.step(n, 6)
rig.tap(240, 230); rig.tap(*cell(9)); rig.tap(80, 190); d = rig.tap(80, 190)
for i in range(100): d = rig.step(n, 6)
check(not rig.log and info()["round"] == 2, "面の切りかえ中は書き込まない：%s（そのまま R-%02d へ）" % (rig.log, info()["round"]))
rig.close()
# 3) 閉じ込めの記録：敵の種類の番地を 0 にして「閉じ込めた」状態を作る（1 匹 → 残り 2 匹を同じコマで）
n.load_state(st); rig = dsrig.Rig("?fresh=1")
for i in range(10): d = rig.step(n, 6)
check(d["cur"]["total"] == 3, "R-01 の敵の数 %d" % d["cur"]["total"])
n.poke(0x0D, 0)
for i in range(8): d = rig.step(n, 6)
check(d["cur"]["last"] == 1 and d["save"]["trapped"] == 1, "1 匹：今回 %d，合計 %d" % (d["cur"]["last"], d["save"]["trapped"]))
n.poke(0x18, 0); n.poke(0x23, 0)
for i in range(8): d = rig.step(n, 6)
check(d["cur"]["last"] == 2 and d["save"]["best"] == 2 and d["save"]["r"]["1"]["k"] == 2, "2 匹まとめて：今回 %d，最高 %d，記録 %s" % (d["cur"]["last"], d["save"]["best"], d["save"]["r"]))
for i in range(100): d = rig.step(n, 6)
check(info()["round"] == 2 and d["save"]["r"]["1"]["c"] == 1, "面クリア → R-%02d，記録 %s" % (info()["round"], d["save"]["r"]))
rig.close()
# 4) ミスでは閉じ込めに数えない
n.load_state(st); rig = dsrig.Rig("?fresh=1")
for i in range(10): rig.step(n, 6)
for off in (0, 3): n.poke(off, int(n.ram[0x0B + off]))
for i in range(200): d = rig.step(n, 6)
b = info(); check(b["lives"] == 2 and d["save"]["trapped"] == 0 and d["save"]["r"]["1"]["m"] == 1, "ミス：残機 %d，閉じ込めた数 %d，記録 %s" % (b["lives"], d["save"]["trapped"], d["save"]["r"]))
rig.close()
print("結果:", "すべて OK" if ok else "NG あり")
