"""通し試験：本物のゲーム（1-1）を自動操作で動かしながら，下画面のプログラム（tools/harness.js）に値を流し，
下画面の読み取り（アイテム・出口・ブロックの数・こわした数・やられた回数）を拡張 RAM の盤面（答え）と突き合わせる．
  python3 tools/build.py bomberman2 && python3 games/bomberman2/test_play.py"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gl, wram
gl._nes = wram.NesW(game="bomberman2")
from gl import *
import dsrig

n = nes(); load("play"); rig = dsrig.Rig(); ok = True


def truth():
    w = n.wram; out = {"item": None, "exit": None, "bricks": 0}
    for i in range(0x314, 0x474):
        r, c = divmod(i - 0x314, 32)
        if c >= 29: continue
        if w[i] & 0x0F == 1: out["item"] = [r, c]
        if w[i] & 0x0F == 2: out["exit"] = [r, c]
        if w[i] & 0xF0 == 0x20: out["bricks"] += 1
    return out


def check(tag, d, cond, msg):
    global ok
    print(("OK  " if cond else "NG  ") + tag + "：" + msg); ok = ok and cond


cnt = [0]


def run(frames, pad=()):
    """frames コマ進める．6 コマごとに下画面へ値を渡す（操作の刻みは変えない＝敵の動きが毎回同じになる）"""
    d = None
    for _ in range(frames):
        n.hold(*pad); n.run(1); cnt[0] += 1
        if cnt[0] % 6 == 0: d = rig.feed(n)
    n.pad = 0
    return rig.feed(n)


def step(k=1): return run(6 * k)
def mv(d, cells): run(16 * cells, (d,)); return run(2)
def bomb(): run(3, ("a",)); return run(3)


# 1) 面の開始：アイテム・出口の読み取り
d = run(1065); t = truth()
check("開始", d, d["item"] and [d["item"]["r"], d["item"]["c"]] == t["item"], "アイテム 下画面 %s／答え %s" % (d["item"], t["item"]))
check("開始", d, d["cur"]["exit"] and [d["cur"]["exit"]["r"], d["cur"]["exit"]["c"]] == t["exit"], "出口 下画面 %s／答え %s" % (d["cur"]["exit"], t["exit"]))
check("開始", d, d["bricks"] == t["bricks"], "ブロック 下画面 %d／答え %d" % (d["bricks"], t["bricks"]))
# 2) ブロックを 1 個こわす：(1,0) に置いて (0,1) へ逃げる（1-1 のこの配置では (2,0) がブロック）
b0 = t["bricks"]
d = mv("down", 1); pred = d["blast"]
bomb(); mv("up", 1); mv("right", 1); d = run(200); t = truth()
check("爆破", d, t["bricks"] == b0 - len(pred["hit"]), "こわれた数 %d＝下画面の予告 %d 個（%s）" % (b0 - t["bricks"], len(pred["hit"]), pred["hit"]))
check("爆破", d, d["bricks"] == t["bricks"] and d["cur"]["broken"] == b0 - t["bricks"], "下画面：ブロック %d，こわした %d／答え %d" % (d["bricks"], d["cur"]["broken"], t["bricks"]))
# 2a) 出口のブロック (4,0) をこわす：(3,0) に置く
ex = t["exit"]; check("出口", d, d["es"] == 0, "こわす前の状態 %d（0＝ブロックの中）" % d["es"])
mv("left", 1); d = mv("down", 3)
check("出口", d, any(h["r"] == ex[0] and h["c"] == ex[1] for h in d["blast"]["hit"]), "(3,0) での爆風の予告に出口のブロックが入る %s" % d["blast"]["hit"])
bomb(); mv("up", 3); mv("right", 1); d = run(200)
check("出口", d, d["es"] == 1 and n.wram[0x314 + ex[0] * 32 + ex[1]] == 0x02, "こわした後の状態 %d（1＝出ている）．盤面の値 $%02X" % (d["es"], n.wram[0x314 + ex[0] * 32 + ex[1]]))
n.screenshot(os.path.join(C, "shots", "game_exit_out.png"), 1)
# 2b) アイテムのブロックをこわして取る（道をふさぐ (3,4) のブロックだけ，拡張 RAM の上で消して通る）
n.wpoke(0x6314 + 3 * 32 + 4, 0)
it = t["item"]; check("アイテム", d, d["is"] == 0, "こわす前の状態 %d（0＝ブロックの中）" % d["is"])
mv("left", 1); mv("down", 2); mv("right", 4); d = mv("down", 3)
check("アイテム", d, any(h["r"] == it[0] and h["c"] == it[1] for h in d["blast"]["hit"]), "(5,4) での爆風の予告にアイテムのブロックが入る %s" % d["blast"]["hit"])
bombs0 = int(n.ram[0x82]); bomb(); mv("up", 1); mv("right", 1); d = run(200)
check("アイテム", d, d["is"] == 1, "こわした後の状態 %d（1＝出ている）" % d["is"])
n.screenshot(os.path.join(C, "shots", "game_item_out.png"), 1)
mv("left", 1); mv("down", 1); eq0 = n.ram[0x80:0xA8].copy(); R0 = n.ram; print("    出ているアイテムのマスの値 $%02X" % n.wram[0x314 + it[0] * 32 + it[1]]); mv("down", 1); d = run(60); eq1 = n.ram[0x80:0xA8]; R1 = n.ram
print("    ", ["%03X:%d>%d" % (i, R0[i], R1[i]) for i in list(range(0x40, 0x100)) + list(range(0x360, 0x400)) + list(range(0x4C0, 0x560)) if R0[i] != R1[i]])
chg = ["$%02X:%d→%d" % (0x80 + i, eq0[i], eq1[i]) for i in range(len(eq0)) if eq0[i] != eq1[i] and 0x80 + i not in (0x8F, 0x90, 0x91, 0x93)]
check("アイテム", d, d["is"] == 2 and R1[0x370] == R0[0x370] + 1, "重なった後の状態 %d（2＝取った），$0370 %d → %d，$80〜$A7 で変わった番地 %s" % (d["is"], R0[0x370], R1[0x370], chg))
n.screenshot(os.path.join(C, "shots", "game_item_taken.png"), 1)
# 3) 自分の爆弾でやられる → 面の作り直し → 出口・アイテムを読み直す
dead0 = d["save"]["deaths"]
n.press("a", 3, 3); d = step(150)
for i in range(200):
    d = step()
    if n.ram[0x31] == 1 and n.ram[0x8E] == 1 and i > 20: break
d = step(3); t = truth()
check("やり直し", d, d["save"]["deaths"] == dead0 + 1, "やられた回数 %d → %d" % (dead0, d["save"]["deaths"]))
check("やり直し", d, d["item"] and [d["item"]["r"], d["item"]["c"]] == t["item"], "アイテム 下画面 %s／答え %s" % (d["item"], t["item"]))
check("やり直し", d, d["cur"]["exit"] and [d["cur"]["exit"]["r"], d["cur"]["exit"]["c"]] == t["exit"], "出口 下画面 %s／答え %s" % (d["cur"]["exit"], t["exit"]))
check("やり直し", d, d["bricks"] == t["bricks"] and d["cur"]["broken"] == 0, "ブロック %d／答え %d，こわした数は 0 に戻る" % (d["bricks"], t["bricks"]))
# 4) 残機 0 でやられる → ゲームオーバーの画面のパスワードを控える．得点・タイムの読み取りも画面と見比べる（画像は shots/game_over.png）
check("表示", d, d["key"] == "1-1" and 0 < d["time"] <= 200, "面 %s，タイム %d，得点 %d（ゲーム画面：shots/game_restart.png）" % (d["key"], d["time"], d["score"]))
n.screenshot(os.path.join(C, "shots", "game_restart.png"), 1)
n.poke(0x4E5, 0); bomb(); d = run(900)
pw = "".join(chr(c) for c in n.ram[0x538:0x540])
check("パスワード", d, len(d["save"]["pw"]) == 1 and d["save"]["pw"][0]["p"] == pw and pw.isalpha(), "下画面の控え %s／RAM $0538〜 %s（画面：shots/game_over.png）" % (d["save"]["pw"], pw))
n.screenshot(os.path.join(C, "shots", "game_over.png"), 1)
print("書き込み（無いはず）:", rig.log)
print("結果:", "すべて OK" if ok and not rig.log else "NG あり")
rig.close()
